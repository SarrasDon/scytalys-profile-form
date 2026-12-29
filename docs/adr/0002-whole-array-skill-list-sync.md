# Sync the skill list as a whole ordered array

When the user adds, removes, or reorders a skill, we send the complete ordered `skills` array as one field in the partial update. Each entry has a stable `id` and `label`. Untouched profile fields stay out of the request.

## Considered options

- We rejected sending individual add, remove, and move commands because retrying a failed move after another move shifts indices and corrupts list order.

## Consequences

The server and client keep the same list order after any retry or page reload. A profile holds a small list of skills, so the request payload stays small.
