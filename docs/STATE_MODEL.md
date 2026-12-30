# State model

This document explains how `scytalys-profile-form` stores, merges, validates, and synchronizes Profile state. Keep this file updated whenever state fields, Field Revision counters, sync coordination variables, storage keys, or React and TanStack Query wiring change.

## Overview

- The app splits data into two layers: the confirmed server Profile and a small local Draft that holds only unsaved edits.
- Every input displays a live merge of those two layers, with local unsaved edits sitting on top of the server Profile until the server confirms them.
- Every local edit writes to browser `localStorage`, so reloading the page or losing the connection preserves unsaved work and retries it on the next load.
- Only one save request runs at a time, so fast edits never race or overwrite newer typing with an older response.
- Per-field Field Revision counters track what has been edited, saved, or failed, so edits made while a save is running stay safe and keep accurate field badges.

## 1. The two sources of truth

1. The confirmed server Profile lives in the TanStack Query cache (a library for fetching and caching server data), managed by `useQuery` (`profileKeys.detail()`) in `src/features/profile/hooks/use-profile-auto-save.ts`. On first load it calls `GET /api/profile`, which Mock Service Worker (a browser-side network interceptor) serves from `localStorage` under `MOCK_SERVER_PROFILE_KEY` (`scytalys:mock-server:profile`) via `src/mocks/db.ts`. Whenever a `PATCH /api/profile` succeeds, `onSuccess` writes the returned Profile into that query cache.
2. Unsaved local changes live inside `createProfileSync` in `src/features/profile/model/profile-sync.ts`. It persists only the unsaved fields (`overrides`) in `localStorage` under `DRAFT_STORAGE_KEY` (`scytalys:client-draft:profile`).

## 2. What lives inside `SyncState`

Inside `src/features/profile/model/profile-sync.ts`, `state` holds seven private fields:

- `overrides` stores only the fields whose local value has not been confirmed by the server yet. Once a field saves or is edited back to match the server value while idle, its key is deleted from `overrides` and cleared from `localStorage`.
- `editRevisions` holds an integer Field Revision counter per field (starting at `0`, or `1` when restored from a Draft). Every user edit increments that field's counter by 1.
- `savedRevisions` holds the highest Field Revision counter confirmed by a successful `PATCH` for each field. If the user types again while a request is in flight, `editRevisions[field]` is higher than `savedRevisions[field]`, so the local edit stays in `overrides` and triggers one follow-up save.
- `failedRevisions` holds the highest Field Revision counter whose save failed for each field. When `failedRevisions[field]` equals `editRevisions[field]`, the UI shows a red `Not saved` badge. As soon as the user edits that field again, `editRevisions[field]` moves ahead and the badge switches back to amber `Unsaved`.
- `touched` records which fields the user blurred (plus invalid fields restored from a Draft on load, and `dateOfBirth` on change). Inline validation messages appear only for touched fields, while invalid fields are always kept out of `PATCH` requests.
- `saveState` drives the header status pill (`idle`, `saving`, `retrying` with `retryAttempt`, `saved`, or `error`).
- `isRestoringDraft` starts `true` when `localStorage` contains a non-empty Draft on load, shows the restoring screen while the initial restore flush runs, and flips to `false` once that attempt settles.

## 3. Runtime coordination variables

Outside `state`, `createProfileSync` keeps six private runtime variables for timing, external-store notifications, and concurrency:

- `version` increments by 1 every time `updateState` replaces `state`. React subscribes to `getVersion()` through `useSyncExternalStore` so store checks compare one primitive number with no manual snapshot cache pointers.
- `confirmedServer` retains the Profile returned by the latest successful `PATCH` whenever `getServerProfile()` still holds the older pre-save reference, and clears automatically once `getServerProfile()` updates. That keeps chained saves, `editField`, `retryNow()`, and `getSnapshot()` accurate even if a caller's cache lags behind.
- `debounceTimer` waits `500ms` after text edits (`fullName`, `email`, `phone`, `bio`) and `150ms` after discrete changes (`country`, `dateOfBirth`, `newsletterOptIn`, `skills`). Each new edit resets the timer.
- `inFlight` enforces the single-flight rule so only one `PATCH` runs at a time. Edits made while `inFlight` is `true` wait until the current request settles, then trigger one chained flush.
- `restoreInFlight` stops `restoreDraft()` from launching two overlapping restore flushes.
- `epoch` increments on `dispose()` (component unmount) so any late response or retry callback from a previous mount is ignored.

In `src/features/profile/hooks/use-profile-auto-save.ts`, two hook refs guard the TanStack Query mutation lifecycle across React 19 StrictMode double-mounts and unmounts:

- `mountGenerationRef` advances on mount and cleanup. Any `mutationFn` call from a disposed mount throws `StaleSaveError` so TanStack Query stops retrying, and any late `onSuccess` from an unmounted pass skips writing stale data into the query cache.
- `onRetryRef` points to the active save call's `onRetry` callback and clears in `finally` only when its identity still matches, preventing a disposed StrictMode pass from clearing the active mount's retry indicator.

## 4. End-to-end flow of one edit

1. The user edits a field in `src/features/profile/components/profile-editor.tsx`.
2. `editField` increments `editRevisions[field]`, updates `overrides` (or deletes the key if idle and equal to the server value), writes `overrides` to `localStorage`, increments `version`, notifies React, and restarts the debounce timer.
3. When the timer fires, `flush` calls `buildPatch` to pick only valid fields where `editRevisions > savedRevisions` and the value differs from the resolved server Profile.
4. If the patch is empty, `flush` prunes any overrides that now match the server Profile and sends no network request.
5. Otherwise `inFlight` becomes `true`, `saveState` becomes `saving`, and `useMutation` in `src/features/profile/hooks/use-profile-auto-save.ts` sends `PATCH /api/profile`.
6. On failure, TanStack Query retries up to 3 times (`1s`, `2s`, `4s` exponential backoff) and invokes `onRetry` to update `saveState` to `retrying`.
7. On success, `onSuccess` updates the TanStack Query cache, `ProfileSync` updates `savedRevisions`, removes confirmed fields from `overrides` and `localStorage`, and immediately chains another `flush` if newer valid edits arrived while the request was running.
8. If all retries fail, `failedRevisions` marks the unsaved fields, `overrides` stays in `localStorage`, and `saveState` becomes `error` so the user can click `Retry now`.

## 5. How React renders the view

In `src/features/profile/hooks/use-profile-auto-save.ts`, the hook reads `profileQuery.data` directly during render, subscribes to local changes with `useSyncExternalStore(sync.subscribe, sync.getVersion, sync.getVersion)`, and calls `sync.getSnapshot(serverProfile)` inline:

- Reading `profileQuery.data` during render ensures TanStack Query re-renders the editor when initial loads or background refetches bring fresh server data.
- `buildSnapshot` merges `serverProfile` with `state.overrides` and returns only the five UI-facing fields (`profile`, `fieldErrors`, `fieldSaveStatus`, `saveState`, and `isRestoringDraft`).
- Pure UI state that never needs persistence stays local to its component, such as the new-skill input text, duplicate-label error message, and drag index in `src/features/profile/components/skill-list-editor.tsx`, and the open or closed toggle in `src/app/network-simulator-bar.tsx`.

## 6. Sanitization boundaries

Both `localStorage` boundaries share `sanitizePartialUpdate` and `sanitizeProfile` in `src/types/profile.ts`:

- Unknown keys and fields with the wrong primitive type are dropped.
- A Skill List is kept only when it is an array of objects with string `id` and `label` fields and no duplicate `id` values. Repeating a Skill ID drops the malformed `skills` update so existing valid Skills stay intact and removing one Skill can never delete two rows.
- `createLocalStorageDraftStorage` sanitizes Drafts loaded from `localStorage`, and `readMockServerProfile` and `patchMockServerProfile` in `src/mocks/db.ts` sanitize Simulated Server storage and incoming `PATCH` payloads once.
