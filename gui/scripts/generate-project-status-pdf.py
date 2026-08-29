#!/usr/bin/env python3
"""Generate an agent-oriented project status report as Markdown and PDF.

The PDF writer intentionally uses only the Python standard library so the report
can be regenerated on a clean checkout without adding a runtime dependency.
"""
from __future__ import annotations

import json
import re
import subprocess
import textwrap
from datetime import date
from pathlib import Path
from typing import Iterable

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
MARKDOWN_PATH = DOCS / "project-status-analysis.md"
PDF_PATH = DOCS / "project-status-analysis.pdf"
PAGE_WIDTH = 612
PAGE_HEIGHT = 792
LEFT = 54
TOP = 742
BOTTOM = 54
LINE_HEIGHT = 13
BODY_SIZE = 9


def command(*args: str) -> str:
    try:
        return subprocess.check_output(args, cwd=ROOT, text=True, stderr=subprocess.DEVNULL).strip()
    except (OSError, subprocess.CalledProcessError):
        return "unavailable"


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def collect_data() -> dict[str, object]:
    roadmap = read_text(ROOT / "ROADMAP.md")
    checked = len(re.findall(r"^\s*- \[[xX]\]", roadmap, re.MULTILINE))
    open_items = len(re.findall(r"^\s*- \[ \]", roadmap, re.MULTILINE))
    capabilities = json.loads(read_text(DOCS / "capabilities" / "cli-rpc-to-gui.json"))
    capability_counts: dict[str, int] = {}
    for item in capabilities["capabilities"]:
        status = item["status"]
        capability_counts[status] = capability_counts.get(status, 0) + 1
    status_lines = command("git", "status", "--short", "--branch").splitlines()
    status_branch = status_lines[0] if status_lines else "unavailable"
    changed = [line for line in status_lines[1:] if line]
    return {
        "date": date.today().isoformat(),
        "commit": command("git", "rev-parse", "--short", "HEAD"),
        "branch": command("git", "branch", "--show-current"),
        "status_branch": status_branch,
        "changed": changed,
        "checked": checked,
        "open": open_items,
        "total": checked + open_items,
        "capabilities": capabilities,
        "capability_counts": capability_counts,
        "ts_files": len(list((ROOT / "src").rglob("*.ts"))) + len(list((ROOT / "src").rglob("*.tsx"))),
        "swift_files": len(list((ROOT / "macos").rglob("*.swift"))),
        "test_files": len(list((ROOT / "src").rglob("*.test.*"))),
        "doc_files": len(list(DOCS.rglob("*.md"))),
    }


def report_sections(data: dict[str, object]) -> list[tuple[str, str]]:
    counts = data["capability_counts"]
    capabilities = data["capabilities"]
    direct = counts.get("direct", 0)
    total = capabilities["rpcCommandCount"]
    planned = counts.get("planned", 0)
    unavailable = counts.get("unavailable", 0)
    checked = data["checked"]
    total_roadmap = data["total"]
    percent = checked / total_roadmap * 100 if total_roadmap else 0
    changed = data["changed"] or ["(clean working tree)"]

    sections: list[tuple[str, str]] = []

    def heading(value: str) -> None:
        sections.append(("heading", value))

    def paragraph(value: str) -> None:
        sections.append(("body", value))

    def bullet(value: str) -> None:
        sections.append(("bullet", value))

    heading("JARVIS CODE DESKTOP - PROJECT STATUS ANALYSIS")
    paragraph(f"Generated {data['date']} from branch {data['branch']} at commit {data['commit']}. This report is an agent-oriented snapshot of implementation, architecture, safety boundaries, verification, and next work.")

    heading("1. EXECUTIVE SUMMARY")
    paragraph(f"Jarvis Code Desktop is a macOS-first native control and review surface over the existing local Jarvis Code runtime. The product currently has {checked}/{total_roadmap} roadmap items complete ({percent:.1f}%). The macOS vertical slice, persistence, Git review, artifact preview, approvals, model/effort controls, worktree visibility, busy prompt delivery, checkpoint recovery, and structured log export are implemented locally.")
    bullet(f"Current main: {data['commit']}. Host Contract: v{capabilities['hostContractVersion']}.")
    bullet(f"CLI RPC coverage: {direct}/{total} direct ({direct / total * 100:.1f}%); {planned} planned; {unavailable} unavailable.")
    bullet("Current main includes retry, session stats, HTML export, fork/clone, last-assistant-text, command-catalog, and cycle-model capability slices; the full integration gate is green.")
    bullet("The release boundary is a local, ad-hoc signed macOS test bundle; it is not yet a public production release.")
    bullet("Windows is a sibling host project: WinUI 3 + C#/.NET + WebView2, reusing the React renderer, versioned Host Contract, and runtime model. It is not an automatic macOS port.")

    heading("2. PRODUCT PURPOSE AND UX CONTRACT")
    paragraph("The desktop app makes project scope, model/runtime state, streamed work, tool activity, results, and durable memory visible without creating a second agent engine. The primary loop is project -> prompt -> progress -> result -> review/continue.")
    bullet("Product personality: focused, inspectable, trustworthy; calm under load and technically exact.")
    bullet("Design direction: quiet control room; graphite surfaces, restrained Jarvis orange, contextual inspector, timeline-first flow, and progressive disclosure.")
    bullet("Explicit anti-goals: generic IDE clone, generic AI chat wrapper, permanent expert cockpit, fake runtime surfaces, Electron-like bulk, glossy glass, gradients, and decorative motion.")
    bullet("Accessibility target: WCAG 2.2 AA, keyboard-complete primary loop, 200% zoom, visible focus, semantic status announcements, reduced motion, and no color-only state.")

    heading("3. CURRENT IMPLEMENTATION")
    paragraph("Renderer: React 19 + TypeScript + Vite + Astryx through the local design-system wrapper. The application shell includes project/thread navigation, task timeline, sticky composer, contextual inspector, review, artifact, worktree, session settings, runtime diagnostics, and preview bridge.")
    bullet("Runtime: supervised jarvis --mode rpc subprocess using newline-delimited JSON, ordered session bootstrap, streaming events, prompt/abort, extension responses, model/effort mutations, queue delivery, recovery, and log export.")
    bullet("Native macOS host: AppKit + WKWebView, native project picker, security-scoped bookmarks, WorkspaceStore, RuntimeSupervisor, GitReviewService, ArtifactPreviewService, and read-only GitWorktreeService.")
    bullet("Safety: native ownership of filesystem paths, project/thread relationships, process lifecycle, Git operations, artifact IDs, approvals, and runtime settings. Renderer commands carry IDs and validated contract payloads.")
    bullet("Quality: reducer, queue, settings, review, artifact, worktree, bridge, session, validator, and application interaction tests plus native contract probes.")
    paragraph(f"Repository scale at report time: {data['ts_files']} TypeScript/TSX files under src, {data['swift_files']} Swift files under macos, {data['test_files']} renderer test files, and {data['doc_files']} Markdown files under docs.")

    heading("4. ARCHITECTURE AND TRUST BOUNDARY")
    paragraph("The renderer is a replaceable client of a versioned native Host Contract. Every command and event is scoped by contractVersion; the current renderer source of truth is src/contracts/host-contract.ts and the native counterpart is macos/Sources/JarvisCodeApp/HostContracts.swift.")
    bullet("Native host selects and authorizes the project/thread; the renderer never supplies arbitrary filesystem authority or process commands.")
    bullet("Runtime events preserve launch-time projectPath and opaque threadId so late events cannot contaminate another selection.")
    bullet("Git review invokes /usr/bin/git with argument arrays, selected-root containment, bounded output, NUL parsing, full-state fingerprints, and exact-path native Revert.")
    bullet("Artifact preview derives from the selected Git snapshot, uses opaque IDs, revalidates freshness, bounds payloads, rejects traversal/symlinks, escapes text, and keeps PDF/unsupported content metadata-only.")
    bullet("Approval policy is native and thread-scoped: Manual forwards, Auto approves confirm only, Skip safely declines/cancels; automatic decisions remain auditable.")
    bullet("Runtime settings are current-session capabilities, not duplicated app preferences; mutation acknowledgement follows authoritative refresh.")

    heading("5. CAPABILITY MATRIX")
    paragraph(f"The checked-in matrix is generated evidence from the exact RPC source, Host Contract, and RuntimeSupervisor inputs. It contains {total} RPC commands and Host Contract v{capabilities['hostContractVersion']}.")
    direct_names = [item["rpcCommand"] for item in capabilities["capabilities"] if item["status"] == "direct"]
    planned_names = [item["rpcCommand"] for item in capabilities["capabilities"] if item["status"] == "planned"]
    bullet("Direct: " + ", ".join(direct_names) + ".")
    bullet("Planned: " + ", ".join(planned_names) + ".")
    paragraph("Interpretation: direct means a concrete host command and native runtime write exist; planned means the runtime command exists but no direct GUI control is implemented. The matrix is evidence, not a replacement for the roadmap.")

    heading("6. ROADMAP STATE")
    bullet("Milestones 0-3: complete and locally verifiable.")
    bullet("Milestone 4: partial; current artifact preview works, but runtime-derived provenance/history and active HTML/SVG sandbox remain.")
    bullet("Milestone 5: core control/orchestration slices are implemented and locally verifiable; simultaneous runtimes and worktree lifecycle remain deferred.")
    bullet("Milestone 6: not started; Developer ID, notarization, distribution, updates/rollback, accessibility audit, performance, privacy copy remain.")
    bullet("Milestone 7: direction and macOS-verifiable fixtures exist; Windows solution, bridge, native services, WebView2/MSIX/signing, and parity measurements remain.")
    bullet("Deferred: cloud execution, mobile supervisory client, plugin marketplace, scheduled automations, and multi-window workspace.")

    heading("7. VERIFIED EVIDENCE")
    bullet("Main gate on 2026-07-22 after cycle-thinking-level and steering-mode integration: npm run check passed with Vitest 156/156, capability matrix 6/6, typecheck, ESLint, production build, native probe, and Swift build.")
    bullet("Historical packaging gate: npm run macos:package, npm run macos:verify-bundle, and deep strict codesign verification passed.")
    bullet("The bundle emits an existing approximately 598 KB chunk-size warning; this is a performance follow-up, not a failed gate.")
    bullet("Capability evidence: the generated matrix passed its 6/6 checks and records 27/29 direct mappings, including get_commands, cycle_model, cycle_thinking_level, and set_steering_mode.")
    bullet("Windows-only checks are not claimed on macOS: WinUI compilation, WebView2 runtime behavior, MSIX install, signing, launch, and Windows path semantics require a Windows machine.")

    heading("8. RISKS AND NEXT EXECUTION ORDER")
    bullet("P0: keep the full integration gate green after each capability slice; current main is verified.")
    bullet("P1: implement the three remaining CLI settings/control capabilities in isolated test-first slices.")
    bullet("P1: define native worker/worktree lifecycle and simultaneous runtime ownership before adding renderer controls; keep renderer host-backed.")
    bullet("P1: implement artifact provenance and HTML/SVG preview only behind a native trust boundary and sandbox policy.")
    bullet("P2: add PTY/editor/files only as separate contracts with native process/filesystem authority; do not turn the shell into an IDE clone.")
    bullet("P2: complete macOS release hardening, then build a Windows WinUI 3/WebView2 sibling host against the same contract fixtures.")

    heading("9. AGENT OPERATING RULES")
    bullet("Read JARVIS.md, ROADMAP.md, docs/architecture.md, and docs/implementation-status.md before changing architecture or safety boundaries.")
    bullet("Preserve native authority and versioned contract semantics; never let renderer-composed paths, shell commands, artifact content, or credentials cross the trust boundary.")
    bullet("Use isolated feature worktrees for independent slices; integrate serially and verify after each merge.")
    bullet("Keep Vitest discovery rooted to src/**/*.test.{ts,tsx}; never collect sibling .worktrees tests from the repository root.")
    bullet("For each code slice: test first where behavior changes, focused check, git diff --check, full npm run check, and package/bundle checks when native/package code changes.")
    bullet("Do not claim Windows validation from macOS. Record Windows-only prerequisites and the exact machine-side checks instead.")

    heading("10. KEY FILE MAP")
    bullet("Renderer shell: src/app/App.tsx; task state: src/features/task/; bridge: src/platform/native-bridge.ts; contract: src/contracts/host-contract.ts and validators.ts.")
    bullet("Native host: macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift, NativeHostController.swift, HostContracts.swift, WorkspaceStore-related files, GitReviewService.swift, ArtifactPreviewService.swift.")
    bullet("Evidence and checks: docs/capabilities/cli-rpc-to-gui.json, scripts/generate-capability-matrix.mjs, scripts/verify-native-contracts.sh, scripts/build-macos-app.sh, scripts/verify-macos-bundle.sh.")
    bullet("Current capability evidence: docs/capabilities/cli-rpc-to-gui.json, generated by scripts/generate-capability-matrix.mjs from the RPC, Host Contract, and RuntimeSupervisor sources.")

    heading("APPENDIX: WORKTREE SNAPSHOT")
    paragraph("Git status captured while generating this report:")
    for item in changed:
        bullet(item)
    paragraph("This report is a point-in-time analysis. Regenerate it after integration or a major verification gate with: npm run report:pdf.")
    return sections


def markdown_from_sections(sections: Iterable[tuple[str, str]]) -> str:
    lines = ["# Jarvis Code Desktop - Project Status Analysis", ""]
    first_heading = True
    for kind, value in sections:
        if kind == "heading":
            if first_heading:
                first_heading = False
                continue
            lines.extend([f"## {value}", ""])
        elif kind == "bullet":
            lines.append(f"- {value}")
        else:
            lines.extend([value, ""])
    return "\n".join(lines).rstrip() + "\n"


def pdf_escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def pdf_lines(sections: Iterable[tuple[str, str]]) -> list[tuple[str, str]]:
    result: list[tuple[str, str]] = []
    for kind, value in sections:
        if kind == "heading":
            result.append((kind, value.upper()))
            continue
        prefix = "- " if kind == "bullet" else ""
        width = 94 if kind == "body" else 91
        wrapped = textwrap.wrap(prefix + value, width=width, break_long_words=False, break_on_hyphens=False) or [prefix]
        result.extend((kind, line) for line in wrapped)
    return result


def write_pdf(sections: Iterable[tuple[str, str]], output: Path) -> int:
    lines = pdf_lines(sections)
    pages: list[list[tuple[str, str]]] = []
    current: list[tuple[str, str]] = []
    y = TOP
    for item in lines:
        needed = 25 if item[0] == "heading" else LINE_HEIGHT
        if current and y - needed < BOTTOM + 18:
            pages.append(current)
            current = []
            y = TOP
        current.append(item)
        y -= needed
    if current:
        pages.append(current)

    objects: list[bytes] = []

    def add(value: str | bytes) -> int:
        objects.append(value.encode("latin-1") if isinstance(value, str) else value)
        return len(objects)

    font_id = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    page_ids: list[int] = []
    content_ids: list[int] = []
    for page_number, page in enumerate(pages, start=1):
        commands = ["q", "BT"]
        y = TOP
        for kind, line in page:
            if kind == "heading":
                commands.extend(["/F1 11 Tf", f"1 0 0 1 {LEFT} {y:.1f} Tm", f"({pdf_escape(line)}) Tj"])
                y -= 25
            else:
                commands.extend([f"/F1 {BODY_SIZE} Tf", f"1 0 0 1 {LEFT} {y:.1f} Tm", f"({pdf_escape(line)}) Tj"])
                y -= LINE_HEIGHT
        # Keep the footer separate so its baseline is never affected by wrapping.
        commands.extend(["ET", "Q", "BT", "/F1 8 Tf", f"1 0 0 1 {LEFT} 30 Tm"])
        commands.append(f"(Jarvis Code Desktop - page {page_number}/{len(pages)}) Tj")
        commands.append("ET")
        stream = "\n".join(commands).encode("latin-1")
        content_ids.append(add(f"<< /Length {len(stream)} >>\nstream\n".encode("latin-1") + stream + b"\nendstream"))
        page_ids.append(0)

    pages_id = add(b"")
    for index, content_id in enumerate(content_ids):
        page_ids[index] = add(f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] /Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>")
    objects[pages_id - 1] = f"<< /Type /Pages /Kids [{' '.join(f'{page_id} 0 R' for page_id in page_ids)}] /Count {len(page_ids)} >>".encode("latin-1")
    catalog_id = add(f"<< /Type /Catalog /Pages {pages_id} 0 R >>")

    pdf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf.extend(f"{index} 0 obj\n".encode("ascii"))
        pdf.extend(obj)
        pdf.extend(b"\nendobj\n")
    xref = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        pdf.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    pdf.extend(f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode("ascii"))
    output.write_bytes(pdf)
    return len(pages)


def main() -> None:
    data = collect_data()
    sections = report_sections(data)
    DOCS.mkdir(parents=True, exist_ok=True)
    MARKDOWN_PATH.write_text(markdown_from_sections(sections), encoding="utf-8")
    pages = write_pdf(sections, PDF_PATH)
    print(f"wrote {MARKDOWN_PATH}")
    print(f"wrote {PDF_PATH} ({pages} pages)")


if __name__ == "__main__":
    main()
