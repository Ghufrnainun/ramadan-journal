## ADDED Requirements

### Requirement: V08 Personal season history

The app SHALL calculate a private summary for a single confirmed season and preserve prior seasons.

#### Scenario: Different lengths

- **WHEN** one season has 29 days and another has 30
- **THEN** count only the selected period and do not fabricate a missing day

#### Scenario: Missing period

- **WHEN** an old target has no reliable season mapping
- **THEN** keep it accessible outside the current totals until resolved

#### Scenario: Private by default

- **WHEN** a user opens a recap
- **THEN** show it privately without publishing notes, mood, reasons or precise location

#### Scenario: No visual effect

- **WHEN** an optional visualization is disabled or unavailable
- **THEN** keep an understandable text recap and archive accessible
