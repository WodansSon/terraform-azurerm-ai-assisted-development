# Hosted Toolkit Changelog

The Hosted Toolkit is a pre-adoption experiment deployed directly from source. These [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) notes describe the current capabilities; there is no versioned Hosted release.

## [Unreleased]

### Added

- **Hosted pull request reviews.** Deploy path-specific guidance for AzureRM implementation, acceptance tests, and documentation into a target fork. A resumable paired-review workflow lets maintainers compare Copilot feedback with and without that guidance before deciding whether to adopt it.
- **Rule catalog and source evidence.** Assess contributor guidance, Interactive Toolkit rules, and maintainer proposals against existing Hosted and protected rules. Each recommendation retains its supporting passages, rationale, and applicability so maintainers can trace proposed wording back to its sources.
- **Local rule curation.** The New Workbench keeps eligible candidates and excluded assessments in separate views. Maintainers can inspect coverage and scores, edit wording, contest an exclusion, or record a decision without overwriting the original assessment. Protected rules are read-only.
- **Rule Issues and comparisons.** Review duplicates, overlaps, and conflicts against the actual quoted passages. Applicable issues can be opened from Details; comparisons between versions that would not be published together are available separately for reference. A resolved overlap shows the **Kept Both as Written** decision and its note instead of asking the maintainer to decide again.
- **Promotion Plan and Preview.** Review selected changes and linked retirements together, undo a decision, inspect the proposed guidance diff, and see its effect on token headroom. **Review Changes** identifies outstanding requirements before a verified CODEOWNER can export the approved changes. A recommendation alone never publishes a rule.
- **Contextual AI assistance.** Candidates, assessments, and Rule Issues each have their own conversation. Maintainers can choose a model and reasoning effort for chat separately from rule evaluation, inspect saved findings without rerunning the evaluator, and start a new chat without losing unsent input or another conversation.

### Changed

- **Save and resume.** The New Workbench reopens decisions, wording, checks, and conversations from local SQLite without rebuilding source assessments or requiring a draft file. It runs alongside the legacy Workbench without migrating its data or replacing the published catalog.
- **Explicit semantic checks.** Saving wording does not launch AI or approve the Plan. Maintainers choose when to check relationships; changing the checked wording marks the previous result stale. Unselected alternatives remain available as evidence without blocking unrelated changes.

### Fixed

- The New Workbench accepts Copilot CLI metadata protocols 3 and 4 and checks runtime dependencies, authentication, and required models before changing saved work or staging the site. Compatibility requirements, initial model settings, and repository adoption settings are now separate sections of one configuration file.
- Opening a related Rule Issue selects the exact issue even when a previous search hid it. Matching searches and ordinary tab navigation retain the search text.
- An exclusion decision no longer implies permission to retire an existing rule. Linked retirements are visible in the Plan, and undoing a decision preserves unrelated work.
