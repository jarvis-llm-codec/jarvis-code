import { describe, expect, it } from "vitest";
import type { ArtifactProvenance, ArtifactSummary } from "../../contracts/host-contract";
import { artifactReducer, createInitialArtifactState } from "./artifact-state";

const textArtifact: ArtifactSummary = {
  id: "artifact-text-1",
  path: "reports/summary.md",
  kind: "text",
  mimeType: "text/markdown",
  byteSize: 128,
};
const imageArtifact: ArtifactSummary = {
  id: "artifact-image-1",
  path: "artifacts/preview.png",
  kind: "image",
  mimeType: "image/png",
  byteSize: 256,
};
const snapshot = {
  type: "artifact.snapshot" as const,
  projectId: "project-alpha",
  generatedAt: 1_720_000_000_000,
  artifacts: [textArtifact, imageArtifact],
};

describe("artifactReducer", () => {
  it("loads an authoritative project-scoped artifact list", () => {
    let state = artifactReducer(createInitialArtifactState(), { type: "refresh-requested", projectId: "project-alpha" });
    state = artifactReducer(state, { type: "host-event", event: snapshot });

    expect(state.status).toBe("ready");
    expect(state.artifacts).toEqual(snapshot.artifacts);
    expect(state.selectedArtifactId).toBe(textArtifact.id);
    expect(state.preview).toBeNull();
  });

  it("clears stale preview content while a newly selected artifact loads", () => {
    let state = artifactReducer(createInitialArtifactState(), { type: "host-event", event: snapshot });
    state = artifactReducer(state, { type: "preview-requested", artifactId: textArtifact.id });
    state = artifactReducer(state, {
      type: "host-event",
      event: {
        type: "artifact.preview",
        projectId: snapshot.projectId,
        artifactId: textArtifact.id,
        kind: "text",
        mimeType: textArtifact.mimeType,
        byteSize: textArtifact.byteSize,
        truncated: false,
        text: "# Summary",
      },
    });
    state = artifactReducer(state, { type: "select-artifact", artifactId: imageArtifact.id });

    expect(state.selectedArtifactId).toBe(imageArtifact.id);
    expect(state.previewStatus).toBe("idle");
    expect(state.preview).toBeNull();
  });

  it("ignores stale project and artifact preview events", () => {
    let state = artifactReducer(createInitialArtifactState(), { type: "host-event", event: snapshot });
    state = artifactReducer(state, { type: "select-artifact", artifactId: imageArtifact.id });
    const unchanged = artifactReducer(state, {
      type: "host-event",
      event: {
        type: "artifact.preview",
        projectId: "project-other",
        artifactId: imageArtifact.id,
        kind: "image",
        mimeType: "image/png",
        byteSize: 10,
        truncated: false,
        dataUrl: "data:image/png;base64,AA==",
      },
    });
    const stillUnchanged = artifactReducer(unchanged, {
      type: "host-event",
      event: {
        type: "artifact.preview",
        projectId: snapshot.projectId,
        artifactId: textArtifact.id,
        kind: "text",
        mimeType: "text/plain",
        byteSize: 4,
        truncated: false,
        text: "stale",
      },
    });

    expect(stillUnchanged).toEqual(state);
  });

  it("ignores a late failure from a previously selected artifact", () => {
    let state = artifactReducer(createInitialArtifactState(), { type: "host-event", event: snapshot });
    state = artifactReducer(state, { type: "select-artifact", artifactId: imageArtifact.id });
    state = artifactReducer(state, { type: "preview-requested", artifactId: imageArtifact.id });
    const unchanged = artifactReducer(state, {
      type: "command-failed",
      phase: "preview",
      projectId: snapshot.projectId,
      artifactId: textArtifact.id,
      message: "Old artifact changed",
    });

    expect(unchanged).toEqual(state);
  });

  it("records current-scope provenance in bounded newest-first history", () => {
    let state = artifactReducer(createInitialArtifactState(), { type: "host-event", event: snapshot });
    const provenance = (id: string, createdAt: number): ArtifactProvenance => ({
      type: "artifact.provenance",
      projectId: "project-alpha",
      threadId: "thread-alpha",
      runtimeId: "runtime-alpha",
      artifactId: id,
      source: "runtime-event",
      label: "Generated summary",
      eventType: "tool-result",
      createdAt,
    });

    for (let index = 0; index < 70; index += 1) {
      state = artifactReducer(state, { type: "host-event", event: provenance(`artifact-${index}`, index) });
    }

    expect(state.provenanceHistory).toHaveLength(50);
    expect(state.provenanceHistory![0]).toMatchObject({ artifactId: "artifact-69" });
    expect(state.provenanceHistory!.at(-1)).toMatchObject({ artifactId: "artifact-20" });
    expect(state.provenanceHistory!.every((entry) => entry.artifactId !== state.selectedArtifactId)).toBe(true);
  });

  it("ignores provenance from another project, thread, or runtime", () => {
    let state = artifactReducer(createInitialArtifactState(), { type: "host-event", event: snapshot });
    const current: ArtifactProvenance = {
      type: "artifact.provenance", projectId: "project-alpha", threadId: "thread-alpha", runtimeId: "runtime-alpha",
      artifactId: textArtifact.id, source: "tool-result", label: "current", eventType: "tool", createdAt: 1,
    };
    state = artifactReducer(state, { type: "host-event", event: current });
    const stale: ArtifactProvenance = { ...current, threadId: "thread-other", label: "stale" };
    expect(artifactReducer(state, { type: "host-event", event: stale })).toEqual(state);
  });

  it("resets on project change and clears content on the current preview failure", () => {
    let state = artifactReducer(createInitialArtifactState(), { type: "host-event", event: snapshot });
    state = artifactReducer(state, { type: "preview-requested", artifactId: textArtifact.id });
    state = artifactReducer(state, {
      type: "command-failed",
      phase: "preview",
      projectId: snapshot.projectId,
      artifactId: textArtifact.id,
      message: "Artifact changed",
    });
    expect(state.previewStatus).toBe("error");
    expect(state.preview).toBeNull();
    expect(state.error).toBe("Artifact changed");

    state = artifactReducer(state, {
      type: "host-event",
      event: { type: "workspace.snapshot", projects: [], threads: [], selectedProjectId: "project-beta", selectedThreadId: null },
    });
    expect(state).toMatchObject({ projectId: "project-beta", artifacts: [], selectedArtifactId: null, preview: null, provenanceHistory: [] });
  });
});
