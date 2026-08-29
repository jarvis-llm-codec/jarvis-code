import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { RunIcon, SaveIcon } from "../../design-system";
import type { IdeFileNode } from "../../contracts/host-contract";
import type { IdeState } from "../../features/ide/ide-state";

export interface IdeViewProps {
  projectId: string | null;
  threadId: string | null;
  activeNodeId: string | null;
  ide: IdeState;
  onOpenFile: (projectId: string, nodeId: string) => void;
  onSaveFile: (projectId: string, documentId: string, text: string) => void;
  onRunFile: (projectId: string, threadId: string, nodeId: string) => void;
}

/**
 * Embedded editor for ONE file. The file tree lives in the left Explorer rail,
 * which opens files as top-level workspace tabs; this view renders the document
 * for the active editor tab (identified by its opaque node id). Highlight is a
 * read overlay under an editable textarea; Save → ide.save, Run → ide.run.
 * Files are addressed by opaque id; the renderer never holds a path.
 */
export function IdeView({ projectId, threadId, activeNodeId, ide, onOpenFile, onSaveFile, onRunFile }: IdeViewProps): ReactElement {
  // Local per-document edit drafts (keyed by document id); undefined = pristine.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  // nodeId -> documentId, bound when a freshly requested document arrives.
  const [nodeToDoc, setNodeToDoc] = useState<Record<string, string>>({});
  const [pendingNode, setPendingNode] = useState<string | null>(null);
  const docIds = Object.keys(ide.documents);

  // Request the document for the active node if we don't have it yet.
  useEffect(() => {
    if (!projectId || !activeNodeId) return;
    if (!nodeToDoc[activeNodeId]) {
      onOpenFile(projectId, activeNodeId);
      setPendingNode(activeNodeId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, activeNodeId]);

  // Bind the newest document to the pending node id.
  useEffect(() => {
    if (pendingNode && docIds.length > 0) {
      const newest = docIds[docIds.length - 1];
      if (!Object.values(nodeToDoc).includes(newest)) {
        setNodeToDoc((m) => ({ ...m, [pendingNode]: newest }));
        setPendingNode(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docIds.length, pendingNode]);

  const activeDocId = activeNodeId ? nodeToDoc[activeNodeId] : undefined;
  const activeDoc = activeDocId ? ide.documents[activeDocId] : undefined;
  const activeDraft = activeDoc ? (drafts[activeDoc.id] ?? activeDoc.text) : "";
  const isDirty = activeDoc ? activeDraft !== activeDoc.text : false;
  const isSaving = activeDoc ? ide.saving.includes(activeDoc.id) : false;
  const runnableNode = activeNodeId;
  const canRun = Boolean(runnableNode && threadId && activeDoc && /\.(py|sh|js|ts)$/.test(activeDoc.name));

  if (!projectId) {
    return <div className="jc-ide-solo"><div className="jc-empty-note">Select a project to open files.</div></div>;
  }
  if (!activeDoc) {
    return (
      <div className="jc-ide-solo">
        <div className="jc-empty-note">{ide.opening.length > 0 ? "Opening…" : "Open a file from the Explorer."}</div>
      </div>
    );
  }

  return (
    <div className="jc-ide-solo">
      <div className="jc-ide-editor">
        <div className="jc-ide-doc">
          <div className="jc-ide-doc-bar">
            <span className="jc-ide-doc-name">{activeDoc.name}</span>
            <span className="jc-ide-doc-lang">{activeDoc.language}</span>
            {activeDoc.readonly ? <span className="jc-menu-badge" data-kind="unavailable">read-only</span> : null}
            {isDirty ? <span className="jc-ide-doc-dirty">● unsaved</span> : null}
            {activeDoc.truncated ? <span className="jc-ide-doc-trunc">truncated</span> : null}
            <span className="jc-ide-doc-actions">
              {!activeDoc.readonly ? (
                <button
                  type="button"
                  className="jc-ide-action"
                  disabled={!isDirty || isSaving || !projectId}
                  title={isSaving ? "Saving…" : "Save (⌘S)"}
                  aria-label="Save file"
                  onClick={() => projectId && activeDoc && onSaveFile(projectId, activeDoc.id, activeDraft)}
                >
                  <SaveIcon size={15} /> <span className="jc-ide-action-label">{isSaving ? "Saving…" : "Save"}</span>
                </button>
              ) : null}
              <button
                type="button"
                className="jc-ide-action jc-ide-action-run"
                disabled={!canRun || ide.run?.running}
                title={canRun ? "Run via runtime" : "Runnable files (.py/.sh/.js/.ts) with a ready runtime"}
                aria-label="Run file"
                onClick={() => projectId && threadId && runnableNode && onRunFile(projectId, threadId, runnableNode)}
              >
                <RunIcon size={15} /> <span className="jc-ide-action-label">{ide.run?.running ? "Running…" : "Run"}</span>
              </button>
            </span>
          </div>
          {activeDoc.readonly && !activeDoc.text ? (
            <div className="jc-empty-note">Binary or oversize file — preview unavailable.</div>
          ) : (
            <div className="jc-ide-code-wrap">
              <pre className="jc-ide-code jc-ide-code-hl" aria-hidden="true" data-lang={activeDoc.language}>
                {highlight(activeDraft, activeDoc.language)}
              </pre>
              <textarea
                className="jc-ide-code jc-ide-code-input"
                value={activeDraft}
                readOnly={activeDoc.readonly}
                spellCheck={false}
                aria-label={`${activeDoc.name} editor`}
                onChange={(e) => setDrafts((m) => ({ ...m, [activeDoc.id]: e.target.value }))}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "s") {
                    e.preventDefault();
                    if (isDirty && projectId) onSaveFile(projectId, activeDoc.id, activeDraft);
                  }
                }}
              />
            </div>
          )}
          {ide.run && runnableNode && ide.run.nodeId === runnableNode ? (
            <div className="jc-ide-output" aria-label="Run output">
              <div className="jc-ide-output-bar">
                output {ide.run.running ? "· running" : ide.run.exitCode !== null ? `· exit ${ide.run.exitCode}` : ""}
                {ide.run.cancelled ? " · cancelled" : ""}
              </div>
              <pre className="jc-ide-output-text">{ide.run.output || (ide.run.running ? "…" : "(no output)")}</pre>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const KEYWORDS: Record<string, RegExp> = {
  python: /^(def|class|return|if|elif|else|for|while|import|from|as|with|try|except|finally|raise|lambda|None|True|False|and|or|not|in|is|pass|break|continue|yield|async|await)$/,
  typescript: /^(const|let|var|function|return|if|else|for|while|import|from|export|class|interface|type|extends|implements|new|async|await|try|catch|finally|throw|null|undefined|true|false|as|of|in)$/,
  javascript: /^(const|let|var|function|return|if|else|for|while|import|from|export|class|new|async|await|try|catch|finally|throw|null|undefined|true|false|of|in)$/,
  json: /^(true|false|null)$/,
  markdown: /^$/,
};

/**
 * Dependency-free, best-effort syntax highlight. Splits each line into
 * comment / string / number / keyword spans. Presentation only — not a parser.
 */
function highlight(text: string, language: string): ReactElement[] {
  const kw = KEYWORDS[language];
  const commentPrefix = language === "python" ? "#" : language === "markdown" ? null : "//";
  return text.split("\n").map((line, i) => {
    const key = `l${i}`;
    if (commentPrefix && line.trimStart().startsWith(commentPrefix)) {
      return <span key={key} className="tok-comment">{line}{"\n"}</span>;
    }
    if (language === "markdown" && /^#{1,6}\s/.test(line)) {
      return <span key={key} className="tok-keyword">{line}{"\n"}</span>;
    }
    const parts: ReactElement[] = [];
    const tokenRe = /("[^"]*"|'[^']*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][A-Za-z0-9_$]*)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    let t = 0;
    while ((m = tokenRe.exec(line)) !== null) {
      if (m.index > last) parts.push(<span key={`${key}t${t++}`}>{line.slice(last, m.index)}</span>);
      if (m[1]) parts.push(<span key={`${key}t${t++}`} className="tok-string">{m[1]}</span>);
      else if (m[2]) parts.push(<span key={`${key}t${t++}`} className="tok-number">{m[2]}</span>);
      else if (m[3] && kw && kw.test(m[3])) parts.push(<span key={`${key}t${t++}`} className="tok-keyword">{m[3]}</span>);
      else parts.push(<span key={`${key}t${t++}`}>{m[3]}</span>);
      last = m.index + m[0].length;
    }
    if (last < line.length) parts.push(<span key={`${key}t${t++}`}>{line.slice(last)}</span>);
    return <span key={key}>{parts}{"\n"}</span>;
  });
}

export function IdeTreeNode({ node, depth, onOpen, onOpenPinned }: { node: IdeFileNode; depth: number; onOpen: (id: string, name: string) => void; onOpenPinned?: (id: string, name: string) => void }): ReactElement {
  const [expanded, setExpanded] = useState(depth < 1);
  if (node.kind === "dir") {
    return (
      <>
        <button
          type="button"
          className="jc-tree-node jc-tree-dir"
          style={{ paddingLeft: 8 + depth * 12 }}
          onClick={() => setExpanded((v) => !v)}
        >
          <span className="jc-tree-caret" aria-hidden="true">{expanded ? "▾" : "▸"}</span>
          {node.name}
        </button>
        {expanded && node.children ? node.children.map((c) => (
          <IdeTreeNode key={c.id} node={c} depth={depth + 1} onOpen={onOpen} onOpenPinned={onOpenPinned} />
        )) : null}
      </>
    );
  }
  return (
    <button
      type="button"
      className="jc-tree-node jc-tree-file"
      style={{ paddingLeft: 8 + depth * 12 + 16 }}
      onClick={() => onOpen(node.id, node.name)}
      onDoubleClick={onOpenPinned ? () => onOpenPinned(node.id, node.name) : undefined}
      title={node.name}
    >
      {node.name}
    </button>
  );
}
