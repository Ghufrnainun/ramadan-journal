## ADDED Requirements

### Requirement: V03 Guest record

The app SHALL allow basic tracking and private writing without authentication, installation or location permission.

#### Scenario: Local save

- **WHEN** a guest records an activity offline after loading the app and reopens it
- **THEN** show the same entry with an on-device label and an export option

#### Scenario: No space

- **WHEN** a local write fails
- **THEN** retain the draft for copying and show failure without claiming success

### Requirement: V04 Account isolation

The app SHALL keep guest data and each account separate and acknowledge individual sync operations.

#### Scenario: Import choice

- **WHEN** a guest signs in with Google
- **THEN** offer an explicit import choice and leave guest records separate on cancellation

#### Scenario: Retry

- **WHEN** an acknowledged write is replayed with the same operation ID
- **THEN** return its result without duplicating the entry

#### Scenario: Conflict

- **WHEN** two devices submit different versions of a journal entry
- **THEN** retain both versions for the owner to resolve

#### Scenario: Other user

- **WHEN** another user signs in on the same device
- **THEN** keep the previous account data inaccessible and never send its queue as the new user

#### Scenario: Account control

- **WHEN** the verified owner requests an export or confirms account deletion
- **THEN** limit the action to that account and report the result and any pending retention

### Requirement: V05 Voluntary activity tracking

The app SHALL support fasting status, prayers, tarawih, Quran reading, charity, private notes and optional goals without scoring missed days.

#### Scenario: Status choice

- **WHEN** a user marks not fasting
- **THEN** keep other activities available without requiring a reason

#### Scenario: Sunset

- **WHEN** Maghrib passes while the status is fasting in progress
- **THEN** do not mark the fast completed without user confirmation

#### Scenario: Edit history

- **WHEN** a user corrects a past entry or pauses a goal
- **THEN** change only the selected record or goal and preserve previous history
