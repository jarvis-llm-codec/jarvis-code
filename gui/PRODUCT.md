# Product

> **Canonical scope and acceptance:** [`docs/PRODUCT_MASTER_PLAN.md`](docs/PRODUCT_MASTER_PLAN.md). This file is the concise product brief; it does not define an alternative roadmap or information architecture.

## Register

product

## Users

Jarvis Code Desktop serves developers who use local AI coding agents across one or more codebases. They may be experienced terminal users who want better oversight or newer users who need the runtime, project scope, and safety boundaries made legible without learning the TUI first. Their primary job is to select a project, give Jarvis a task, follow its structured progress, review consequential actions, and continue from durable project memory.

## Product Purpose

Jarvis Code Desktop is the native control and review surface for the existing Jarvis Code runtime. It makes project scope, model/runtime state, streamed work, tool activity, results, and durable memory visible without creating a second agent engine. Success means a user can complete the project → prompt → progress → result loop without terminal knowledge while the CLI/TUI remains fully supported and every privileged action remains attributable.

## Brand Personality

Focused, inspectable, trustworthy. The product should feel calm under load, technically exact without being intimidating, and quietly distinctive through the restrained Jarvis orange rather than decoration.

## Anti-references

- A generic IDE clone with a permanent file tree, editor, terminal, and dashboard competing for attention.
- A generic AI chat wrapper that hides project scope, runtime health, tools, and persistence behind conversational chrome.
- A permanent expert cockpit that exposes every model, hook, worker, log, and memory control at once.
- Fake approvals, diffs, history, worker controls, or cloud surfaces that are not backed by a real runtime contract.
- Electron-like visual bulk, gratuitous glass, gradients, oversized rounded cards, and decorative motion.

## Design Principles

1. **Scope before action.** Keep the active project, model, and runtime state understandable before the user sends work.
2. **Show real work, not theater.** Stream runtime events and tool activity from structured contracts; never simulate unavailable capabilities.
3. **Progressive expertise.** Make the primary loop obvious, then reveal diagnostics, memory, and advanced controls contextually.
4. **One runtime, many surfaces.** The desktop app is an adapter over Jarvis Code; it never forks business logic or durable memory ownership.
5. **Review at the point of consequence.** Keep errors, pending actions, and results attached to the task that produced them.

## Accessibility & Inclusion

Target WCAG 2.2 AA. The complete primary loop must work by keyboard, at 200% zoom, with increased contrast, and with reduced motion. Focus is always visible; status changes are announced semantically; color is never the only carrier of state; destructive actions require explicit, persistent controls rather than hover-only affordances.

The current rebuild treats the native Jarvis runtime as the product engine and the app as its scoped control/review surface. Features without a typed native contract remain absent or explicitly unavailable; visual references do not create capability authority.
