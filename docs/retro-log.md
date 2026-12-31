# Project Retro Log (`scytalys-profile-form`)

This log tracks repository-specific retrospective findings, rules, and checked sessions for `scytalys-profile-form`. Cross-project lessons live in `~/.gemini/retro-log.md`.

## Watermark

- **Checked through**: `2026-12-30T18:25Z` (plus retro session `2e96ef8c` on `2026-12-31`)
- **Total checked sessions**: 29 (19 user sessions, 7 reviewer sessions, 2 exploration subagents, 1 retro session)

### Checked session IDs

- `5b9c5a64-c18f-49f9-810b-4fdae86a188a`
- `2d651810-8ed2-473d-aaaa-b6eee5fed616`
- `a5cda52b-af9c-4db8-b86c-422d08118395`
- `028514a8-0641-4c3a-885a-aea0097d1598`
- `738e6641-c207-40b0-9448-23ca090518cb`
- `a9882902-b1f8-45cb-8181-e93cfda36ecc`
- `9e5e2d28-a0ba-4c9d-bfe6-54838eb44257`
- `3d6f2147-ec15-4c68-babb-a4d3acd12624`
- `ecf3efd2-ff76-4141-bd02-7f7e7d4e86d0`
- `f86cf547-7725-4c73-a401-29c3e8eab379`
- `500f33e7-54e0-48fb-9c29-3d432141cfe8`
- `a71bab21-652b-46ec-875c-3d7202e13f07`
- `ebeb0d5a-a942-4b56-b863-c71edd7edf79`
- `b6ad0caf-e145-4b30-a83a-c196ae66d63e`
- `1562be2f-f6f1-41d7-8c90-04bf49fed51a`
- `47704c92-c929-4d22-9b60-ed76503600d9`
- `fb9ead78-8f9d-4377-99e8-227c5bf688b6`
- `ad5bb9fb-50c6-435c-a05f-2f8ab6a83121`
- `d3623643-0535-484c-85b3-1f810329d6ff`
- `67537f7f-6e2c-411b-8e7f-e687ddf0647c`
- `ef850865-6077-44a8-b220-c72151f3de6e`
- `37f8f09f-0b0d-4fe5-960d-1656c89d0511`
- `da42a3ee-d958-425a-8340-8a3f621a5c8e`
- `53813f0e-0555-439f-b305-17b5ad30d03e`
- `f5ecf9a8-273c-4b33-b89c-3ecd4fc9ad8a`
- `4db6274c-f81d-461a-bf47-d3b2d7416cab`
- `47ebf7ad-e0d5-42b0-9783-cbe7e082a068`
- `fddd3409-36de-41c7-8717-029682c54299`
- `2e96ef8c-2e43-4a38-a123-e44487c94a71`

## Next retro focus ideas

- (none yet)

## Entry 1: 2026-12-31 (baseline across Dec 29 to Dec 30, 2026)

- **Scope**: 28 past sessions (`5b9c5a64` through `fddd3409`) plus retro session `2e96ef8c`.

### Project findings

- `AGENTS.md` recommended `npx vitest run` and `npm run typecheck`, which hit blocked `~/.npmrc` reads in the sandbox (`ecf3efd2`, `3d6f2147`).
- Playwright exited `255` inside the sandbox when binding its local preview server (`47ebf7ad`). Outside the sandbox, Playwright passed 64 of 64 runs and Vitest passed 2,400 of 2,400 runs with zero flakiness.
- Over-built state logic forced two simplification passes (`2d651810` replaced complex reset plumbing with `useReducer` and a reload; `53813f0e` replaced triple-cached snapshot state with `useSyncExternalStore`).
- `usehooks-ts` v3.1.1 `useDebounceCallback` leaked an unmount timer and broke CI (`b6ad0caf`), and review fixes did not always start with a reproducing test (`2d651810`).

### Project changes applied

- Updated `AGENTS.md` verification commands to `./node_modules/.bin/vitest run <test-file> --bail 1` and `node --run typecheck`.
- Added a note in `AGENTS.md` that `npm run test:e2e` needs `BypassSandbox: true` to bind its local preview server.
- Created `docs/retro-log.md` with the 29 checked session IDs.

### What worked well (keep doing)

- `dependency-cruiser`, `oxlint --deny-warnings`, and `.githooks/pre-push` caught boundary and lint issues early.
- `docs/STATE_MODEL.md`, `GLOSSARY.md`, and concise review-only `CODING_STANDARDS.md` gave reviewers clear anchors.
- Repeated Playwright and Vitest runs proved zero flakiness before finalizing.

### Project watch list for next retro

Grade each item as `worked`, `partial`, `not triggered`, or `still failing`:

1. Inner-loop checks use `./node_modules/.bin/vitest` and `node --run typecheck` inside the sandbox with zero `~/.npmrc` `EPERM` hits.
2. Playwright runs go straight to `BypassSandbox: true` without hitting exit `255` first.
3. State or concurrency edits stay readable and match `docs/STATE_MODEL.md` and `docs/PROCESS.md` without extra caching layers.
