# Orca renderer UI provenance gate

**Status:** blocked for source reuse
**Checked:** 2026-07-16
**Scope:** `feature/orca-renderer-ui` and its protected commit `005362e`

## Evidence

- The repository has no configured Git remote that identifies an Orca upstream.
- Tracked source, documentation, and configuration contain no Orca URL, revision, license, notice, copyright, or attribution record.
- No Orca source tree or vendored dependency is tracked in this repository.
- The protected renderer WIP was committed locally as `005362e` by the local Git author, but that does not establish an upstream provenance or reuse right.

## Decision

No Orca source, assets, icons, strings, styles, or implementation details may be copied, vendored, or translated into this repository unless all of the following are recorded and reviewed:

1. canonical upstream URL and immutable revision;
2. applicable license and required attribution/NOTICE text;
3. a file-level reuse inventory; and
4. the Jarvis-authored boundary around any permitted reuse.

Until then, the existing renderer UI is treated as Jarvis-authored work that may use only high-level product concepts (for example, thread organization and workspace hierarchy). It must not claim Orca compatibility or attribution, and no upstream notice can be emitted without verified terms.

## Unblock input

Provide the exact Orca repository/archive URL, revision, and license/NOTICE files. Re-run this review before merging any source-derived change.
