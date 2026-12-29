# Use plain React hooks instead of a form library

We manage form values, touched state, per-field revisions, and pure validation functions with plain React hooks instead of React Hook Form or a schema library. We use TanStack Query for server fetching, mutations, optimistic cache updates, and automatic retries.

## Considered options

- We rejected React Hook Form with Zod because its submit-first model adds indirection for partial auto-saves, per-field revision checks, and local draft restoration without duplicate requests.
- We rejected the `effect` library for typed errors and validation because strict TypeScript covers our domain types and `effect` overlaps with TanStack Query on retries and async state.

## Consequences

All change tracking, validation, and sync logic lives in plain TypeScript modules and React hooks that we can unit test directly. If the app later adds multi-step wizard forms, a form library would be worth reconsidering.
