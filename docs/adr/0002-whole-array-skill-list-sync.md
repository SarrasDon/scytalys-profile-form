# Sync the Skill List as a whole ordered array

When the user adds, removes, or reorders a Skill, we send the complete ordered `skills` array as one field in the Partial Update. Each entry has a stable `id` and `label`. Untouched Profile fields stay out of the request.

## Considered options

- We rejected sending individual add, remove, and move commands because retrying a failed move after another move shifts indices and corrupts list order.

## Consequences

The server and client keep the same list order after any retry or page reload. A Profile holds a small Skill List, so the request payload stays small.
