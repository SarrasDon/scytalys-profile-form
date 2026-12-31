# Project instructions

These rules apply to the `scytalys-profile-form` repository and extend your global rules. Where they differ, follow these local rules.

## Repository layout

- `CODING_STANDARDS.md` holds review-stage code conventions for this repository.
- `GLOSSARY.md` defines the domain terms used across code, tests, and documentation.
- `docs/STATE_MODEL.md` documents the client Draft, TanStack Query cache, and `ProfileSync` state model.
- `docs/PROCESS.md` logs planning decisions, workflow steps, and AI tools used.
- `docs/adr/` holds the Architecture Decision Records for this repository.
- `src/` contains application source code and tests under the `bulletproof-react` layout.
- `public/` holds static assets, including `public/mockServiceWorker.js`.
- `.githooks/` holds tracked Git hooks, including the `pre-push` hook.
- `.github/workflows/` holds the GitHub Actions CI configuration.

## Git workflow

- Commit directly on `main` without separate git worktrees. This overrides the global worktree rule because the assignment asks for commits on the working branch.
- The tracked `.githooks/pre-push` hook runs `npm run verify`. Do not push to a remote without explicit user approval.

## Architecture and module boundaries

- Follow the `bulletproof-react` (`apps/react-vite/src/`) folder layout with `src/app`, `src/components`, `src/features/profile`, `src/lib`, `src/mocks` (runtime Simulated Server), `src/testing` (test-only setup and Node MSW server), and `src/types`.
- Keep `npm run check:deps` passing. The rules in `.dependency-cruiser.cjs` block circular dependencies, cross-feature imports, deep imports into feature internals from outside `src/features/`, shared modules importing from features or app, production code importing from `src/testing/`, and production code under `src/features/` importing from `src/mocks/`.
- Put shared types in `src/types/`, or re-export feature types from `src/features/profile/index.ts`.

## Domain model and architecture decisions

- Use the exact domain terms from `GLOSSARY.md`. Update `GLOSSARY.md` when you add or change a domain term.
- Follow the decisions in `docs/adr/`:
  - `0001-partial-updates-with-single-flight-queue.md`
  - `0002-whole-array-skill-list-sync.md`
  - `0003-skip-server-conflict-detection.md`
  - `0004-plain-react-hooks-over-form-library.md`
- Update `docs/STATE_MODEL.md` whenever you add, remove, or change state fields, Field Revision counters, sync coordination variables, storage keys, or React and TanStack Query wiring.
- Update `docs/PROCESS.md` when you introduce new tools, workflows, or significant design decisions.
- Omit internal slash-command names and routing notes from `README.md`, `docs/PROCESS.md`, and other external-facing documentation.

## Stack and runtime behavior

- Use strict TypeScript, React 19, TanStack Query (`@tanstack/react-query`), Tailwind CSS v4, and plain React hooks. Do not add a form library or `effect`.
- Keep Mock Service Worker (`public/mockServiceWorker.js`) active in development, production, and Docker builds. MSW intercepts `fetch` requests in the browser so the Docker container runs without a separate backend.
- Start with an empty profile on first visit. Store mock server state and unsaved drafts in `localStorage`.

## Code conventions

See `CODING_STANDARDS.md` for review-stage style and component conventions.

## Verification and workflow

- During edits, run `./node_modules/.bin/vitest run <test-file> --bail 1` and `node --run typecheck` inside the sandbox so checks do not hit blocked `~/.npmrc` reads.
- Before the final commit, run `node --run typecheck && node --run lint && node --run check:deps && node --run test && node --run build` inside the sandbox (the composite `npm run verify` script calls `npm run` internally and hits blocked `~/.npmrc` reads).
- Playwright (`npm run test:e2e`) needs `BypassSandbox: true` to bind its local preview server.
- Confirm that test runs actually execute tests instead of passing with zero selected or skipped tests.
- Build features with `/tdd`. Confirm public test seams with the user first, then implement one failing test and minimal passing slice at a time. Run one combined review pass before the final commit covering spec, standards, and simplicity cuts.
