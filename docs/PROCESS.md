# Process and AI tools log

This file records how we planned and built the Scytalys auto-saving profile form, our design decisions, and the tools we used.

## Assignment scope

The take-home brief asks for a single-page React profile form that auto-saves with no Save button and debounces user input. It must validate fields inline without sending invalid values, show real save status, keep typing unblocked during requests, and manage an ordered list. The deliverables require committing to the working branch with no separate worktrees.

## Planning decisions

We worked through the design in short interview rounds before writing code.

- Backend simulation uses Mock Service Worker, which intercepts browser `fetch` requests. Network traffic appears in browser DevTools without a separate backend process.
- First visits start with an empty profile from the mock server. Later visits load whatever the server saved.
- Data sync sends partial `PATCH` updates containing only changed valid fields. A single-flight queue serializes these requests, and per-field revision counters prevent late responses from overwriting newer edits.
- Skill list sync sends the complete ordered `skills` array, with a stable ID on each skill. Users can reorder skills with drag-and-drop or with keyboard Move Up and Move Down buttons.
- Debouncing waits 500ms after text typing stops. It waits 150ms after discrete changes such as the country dropdown, date picker, newsletter toggle, and skill list buttons so rapid clicks batch into one request.
- Validation shows inline errors after text and select fields lose focus, on change for `dateOfBirth`, and right away after a reload for any invalid restored Draft field. Valid restored Draft fields stay untouched on reload. Errors clear live as the user fixes each value. The client never sends invalid fields, and valid changed fields still save.
- Failed saves retry automatically up to 3 times through TanStack Query with exponential backoff of 1s, 2s, and 4s. A manual Retry now button appears only after all retries fail, and unsaved local edits stay intact. Valid fields with pending edits show an amber Unsaved badge that turns red (Not saved) after retries fail, and the Skill List highlights its border in the same color.
- Unsaved edits persist in `localStorage` across page reloads. When the page reloads with a saved draft, the app shows a brief full-page restoring screen while valid draft fields sync to the server.
- We skipped server conflict detection and a recovery banner because they add unnecessary complexity to a single-user profile form.
- A collapsed Network Simulator bar at the bottom of the page lets reviewers adjust latency between 300ms and 800ms, set an error rate, force failures, and reset server and draft state without editing code. Clicking Reset clears both `localStorage` keys and reloads the page so the auto-save hook does not need in-place reset, abort, or generation-tracking logic.
- Pure sync transitions (`SyncState`) live in `sync-state.ts`, while `use-profile-auto-save.ts` coordinates React state, a discriminated `SaveState` union, debouncing, and the single-flight queue.
- Project structure follows `alan2207/bulletproof-react` with `src/app`, `src/components/ui`, `src/config`, `src/features/profile`, `src/lib`, and `src/testing/mocks`.
- Type checking uses strict TypeScript flags without the `effect` library, avoiding overlap with TanStack Query.
- A tracked `pre-push` hook runs `npm run verify` before pushes. That command runs `typecheck`, `lint`, `check:deps`, and `test`. The `check:deps` script uses `dependency-cruiser` to enforce unidirectional module boundaries and block circular dependencies.
- Browser end-to-end tests live in `e2e/profile-form.spec.ts` and run in Chromium with Playwright (`npm run test:e2e`) against `vite preview` serving the production build. They stay outside `npm run verify` and `.githooks/pre-push` so local pushes stay fast and do not need a browser binary.
- GitHub Actions runs `npm run verify`, `npm run build`, Chromium installation with Playwright, `npm run test:e2e`, and `docker build` on pushes to `main` and pull requests.
- A multi-stage Dockerfile builds the Vite bundle in Node 22 and serves static assets, including Mock Service Worker, from unprivileged Nginx on port 8080.

## Workflow and skills used

- Engineering skills from [Matt Pocock's skills repository](https://github.com/mattpocock/skills) structured our workflow. We ran design interviews and wrote domain documentation first, then moved to test-driven development and code review.
- The design-interview and domain-modeling skills produced `GLOSSARY.md` and four Architecture Decision Records in `docs/adr/`.
- Test-driven development guided vertical slices at two confirmed public seams: pure Profile domain rules (validation, Partial Updates, Field Revisions) and the rendered Profile form screen (debouncing, single-flight saves, retries, Skill List reordering, Draft restoration, and the Network Simulator).
- Mock server state and client Drafts use separate `localStorage` keys (`scytalys:mock-server:profile` and `scytalys:client-draft:profile`) per MSW guidance for small persisted mock state.
- We applied four engineering rules during setup: a fast tracked Git `pre-push` hook (`typecheck`, `lint`, `check:deps`, and `test`), compact Vitest output (`dot` reporter and `silent: 'passed-only'`), comments explaining only why, and tests focused on application behavior rather than third-party library internals.
- We used [ste80-humanizer](https://github.com/Dodaios/ste80-humanizer) and [unslop](https://github.com/cursor/plugins/tree/main/pstack/skills/unslop) to keep documentation and status text in plain English.

## Tools

- Antigravity coding agent (Google DeepMind) with Gemini models for planning, interviewing, project setup, implementation, and review.
- Vite, React 19, strict TypeScript, Tailwind CSS v4, TanStack Query v5, `usehooks-ts`, `@radix-ui/react-tooltip`, Mock Service Worker v2, Vitest, Testing Library, Playwright, `oxlint`, and `dependency-cruiser`.
