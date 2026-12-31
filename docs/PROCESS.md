# Process and AI tools log

This file records how we planned and built the Scytalys auto-saving profile form, our design decisions, and the tools we used.

## Assignment scope

The take-home brief asks for a single-page React profile form that auto-saves with no Save button and debounces user input. It must validate fields inline without sending invalid values, show real save status, keep typing unblocked during requests, and manage an ordered list. The deliverables require committing to the working branch with no separate worktrees.

## Planning decisions

We worked through the design in short interview rounds before writing code.

- Backend simulation uses Mock Service Worker to intercept browser `fetch` requests. Network traffic appears in browser DevTools without a separate backend process.
- First visits start with an empty Profile from the Simulated Server. Later visits load the Profile saved on the Simulated Server.
- Data sync sends Partial Updates with `PATCH` containing only changed valid fields. A single-flight queue serializes these requests. Field Revision counters stop late responses from overwriting newer edits.
- Skill List sync sends the complete ordered `skills` array, with a stable ID on each Skill. Users can reorder Skills with drag-and-drop or with keyboard Move Up and Move Down buttons.
- Debouncing waits 500ms after text typing stops. It waits 150ms after discrete changes such as the country dropdown, date picker, newsletter toggle, and Skill List buttons. Rapid clicks batch into one request.
- Validation shows inline errors after text and select fields lose focus. It shows `dateOfBirth` errors on change. After a reload, invalid restored Draft fields show errors right away, while valid restored Draft fields stay untouched. Errors clear live as the user fixes each value. The client never sends invalid fields, and valid changed fields still save.
- Failed saves retry automatically up to 3 times through TanStack Query with exponential backoff of 1s, 2s, and 4s. A manual Retry now button appears only after all retries fail, and unsaved local edits stay intact. Valid fields with pending edits show an amber Unsaved badge that turns red (Not saved) after retries fail. The Skill List border uses the same color.
- Unsaved edits persist in `localStorage` across page reloads. When the page reloads with a saved Draft, the app shows a brief full-page restoring screen while valid Draft fields sync to the Simulated Server.
- We skipped server conflict detection and a recovery banner because they add unnecessary complexity to a single-user Profile form.
- A collapsed Network Simulator bar at the bottom of the page lives in `src/app/network-simulator-bar.tsx` beside `ProfileEditor` in `src/app/app.tsx`. Reviewers can adjust latency (default 300ms to 800ms), set an error rate, force failures, and reset server and Draft state without editing code. `setNetworkSimulatorConfig()` in `src/mocks/db.ts` enforces non-negative latency bounds (`minLatencyMs <= maxLatencyMs`) and error-rate bounds (0 to 1), so the bar does not duplicate clamping logic. `App` passes an `onReset` callback that calls `resetMockServerProfile()`, `clearProfileDraft()` from the Profile barrel, and `window.location.reload()`. That avoids in-place reset or request-abort plumbing in the auto-save hook.
- One framework-free module (`src/features/profile/model/profile-sync.ts`) holds sync state, private Field Revisions, two-tier debouncing, the single-flight queue, validation timing, `getSnapshot()` UI derivation, Draft persistence, and `dispose()` cleanup. `docs/STATE_MODEL.md` documents this module.
- Shared sanitization helpers (`sanitizePartialUpdate` and `sanitizeProfile` in `src/types/profile.ts`) enforce field types and unique Skill IDs across Draft storage, Simulated Server reads, and `PATCH` updates.
- The thin `use-profile-auto-save.ts` hook reads `profileQuery.data` directly for background-refetch updates and subscribes to `sync.getVersion` with React 19 `useSyncExternalStore`. It guards `onRetry` and `onSuccess` across React 19 StrictMode mounts. TanStack Query stays in charge of `GET` loading, cache updates, and retry backoff.
- We removed `useLocalStorage` and `useDebounceCallback` from the auto-save hook to fix a `usehooks-ts@3.1.1` timer leak across component unmounts. Now `usehooks-ts` is used only for the Network Simulator toggle (`useToggle`).
- Project structure follows `alan2207/bulletproof-react` with `src/app`, `src/components/ui`, `src/features/profile`, `src/lib`, `src/mocks`, `src/testing`, and `src/types`. `src/mocks` holds the runtime Simulated Server (`browser.ts`, `handlers.ts`, `db.ts`). `src/testing` holds test-only setup (`setup-tests.ts`, `mocks/server.ts`).
- Type checking uses strict TypeScript flags. We do not use the `effect` library because it overlaps with TanStack Query.
- A tracked `pre-push` hook runs `npm run verify` before pushes. That command runs `typecheck`, `lint`, `check:deps`, and `test`. The `check:deps` script uses `dependency-cruiser` to enforce one-way module boundaries and block circular dependencies. It also stops production code from importing `src/testing/`, and stops production code under `src/features/` from importing `src/mocks/`.
- Browser end-to-end tests live in `e2e/profile-form.spec.ts` and run in Chromium with Playwright (`npm run test:e2e`) against `vite preview` serving the production build. They stay outside `npm run verify` and `.githooks/pre-push` so local pushes stay fast and do not need a browser binary.
- GitHub Actions runs a two-stage pipeline on pushes to `main`, pull requests, and manual runs (`workflow_dispatch`). Stage 1 runs `quality` (typecheck, lint, module boundaries), `test` (Vitest), and `build` (Vite bundle uploaded as the `dist` artifact) in parallel. After those pass, Stage 2 runs `e2e` (Playwright Chromium against the `dist` artifact, with browser caching and failure trace uploads) and `docker` (Docker Buildx with GitHub Actions layer caching and an HTTP smoke test of `/` and `/mockServiceWorker.js`) in parallel.
- A multi-stage Dockerfile builds the Vite bundle in Node 22 and serves static assets, including Mock Service Worker, from unprivileged Nginx on port 8080.

## Workflow and skills used

- Engineering skills from [Matt Pocock's skills repository](https://github.com/mattpocock/skills) structured our workflow. We ran design interviews and wrote domain documentation first, then moved to test-driven development and code review.
- The design-interview and domain-modeling skills produced `GLOSSARY.md` and four Architecture Decision Records in `docs/adr/`.
- Test-driven development guided vertical slices at confirmed public seams:
  - Profile validation and `createProfileSync` (debouncing, Partial Updates, single-flight queuing, Field Revisions, failed Field Revisions, Draft sanitization, and `dispose()` cleanup).
  - Simulated Server config clamping in `setNetworkSimulatorConfig()`.
  - `ProfileEditor` wiring for React, TanStack Query, and MSW (loading, Draft restoration, debounced saves, retries, Country Select, Skill List, and save badges).
  - `NetworkSimulatorBar` (collapse, latency clamping, error rate, forced failures, tooltips, and reset callback).
  - `App` clearing both Simulated Server and Draft storage on reset.
- Simulated Server state and client Drafts use separate `localStorage` keys (`scytalys:mock-server:profile` and `scytalys:client-draft:profile`), matching MSW guidance for small persisted mock state.
- We applied four engineering rules during setup: a fast tracked Git `pre-push` hook (`typecheck`, `lint`, `check:deps`, and `test`), compact Vitest output (`dot` reporter and `silent: 'passed-only'`), comments explaining only why, and tests focused on application behavior rather than third-party library internals.
- We used [ste80-humanizer](https://github.com/Dodaios/ste80-humanizer) and [unslop](https://github.com/cursor/plugins/tree/main/pstack/skills/unslop) to keep documentation and status text in plain English.
- We refined the monochrome hairline utility layout, color contrast, light and dark appearance support, touch targets, reduced-motion handling, and semantic status icons with guidance from [apple-design-skill](https://github.com/dickwu/apple-design-skill) and [unslop-anything](https://github.com/erkamyaman/unslop-anything).

## Tools

- Antigravity coding agent (Google DeepMind) with Gemini models for planning, interviewing, project setup, implementation, and review.
- Vite, React 19, strict TypeScript, Tailwind CSS v4, TanStack Query v5, `usehooks-ts`, `@radix-ui/react-tooltip`, Mock Service Worker v2, Vitest, Testing Library, Playwright, `oxlint`, and `dependency-cruiser`.
