import { useEffect } from "react";
import type { ReactElement } from "react";

import type { AgentRole, RoleModelSlot } from "../../contracts/host-contract";
import type { RoleModelsState } from "../../features/role-models/role-models-state";

export interface HarnessViewProps {
  projectId: string | null;
  threadId: string | null;
  roleModels: RoleModelsState;
  onRefresh: (projectId: string, threadId: string) => void;
  onSetModel: (projectId: string, threadId: string, role: AgentRole, provider: string, modelId: string) => void;
}

const ROLE_LABELS: Record<AgentRole, { title: string; note: string }> = {
  chat: { title: "Chat", note: "The interactive turn model." },
  subagent: { title: "Subagent", note: "Model that delegate_subagent runs on." },
  encoder: { title: "Encoder", note: "Memory encoder / router model." },
};

/**
 * Inspector Harness mode: per-role (chat / subagent / encoder) model selection.
 * Live model assignment is backed by runtime.roleModels.setModel; the variant
 * and fallback chain are shown read-only (the runtime owns chain composition,
 * OMO-style), so this stays honest rather than faking an editor.
 */
export function HarnessView({
  projectId,
  threadId,
  roleModels,
  onRefresh,
  onSetModel,
}: HarnessViewProps): ReactElement {
  useEffect(() => {
    if (projectId && threadId && roleModels.slots.length === 0 && !roleModels.loading) {
      onRefresh(projectId, threadId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, threadId]);

  if (!projectId || !threadId) {
    return (
      <div className="jc-harness">
        <div className="jc-empty-note">Start a session to configure its per-role model harness.</div>
      </div>
    );
  }

  return (
    <div className="jc-harness">
      <div className="jc-harness-head">
        <span className="jc-section-label">Model harness</span>
        <button type="button" className="jc-ct-btn" onClick={() => onRefresh(projectId, threadId)}>
          {roleModels.loading ? "Reading… (retry)" : "Refresh"}
        </button>
      </div>

      {roleModels.slots.length === 0 && !roleModels.loading ? (
        <div className="jc-empty-note">No role models reported yet.</div>
      ) : null}

      <div className="jc-harness-slots">
        {roleModels.slots.map((slot) => (
          <RoleSlotCard
            key={slot.role}
            slot={slot}
            models={roleModels.availableModels}
            applying={roleModels.applying.includes(slot.role)}
            onSelect={(provider, modelId) => onSetModel(projectId, threadId, slot.role, provider, modelId)}
          />
        ))}
      </div>
    </div>
  );
}

function RoleSlotCard({
  slot,
  models,
  applying,
  onSelect,
}: {
  slot: RoleModelSlot;
  models: HarnessViewProps["roleModels"]["availableModels"];
  applying: boolean;
  onSelect: (provider: string, modelId: string) => void;
}): ReactElement {
  const label = ROLE_LABELS[slot.role];
  const currentKey = slot.currentModel ? `${slot.currentModel.provider}:${slot.currentModel.id}` : "";
  return (
    <div className="jc-harness-card">
      <div className="jc-harness-card-head">
        <span className="jc-harness-role">{label.title}</span>
        {slot.variant ? <span className="jc-harness-variant" title="Reasoning-effort variant">{slot.variant}</span> : null}
      </div>
      <div className="jc-harness-role-note">{label.note}</div>

      <label className="jc-harness-select-wrap">
        <span className="jc-visually-hidden">{label.title} model</span>
        <select
          className="jc-harness-select"
          value={currentKey}
          disabled={applying || models.length === 0}
          onChange={(e) => {
            const [provider, ...rest] = e.target.value.split(":");
            const modelId = rest.join(":");
            if (provider && modelId) onSelect(provider, modelId);
          }}
        >
          {currentKey === "" ? <option value="">Select a model…</option> : null}
          {models.map((m) => (
            <option key={`${m.provider}:${m.id}`} value={`${m.provider}:${m.id}`}>
              {m.name} ({m.provider})
            </option>
          ))}
        </select>
        {applying ? <span className="jc-harness-applying">applying…</span> : null}
      </label>

      {slot.fallbackChain && slot.fallbackChain.length > 0 ? (
        <div className="jc-harness-chain">
          <div className="jc-harness-chain-label">Fallback chain (read-only)</div>
          <ol className="jc-harness-chain-list">
            {slot.fallbackChain.map((rung, i) => (
              <li key={i}>
                <code>{rung.model}</code>
                {rung.variant ? <span className="jc-harness-rung-variant"> · {rung.variant}</span> : null}
                <span className="jc-harness-rung-providers"> — {rung.providers.join(", ")}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
