# Scytalys profile form

This single-page profile editor saves valid field changes automatically without blocking typing during network requests or failures.

## Language

**Profile**:
The user's saved personal record. It contains seven contact and preference fields and a Skill List.
_Avoid_: Account, user object, form data

**Skill**:
A single named entry in a Skill List. Its ID stays the same when its position changes.
_Avoid_: Tag, item, chip

**Skill List**:
An ordered list of unique Skills ranked by the user, where position determines rank.
_Avoid_: Tags array, items list

**Partial Update**:
A save request that sends only the valid Profile fields that changed since the server last confirmed them.
_Avoid_: Full save, snapshot push

**Draft**:
A local copy of unsaved Profile changes stored in the browser until the server confirms them.
_Avoid_: Backup, offline cache

**Field Revision**:
A per-field counter that increases with each user edit. It prevents a late server response from marking a newer edit as saved.
_Avoid_: Version number, timestamp lock

**Simulated Server**:
An in-browser backend that stores the saved **Profile** and handles read and **Partial Update** requests without a remote server.
_Avoid_: Mock server, fake backend, stub server

**Network Simulator**:
A control panel that configures latency, error rate, and forced failures on the **Simulated Server**, and resets both server and **Draft** state.
_Avoid_: Debug bar, dev toolbar, chaos panel
