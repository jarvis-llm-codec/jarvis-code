import { useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";

import type { MemorySectionField } from "../../contracts/host-contract";
import type { MemoryState } from "../../features/memory/memory-state";

export interface MemoryViewProps {
  projectId: string | null;
  memory: MemoryState;
  onRefresh: (projectId: string) => void;
  onUpdateSection: (projectId: string, field: MemorySectionField, value: string) => void;
  onRecall: (projectId: string, query: string) => void;
}

/**
 * Inspector Memory mode: a read/edit surface over the JLC `JARVIS.md` sections
 * plus recall search. Live because every action is backed by a typed Host
 * Contract command (memory.refresh / memory.updateSection / memory.recall).
 * The renderer never touches the filesystem — the native host reads JARVIS.md
 * and proxies section writes through the sidecar.
 */
export function MemoryView({
  projectId,
  memory,
  onRefresh,
  onUpdateSection,
  onRecall,
}: MemoryViewProps): ReactElement {
  const [query, setQuery] = useState("");

  // Refresh once when a project becomes active and memory has not loaded yet.
  useEffect(() => {
    if (projectId && !memory.present && !memory.loading) {
      onRefresh(projectId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  if (!projectId) {
    return (
      <div className="jc-memory">
        <div className="jc-empty-note">Select a registered project to view its JLC memory.</div>
      </div>
    );
  }

  return (
    <div className="jc-memory">
      <div className="jc-memory-head">
        <div className="jc-memory-title">
          <span className="jc-section-label">JARVIS.md</span>
          {memory.projectName ? <span className="jc-memory-project">{memory.projectName}</span> : null}
        </div>
        <button
          type="button"
          className="jc-ct-btn"
          onClick={() => onRefresh(projectId)}
        >
          {memory.loading ? "Reading… (retry)" : "Refresh"}
        </button>
      </div>

      {memory.path ? <div className="jc-memory-path" title={memory.path}>{memory.path}</div> : null}
      {memory.warnings.length > 0 ? (
        <div className="jc-memory-warn">{memory.warnings.join(" · ")}</div>
      ) : null}

      {!memory.present && !memory.loading ? (
        <div className="jc-empty-note">No JARVIS.md yet. It is created on first project registration.</div>
      ) : null}

      {/* Recall search */}
      <div className="jc-memory-recall">
        <input
          className="jc-memory-input"
          type="text"
          placeholder="Recall past turns (BM25 → bge-m3)…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && query.trim()) onRecall(projectId, query.trim());
          }}
        />
        <button
          type="button"
          className="jc-ct-btn"
          disabled={memory.recalling || !query.trim()}
          onClick={() => onRecall(projectId, query.trim())}
        >
          {memory.recalling ? "Recalling…" : "Recall"}
        </button>
      </div>
      {memory.recall ? (
        <div className="jc-memory-recall-result" data-confidence={memory.recall.confidence}>
          <div className="jc-memory-recall-meta">
            confidence: {memory.recall.confidence} · {memory.recall.fragments.length} fragment(s)
          </div>
          <pre className="jc-memory-recall-text">{memory.recall.text || "(no matching turns)"}</pre>
        </div>
      ) : null}

      {/* Section editors */}
      <div className="jc-memory-sections">
        {memory.sections.map((section) => (
          <MemorySectionCard
            key={section.field}
            field={section.field}
            title={section.title}
            body={section.body}
            saving={memory.saving.includes(section.field)}
            onSave={(value) => onUpdateSection(projectId, section.field, value)}
          />
        ))}
      </div>
    </div>
  );
}

function MemorySectionCard({
  field,
  title,
  body,
  saving,
  onSave,
}: {
  field: MemorySectionField;
  title: string;
  body: string;
  saving: boolean;
  onSave: (value: string) => void;
}): ReactElement {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(body);
  const dirty = useMemo(() => draft !== body, [draft, body]);

  // Sync the draft when a fresh snapshot arrives and we are not editing.
  useEffect(() => {
    if (!editing) setDraft(body);
  }, [body, editing]);

  return (
    <div className="jc-memory-card">
      <div className="jc-memory-card-head">
        <span className="jc-memory-card-title">{title}</span>
        {editing ? (
          <span className="jc-memory-card-actions">
            <button
              type="button"
              className="jc-ct-btn"
              disabled={saving || !dirty}
              onClick={() => {
                onSave(draft);
                setEditing(false);
              }}
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className="jc-ct-btn"
              disabled={saving}
              onClick={() => {
                setDraft(body);
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className="jc-ct-btn" onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <textarea
          className="jc-memory-textarea"
          value={draft}
          spellCheck={false}
          aria-label={`Edit ${field} section`}
          onChange={(e) => setDraft(e.target.value)}
          rows={Math.min(16, Math.max(3, draft.split("\n").length + 1))}
        />
      ) : body.trim() ? (
        <pre className="jc-memory-body">{body}</pre>
      ) : (
        <div className="jc-memory-body jc-memory-body-empty">(empty)</div>
      )}
    </div>
  );
}
