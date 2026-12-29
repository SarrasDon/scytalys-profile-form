# Send partial updates through a single-flight queue

We send only changed valid fields in each save request and allow at most one save request in flight at a time. We track an edit revision and a confirmed saved revision for each field so a late response cannot clear a newer edit made during the request.

## Considered options

- We rejected sending full-profile snapshots on every save because one invalid field, such as a half-typed email, would block saving unrelated valid fields like full name or skills.
- We rejected aborting in-flight requests with `AbortController` on every new edit because editing a second field would cancel the first field's running save.
- We rejected parallel overlapping `PATCH` requests because variable network latency can reorder responses and overwrite newer values with older ones.

## Consequences

Typing stays unblocked while a request runs. The queue holds valid edits made during a request in one pending batch and sends them when the current request finishes.
