## ADDED Requirements

### Requirement: V06 Reader continuity

The app SHALL support surah and juz navigation, translations, bookmarks and resuming a verified passage.

#### Scenario: Resume

- **WHEN** the user returns to a saved verse
- **THEN** restore the correct verse and edition without claiming a completed activity

#### Scenario: Offline content

- **WHEN** a requested translation is not stored on the device
- **THEN** explain its unavailability and keep valid saved text accessible without substituting an unrelated passage

#### Scenario: Attribution

- **WHEN** a licensed translation is displayed
- **THEN** identify its source and edition including required version and credits

### Requirement: V07 Accessible core experience

The app SHALL support Indonesian and English interfaces, Arabic text direction and basic use without installation.

#### Scenario: Language switch

- **WHEN** a user switches interface language
- **THEN** retain the city, notes and reading position and preserve Arabic reading order

#### Scenario: PWA update

- **WHEN** an installed app updates while local changes are pending
- **THEN** preserve the queue and show unsynced state until acknowledgement
