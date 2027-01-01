## ADDED Requirements

### Requirement: V01 Local prayer schedule

The app SHALL show times only for a verified city, zone, method and local date.

#### Scenario: Valid saved schedule

- **WHEN** the device is offline and the selected city has a valid saved schedule for today
- **THEN** show its source, saved status, local time and the next applicable event

#### Scenario: Missing date

- **WHEN** the source returns a different date and no valid local entry exists
- **THEN** show an unavailable state, offer retry or city selection and suppress the dependent countdown and reminders

#### Scenario: City change

- **WHEN** a response for the previous city arrives after a city switch
- **THEN** ignore the previous response and keep the selected city visible

### Requirement: V02 Automatic calendar

The app SHALL use the configured regional authority and distinguish an estimate from a confirmed period.

#### Scenario: Unconfirmed date

- **WHEN** the opening date is still estimated
- **THEN** show the estimate label and source without requesting a manual date override

#### Scenario: Revised period

- **WHEN** the authority confirms a different boundary
- **THEN** refresh the period, preserve original record dates and re-evaluate affected displays without silently rewriting user entries
