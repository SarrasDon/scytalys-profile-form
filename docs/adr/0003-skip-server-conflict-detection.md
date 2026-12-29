# Skip server conflict detection and recovery UI

We omit optimistic concurrency checks such as `If-Match` headers and HTTP 409 conflict banners for this profile editor. The server treats each confirmed `PATCH` as the latest value.

## Considered options

- We rejected server version checks with a side-by-side conflict resolution banner because they exceed the scope of a single-user profile form built in 3 to 4 hours.

## Consequences

If two browser tabs edit the same field at the same time, the last confirmed write wins. The client still uses per-field edit revisions to prevent single-tab race conditions.
