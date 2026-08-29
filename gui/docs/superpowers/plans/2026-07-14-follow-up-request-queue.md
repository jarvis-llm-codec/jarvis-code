# Follow-up Request Queue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow prompts submitted during a busy run to enter Jarvis’s native follow-up queue and show the selected thread’s authoritative pending order in the composer.

**Architecture:** Keep `runtime.prompt` as the only renderer command. `RuntimeSupervisor` chooses ordinary or `streamingBehavior: "followUp"` delivery from its native lifecycle state, while the existing scoped `runtime.event` envelope carries Jarvis `queue_update` events into `TaskState`. A focused composer-drawer component renders queue state without gaining mutation authority.

**Tech Stack:** Swift/AppKit process supervisor, Jarvis JSONL RPC, React 19, TypeScript, Astryx ChatComposer, Vitest, Testing Library.

---

## File map

- Modify `src/features/task/task-state.ts` — add selected-thread follow-up queue state.
- Modify `src/features/task/task-reducer.ts` — validate, scope, replace, and clear queue state.
- Modify `src/features/task/task-reducer.test.ts` — prove queue lifecycle, bounds, and stale-event behavior.
- Create `src/app/FollowUpQueue.tsx` — accessible ordered queue drawer.
- Create `src/app/FollowUpQueue.test.tsx` — focused rendering and empty-state coverage.
- Modify `src/app/App.tsx` — wire queue drawer and busy follow-up affordance into the composer.
- Modify `src/app/App.test.tsx` — prove busy submission, Stop coexistence, and queue updates.
- Modify `src/styles.css` — style the compact composer queue drawer.
- Modify `src/platform/preview-bridge.ts` — simulate runtime queue updates for browser-only development.
- Modify `macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift` — select immediate versus follow-up RPC delivery from native runtime state.
- Modify `macos/Verification/main.swift` — probe exact JSONL prompt delivery and scoped queue events.
- Modify `README.md`, `ROADMAP.md`, `docs/architecture.md`, and `docs/implementation-status.md` — record the implemented Milestone 5 slice and current boundaries.

### Task 1: Task-state queue lifecycle

**Files:**
- Modify: `src/features/task/task-state.ts`
- Modify: `src/features/task/task-reducer.ts`
- Test: `src/features/task/task-reducer.test.ts`

- [ ] **Step 1: Write failing reducer tests**

Add tests that select a workspace, deliver a matching runtime event, and assert:

```ts
state = taskReducer(state, {
  type: "host-event",
  event: runtimeEvent({
    type: "queue_update",
    steering: [],
    followUp: ["Check tests", "Summarize the diff"],
  }),
});
expect(state.followUps).toEqual(["Check tests", "Summarize the diff"]);
```

Also assert that:

- a `queue_update` from another project/thread is ignored;
- an empty matching update clears the list;
- `agent_end`, stopped/failed `runtime.status`, runtime exit, and selection changes clear the list;
- more than 50 items, empty strings, non-string entries, or strings longer than 20,000 code units append a diagnostic and preserve the last valid queue.

- [ ] **Step 2: Run the reducer test and verify RED**

Run:

```bash
npm run test -- src/features/task/task-reducer.test.ts
```

Expected: FAIL because `TaskState.followUps` and `queue_update` handling do not exist.

- [ ] **Step 3: Implement minimal queue state and validation**

Add `followUps: string[]` to `TaskState` and initialize it to `[]`. Add a parser equivalent to:

```ts
const maxFollowUps = 50;
const maxFollowUpLength = 20_000;

function parseFollowUps(event: JarvisRpcEvent): string[] | null {
  if (!Array.isArray(event.followUp) || event.followUp.length > maxFollowUps) return null;
  if (event.followUp.some((item) =>
    typeof item !== "string" || item.trim().length === 0 || item.length > maxFollowUpLength
  )) return null;
  return [...event.followUp];
}
```

Handle `queue_update` before the unsupported-event fallback. Clear queue state on selected-scope terminal lifecycle events while preserving existing timeline behavior.

- [ ] **Step 4: Run the reducer test and verify GREEN**

Run:

```bash
npm run test -- src/features/task/task-reducer.test.ts
```

Expected: all reducer tests pass.

### Task 2: Accessible composer queue UX

**Files:**
- Create: `src/app/FollowUpQueue.tsx`
- Create: `src/app/FollowUpQueue.test.tsx`
- Modify: `src/app/App.tsx`
- Modify: `src/app/App.test.tsx`
- Modify: `src/styles.css`

- [ ] **Step 1: Write failing component and App tests**

Create focused tests asserting that `FollowUpQueue`:

```tsx
render(<FollowUpQueue items={["Check tests", "Summarize the diff"]} />);
expect(screen.getByRole("region", { name: "Queued follow-ups" })).toBeInTheDocument();
expect(screen.getAllByRole("listitem")).toHaveLength(2);
```

Assert that an empty list renders no region. In `App.test.tsx`, emit selected runtime `busy`, submit text through the textbox with Enter, and assert:

- `runtime.prompt` carries the entered text;
- the textbox placeholder is `Add a follow-up…`;
- Stop remains available;
- a matching `queue_update` displays the ordered queue;
- a stale queue event is not rendered;
- an empty update removes the queue drawer.

- [ ] **Step 2: Run the focused UI tests and verify RED**

Run:

```bash
npm run test -- src/app/FollowUpQueue.test.tsx src/app/App.test.tsx
```

Expected: FAIL because the component and App integration do not exist.

- [ ] **Step 3: Implement the queue drawer and App wiring**

Implement a pure component with this semantic shape:

```tsx
export function FollowUpQueue({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="follow-up-queue" role="region" aria-label="Queued follow-ups" aria-live="polite">
      <header><strong>Queued follow-ups</strong><span>{items.length}</span></header>
      <ol>{items.map((item, index) => <li key={`${index}-${item}`}><span>{index + 1}</span><p>{item}</p></li>)}</ol>
    </section>
  );
}
```

Pass it through `ChatComposer.drawer`, set the busy placeholder to `Add a follow-up…`, and keep the current Stop control and enabled busy textbox. Add restrained styles using existing neutral/orange tokens, no new motion, and wrapping text.

- [ ] **Step 4: Run the focused UI tests and verify GREEN**

Run:

```bash
npm run test -- src/app/FollowUpQueue.test.tsx src/app/App.test.tsx
```

Expected: all focused UI tests pass.

### Task 3: Native runtime delivery semantics

**Files:**
- Modify: `macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift`
- Modify: `macos/Verification/main.swift`

- [ ] **Step 1: Add a failing native probe**

Create a dedicated fake JSONL runtime that completes normal bootstrap, records stdin, and emits a `queue_update` when it receives a follow-up prompt. Probe this sequence:

```swift
try supervisor.sendPrompt("Inspect the project")
try supervisor.sendPrompt("Then run the tests")
```

Assert that the command log contains:

```json
{"type":"prompt","message":"Inspect the project"}
{"type":"prompt","message":"Then run the tests","streamingBehavior":"followUp"}
```

Also assert that the forwarded queue event is attributed to the launch project/thread and that a prompt before readiness is rejected.

- [ ] **Step 2: Run the native probe and verify RED**

Run:

```bash
npm run macos:test
```

Expected: FAIL because a busy prompt currently omits `streamingBehavior` and non-ready state is not guarded.

- [ ] **Step 3: Implement native state-aware prompt delivery**

Change `sendPrompt` to require `ready` or `busy`, compose one payload, and add follow-up behavior only for busy state:

```swift
func sendPrompt(_ text: String) throws {
    guard isRunning, let projectURL, let threadId else { throw RuntimeSupervisorError.notRunning }
    guard runtimeStatus == "ready" || runtimeStatus == "busy" else {
        throw RuntimeSupervisorError.notReady
    }
    var payload: [String: Any] = ["type": "prompt", "message": text]
    if runtimeStatus == "busy" {
        payload["streamingBehavior"] = "followUp"
    }
    try write(payload)
    if runtimeStatus == "ready" {
        runtimeStatus = "busy"
        onStatus?(projectURL, threadId, runtimeStatus, nil)
    }
}
```

Add a fixed localized `notReady` error. Do not add renderer-authored streaming behavior or a generic RPC forwarding field.

- [ ] **Step 4: Run the native probe and verify GREEN**

Run:

```bash
npm run macos:test
```

Expected: native persistence/session probe passes.

### Task 4: Preview parity and product documentation

**Files:**
- Modify: `src/platform/preview-bridge.ts`
- Modify: `README.md`
- Modify: `ROADMAP.md`
- Modify: `docs/architecture.md`
- Modify: `docs/implementation-status.md`

- [ ] **Step 1: Update preview behavior**

Track whether the simulated runtime is busy. A prompt received while busy emits a scoped `queue_update` with the new text, then an empty queue update before its simulated user turn completes. Preserve production fail-closed behavior; this remains inside the development-only preview bridge.

- [ ] **Step 2: Update verified product documentation**

Document:

- Milestone 5 queued follow-ups as implemented;
- native `ready` versus `busy` prompt adaptation;
- scoped `queue_update` renderer state;
- Stop clearing queued work through Jarvis abort;
- deferred queue item editing/removal/reorder and durable recovery.

Do not claim simultaneous runtimes, queue persistence, or per-item cancellation.

- [ ] **Step 3: Run static and placeholder checks**

Run:

```bash
npm run typecheck
npm run lint
python3 - <<'PY'
from pathlib import Path
blocked = ["T" + "BD", "T" + "ODO", "implement " + "later", "fill " + "in"]
for name in [
    "docs/superpowers/plans/2026-07-14-follow-up-request-queue.md",
    "docs/superpowers/specs/2026-07-14-follow-up-request-queue-design.md",
]:
    text = Path(name).read_text()
    hits = [word for word in blocked if word in text]
    if hits:
        raise SystemExit(f"{name}: placeholder text: {hits}")
PY
git diff --check
```

Expected: all commands exit 0.

### Task 5: Full release gate and commit

**Files:**
- Review every file listed in the file map.

- [ ] **Step 1: Run the complete verification set after the final patch**

Run:

```bash
npm run check
npm run macos:package
npm run macos:verify-bundle
codesign --verify --deep --strict "artifacts/Jarvis Code.app"
git diff --check
```

Expected: Vitest, TypeScript, ESLint, renderer build, native probe/build, package, bundle, signature, and whitespace checks pass.

- [ ] **Step 2: Review scope and staged diff**

Run:

```bash
git status --short
git diff --stat
git diff --check
```

Expected: only follow-up queue implementation, tests, and documentation are modified.

- [ ] **Step 3: Commit the feature**

```bash
git add src macos README.md ROADMAP.md docs/architecture.md docs/implementation-status.md docs/superpowers/plans/2026-07-14-follow-up-request-queue.md
git diff --cached --check
git commit -m "feat(control): add follow-up queue"
```

- [ ] **Step 4: Verify the commit boundary**

Run:

```bash
git status --short
git log -3 --oneline
```

Expected: worktree is clean and the feature commit follows the design commit.
