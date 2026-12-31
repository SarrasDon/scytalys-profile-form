# Scytalys Auto-Saving Profile Form

[![CI](https://github.com/SarrasDon/scytalys-profile-form/actions/workflows/ci.yml/badge.svg)](https://github.com/SarrasDon/scytalys-profile-form/actions/workflows/ci.yml)

Live demo: https://scytalys-profile-form.vercel.app

A single-page React profile editor that saves valid changes automatically with no Save button, keeps typing unblocked during network requests, and manages an ordered Skill List.

## How to run

Install dependencies and start the development server at http://localhost:5173 (Node 22+):

```bash
npm install
npm run dev
```

Run all fast local checks (typecheck, linter, module boundary checks, and unit/screen tests, also run by `.githooks/pre-push`):

```bash
npm run verify
```

Build and preview the production bundle:

```bash
npm run build
npm run preview
```

Run the Playwright browser end-to-end tests in Chromium against the built app (also run in GitHub Actions CI after `npm run build`):

```bash
npx playwright install chromium
npm run build
npm run test:e2e
```

Run the containerized build with Docker (serves the built app and Mock Service Worker from Nginx at http://localhost:8080):

```bash
docker build -t scytalys-profile-form .
docker run --rm -p 8080:8080 scytalys-profile-form
```

## How to test key flows

1. Open the app and open browser DevTools on the Network tab. Mock Service Worker intercepts real `GET /api/profile` and `PATCH /api/profile` requests right in the browser.
2. Edit several fields and watch the status pill change from `Saving...` to `Saved` without blocking typing. Inspect the `PATCH /api/profile` request body to confirm it sends only changed valid fields after debounce (500ms for text inputs, 150ms for discrete controls).
3. Type an invalid email, blur the field to trigger inline validation, and edit Full name. Confirm that Full name saves while the invalid email stays out of the `PATCH` payload.
4. Add Skills, reorder them with drag-and-drop or the keyboard Move Up and Move Down buttons, and reload the page. Confirm the exact order persists.
5. Expand the collapsed **Network Simulator** bar at the bottom of the page. Enable **Force failures**, edit a field, and watch the three automatic retries (1s, 2s, 4s), the red `Not saved` badge, and the **Retry now** button. Uncheck **Force failures** and click **Retry now** to recover, or click **Reset server and draft** to clear both `localStorage` keys and start fresh.

## Where to start reading

- [`src/features/profile/model/profile-sync.ts`](src/features/profile/model/profile-sync.ts): Field Revisions, two-tier debouncing, single-flight queuing, validation timing, and Draft persistence.
- [`src/features/profile/hooks/use-profile-auto-save.ts`](src/features/profile/hooks/use-profile-auto-save.ts): React 19 `useSyncExternalStore` subscription and TanStack Query fetching, cache updates, and retry backoff.
- [`src/features/profile/components/profile-editor.tsx`](src/features/profile/components/profile-editor.tsx) and [`src/features/profile/components/skill-list-editor.tsx`](src/features/profile/components/skill-list-editor.tsx): Form fields, save badges, and accessible Skill List reordering.
- [`src/mocks/handlers.ts`](src/mocks/handlers.ts) and [`src/mocks/db.ts`](src/mocks/db.ts): Simulated Server handlers and Network Simulator configuration.
- [`e2e/profile-form.spec.ts`](e2e/profile-form.spec.ts): Chromium end-to-end tests for auto-save, partial validation, Skill reordering, and error recovery.

## Key design decisions

- Partial Updates over a single-flight queue ([ADR 0001](docs/adr/0001-partial-updates-with-single-flight-queue.md)): Each `PATCH /api/profile` request sends only changed valid fields. At most one request runs at a time, and any edits made while a request runs wait in one pending batch. Per-field Field Revision counters stop a late response from marking a newer edit as saved or overwriting live input.
- Two-tier debouncing: Text inputs (`fullName`, `email`, `phone`, `bio`) wait 500ms after typing stops. Discrete controls (`country`, `dateOfBirth`, `newsletterOptIn`, and `skills`) wait 150ms so rapid clicks batch into one request.
- Whole-array Skill List sync ([ADR 0002](docs/adr/0002-whole-array-skill-list-sync.md)): Adding, removing, or reordering a Skill sends the full ordered `skills` array with a stable `id` on each item. Users can reorder skills by dragging or with keyboard Move Up and Move Down buttons.
- Plain TypeScript sync module with React hooks and TanStack Query ([ADR 0004](docs/adr/0004-plain-react-hooks-over-form-library.md)): Sync state, per-field and failed Field Revisions, two-tier debouncing, single-flight queuing, validation timing, sanitized `localStorage` Draft persistence, and `dispose()` cleanup live in `src/features/profile/model/profile-sync.ts`. The thin `useProfileAutoSave` hook subscribes with React 19 `useSyncExternalStore`, while TanStack Query handles profile fetching, cache updates, and automatic retries (3 attempts with 1s, 2s, and 4s backoff before showing a manual Retry now button). `usehooks-ts` handles the Network Simulator toggle.
- Accessible controls and tooltips: Shared `Button` and `IconButton` primitives wrap action controls with Radix UI (`@radix-ui/react-tooltip`) tooltips on hover and keyboard focus. The country selector supports keyboard navigation, and the Skill List supports both drag-and-drop and keyboard reordering.
- Browser-native Simulated Server: Mock Service Worker intercepts real `fetch` calls in development, production, and Docker builds so traffic appears in browser DevTools. Saved Simulated Server state (`scytalys:mock-server:profile`) and unsaved client Drafts (`scytalys:client-draft:profile`) use separate `localStorage` keys. A collapsed Network Simulator bar at the bottom lets reviewers adjust latency (300ms to 800ms), set an error rate, force failures, or reset the app. Clicking Reset clears both `localStorage` keys and reloads the page so the auto-save hook stays free of in-place reset plumbing.

## Architecture and documentation

- Folder layout follows `bulletproof-react` (`src/app`, `src/components/ui`, `src/features/profile`, `src/lib`, `src/mocks`, `src/testing`, and `src/types`), with `dependency-cruiser` (`npm run check:deps`) enforcing module boundaries.
- [GLOSSARY.md](GLOSSARY.md) defines the domain terms used across code, tests, and docs.
- [docs/STATE_MODEL.md](docs/STATE_MODEL.md) explains the client Draft, TanStack Query cache, and `ProfileSync` state model end to end.
- [docs/PROCESS.md](docs/PROCESS.md) records the planning decisions, workflow, and tools used.
- [docs/adr/](docs/adr/) holds the four Architecture Decision Records.

## Trade-offs

- We skipped server-side optimistic concurrency checks (`If-Match` / HTTP 409 conflict banners) because a single-user profile editor does not justify that complexity ([ADR 0003](docs/adr/0003-skip-server-conflict-detection.md)).
- Inline errors appear after text and select fields lose focus, on change for `dateOfBirth`, and right away after a reload for any invalid restored Draft field. Valid restored Draft fields stay untouched on reload. Invalid fields stay out of save requests while valid changed fields still save.
- Unsaved edits persist in `localStorage` across page reloads and sync automatically behind a brief restoring screen on reload.
- Failed edits stay in the local Draft instead of rolling back so Retry now can resend them without losing work. Valid fields with pending edits show an amber Unsaved badge that turns red (Not saved) after retries fail, and the Skill List highlights its border in the same color.

## What I would improve with more time

- Add `If-Match` / ETag conflict detection and a merge prompt if multiple browser tabs or users could edit the same profile at once.
- Move the Simulated Server to a lightweight Node/Express API with real database storage if multi-device persistence were required.
