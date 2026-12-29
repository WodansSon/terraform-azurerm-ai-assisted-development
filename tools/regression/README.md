# Regression harness

Use [regression.ps1](regression.ps1) from PowerShell 7.2 or later. Run the examples below from `tools/regression/`. From the repository root, use `.\tools\regression\regression.ps1` instead.

**The harness scores stored results.** It does not invoke Copilot, run provider tests or prove how a live skill will respond.

## Quick start

```powershell
.\regression.ps1 -Help
Get-Help .\regression.ps1 -Detailed
Get-Help .\regression.ps1 -Examples
.\regression.ps1 -Validate
.\regression.ps1 -Run
```

`-Validate` checks the corpus without scoring. `-Run` validates, scores each eligible case once, writes the latest reports and archives a snapshot. Open `results/latest/regression-suite.txt` to see individual pass, fail and skip results.

<a name="find-a-regression"></a>

## Find a regression

Start with the behavior, not the command. For example, [data source assertions](cases/implementation/data-source/assertions/) groups implementation, acceptance-testing, local-review and committed-review cases together.

Run `.\regression.ps1 -Impact` to find stored cases that reference changed runtime guidance. Add `-Output json` for structured results. The check compares local changes against `HEAD` or, in a clean checkout, the branch against its merge base with main. It lists exact matches, family wildcard matches and unmapped files. A missing reference is a reason to inspect the cases, not proof of missing coverage. This opt-in check does not score cases, write reports or run in CI.

| Domain | What to look for |
| --- | --- |
| [Implementation](cases/implementation/) | Resource lifecycle, data sources, schema, registration, identity and other provider surfaces |
| [Migration](cases/migration/) | Classification, local work, dependency cleanup, report evidence and verification footers |
| [Acceptance testing](cases/acceptance-testing/) | Test scenarios, setup, runners, serialization and assertions |
| [Documentation](cases/documentation/) | Reference pages, examples and upgrade guidance |
| [Review](cases/review/) | Scope, coverage, review stages, lint and presentation |
| [PR description](cases/pr-description/) | Evidence, title, related issues and template output |
| [Harness](cases/harness/) | Smoke tests for the harness itself |

Use `-Case` for a globally unique ID or `-Group` for a folder relative to `cases/`, including its descendants. Either selector or `-SuiteOnly` prints suite results **without writing reports or history**.

```powershell
.\regression.ps1 -Run -Case review-local-data-source-id
.\regression.ps1 -Run -Group implementation/data-source
.\regression.ps1 -Run -Group migration
.\regression.ps1 -Run -SuiteOnly -Task resource-implementation,acceptance-testing -Output json
.\regression.ps1 -Example -Case draft-pr-description-schema-output-contract -ShowFixture -ShowReview
```

`-Task` uses stable task IDs, not slash commands. The IDs are `resource-implementation`, `resource-migration`, `acceptance-testing`, `unit-testing`, `provider-changelog`, `docs-writer`, `function-docs-writer`, `draft-pr-description`, `code-review-docs`, `code-review-local-changes`, and `code-review-committed-changes`. `-CaseStatus` defaults to `adjudicated` for scoring. Both filters accept comma-separated lists. Task and status filters alone still produce a full report; add `-SuiteOnly` to avoid saving it.

Use `function-docs-writer` for function pages and standalone examples. A call on another website page stays under `docs-writer`. For edits across both families, use the first writer as the task and list both markers in first-use order after one preflight line. See the [mixed-page case](cases/documentation/functions/skill-docs-writer-mixed-pages.json).

For `code-review-docs` samples, pin each priority-sensitive Issue in `mustIncludeMarkers` with its complete `###` heading, including the priority icon and title. The validator checks these lines in the Issues section of the stored report, independently of `mustCatch` order and adjudicated scores. See the [function audit](cases/documentation/functions/review-docs-function-shape.json). These are sample checks, not required titles for live reviews.

For `/aztf-migrate`, start with `-Task resource-migration`. Refine the scaffold with the exact workflow and presentation rules exercised. List the expected footer lines in `mustIncludeMarkers` in execution order. For the exact pirate no-op, replace the default markers with the no-op message instead. The [partial report](cases/migration/presentation/migration-partial-report.review.md) and its [input](cases/migration/presentation/shared.fixture.md) are synthetic examples, not a live run.

## Read the results

| Result | Interpretation |
| --- | --- |
| `PASS` | The result meets the configured score, must-catch recall and false-positive requirements. |
| `FAIL` | Check the missed expectations and false positives in the result. A high overall score alone does not guarantee a pass. |
| `SKIP` | The case is not adjudicated or has no result. The suite reports the reason. |

The default [weights and thresholds](shared/config/score-weights.json) require at least 85 overall, 90% must-catch recall and no false positives. `-Score` shows the individual dimensions. See the [scoring model](../../docs/maintainers/AI_REGRESSION_HARNESS.md) for details.

Direct coverage counts cases by task. Routed coverage looks for evidence such as verification markers in case definitions. It does not establish that a model invoked a skill. Coverage describes the loaded corpus; task and status filters limit the scored cases.

```powershell
.\regression.ps1 -Score -CasePath .\cases\harness\smoke\harness-smoke-resource-implementation.json -ResultPath .\cases\harness\smoke\harness-smoke-resource-implementation.result.json
.\regression.ps1 -History -Limit 5
.\regression.ps1 -Provenance -Group implementation/data-source -Output json
```

`-Output json` suppresses progress messages. A full run returns the report paths and counts; a focused run returns the suite including `caseResults`. By default a scoring failure is report data, not a process error. Malformed input or a failed operation stops the command.

## Reproduce the CI check

```powershell
.\regression.ps1 -Run -EnforceExpectations
```

This requires the full, unfiltered suite. After writing reports, the command fails if no adjudicated cases were selected, an adjudicated case was skipped or a stored `pass: true` result now scores `FAIL`. A deliberate `pass: false` example can still score `FAIL` without failing CI. The check uses the recalculated pass decision, not exact equality with the stored numeric score.

Inspect the case IDs in the error and the suite report. Use `-Score` to inspect each failing pair. Changing the stored expectation requires maintainer review, not just a new score.

## Author and publish a case

1. Create a [test specification](test/README.md) and replace its placeholders with a sanitized scenario.

   ```powershell
   .\regression.ps1 -New -Id lookup-selection -Task resource-implementation
   ```

2. Build the case and fixture alongside related workflows. Review the resulting case definition and complete the draft result and optional review in `results/drafts/implementation/data-source/selection/`.

   ```powershell
   .\regression.ps1 -Build -SpecPath .\test\lookup-selection.hcl -Group implementation/data-source/selection
   ```

3. Only after adjudication, publish the reviewed drafts and check the example. Do not publish generated placeholders as evidence.

   ```powershell
   .\regression.ps1 -Publish -CaseId lookup-selection
   .\regression.ps1 -Run -Case lookup-selection
   ```

See the [case guide](cases/README.md) for fixture ownership and expected outcomes. Before publishing a review case, [verify the lint expectation][regression-provider-lint] against the scenario rather than trusting the generated default.

## Prepare a separate evaluation

```powershell
.\regression.ps1 -Prepare -Case draft-pr-description-schema-output-contract
```

The new `runs/<execution-id>/` contains the snapshotted case and weights, fixture when applicable, capture metadata, output placeholders and `run-manifest.json`. Run the manifest's commands **from the repository root**. Record the real invocation in `capture/execution-metadata.json`, save the response in `output/review.md`, and adjudicate `output/result.json` before validating and scoring with the captured weights.

For a demonstration only, hydrate a newly prepared run from a stored result and review. **Hydration overwrites the run's output files.** Preview cleanup before removing anything.

```powershell
.\regression.ps1 -Hydrate -Latest
.\regression.ps1 -Clean -Latest -WhatIf
```

## Command reference

Use one action per invocation. `Get-Help` lists parameter combinations and examples.

| Action | Options and behavior |
| --- | --- |
| `-Run` | `-Case`, `-Group` or `-SuiteOnly` for focused scoring. `-Task` and `-CaseStatus` filter results. Full runs accept `-LatestDirectory` and `-HistoryDirectory`. Use `-EnforceExpectations` for the unfiltered CI check. |
| `-Validate` | Check the whole corpus, `-Group`, or `-CasePath` with optional `-ResultPath`. `-CaseSchemaPath` and `-ResultSchemaPath` override the schemas. |
| `-Impact` | Match changed rules and skills to adjudicated cases with stored results. Requires Git and a local comparison baseline. |
| `-Example` | `-Case` or `-CasePath`; optional `-ResultPath`, `-ReviewPath`, `-ShowFixture` and `-ShowReview`. |
| `-New` | `-Id` and optional `-Title`, `-Task` and `-SpecDirectory`. The default task is `resource-implementation`. |
| `-Build` | `-SpecPath` or interactive input. `-Group` selects the behavior folder. `-IncludeSampleOutput` creates a review draft. |
| `-Publish` | `-CaseId`, `-SpecPath` or `-CasePath`. `-TargetStatus` is `adjudicated` by default or `ready`. Override input files with `-ResultPath` and `-ReviewPath`. |
| `-Draft` | Generate a result template with `-CasePath`, `-OutputPath` and optional `-RunId`. |
| `-Prepare` | `-Case` or `-CasePath` creates a run without invoking a skill. |
| `-Hydrate` | `-RunDirectory` or `-Latest`; requires both a stored review and result. |
| `-Score` | `-CasePath` and `-ResultPath`; `-WeightsPath` overrides the shared weights. |
| `-Snapshot` | Save a scored snapshot without refreshing the latest reports. Accepts `-Task`, `-CaseStatus`, `-HistoryDirectory` and `-OutputPath`. |
| `-History` | Compare the newest snapshots in `-HistoryDirectory`. `-Limit` defaults to 10; zero includes all. |
| `-Provenance` | Filter by `-Group`, `-Task` or `-CaseStatus`. Save with `-JsonOutputPath` or `-MarkdownOutputPath`. |
| `-Clean` | Choose exactly one of `-RunId`, `-Latest` or `-All`. Use `-WhatIf` to preview or `-Confirm` to prompt. |
| `-Help` | Show usage and examples. |

`-New`, `-Build` and `-Publish` refuse to replace existing targets without `-Force`. `-CasesDirectory` overrides the corpus root and `-ExamplesDirectory` overrides the default adjacent examples where supported. On `-Run`, either override selects read-only suite mode. `-FixturesDirectory` and `-ResultsDirectory` override draft locations. Use the same `-ResultsDirectory` for build and publish. `-RunsDirectory` selects the run root for prepare, hydrate and clean.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Unknown or duplicate case | Use the unique case ID, not its group or slash command. Check for a second copy elsewhere in the corpus. |
| No cases selected | Check the task ID and lifecycle status. Use `-Validate` to see discovered IDs. |
| Missing result | Check the adjacent `<id>.result.json`. Older flat drafts can be published with `-ResultsDirectory .\results`. |
| No history | A focused run does not create snapshots. Use `-Run` or `-Snapshot`. |
| Old command not found | Replace the standalone script with the matching action above. For an older captured run, pass its existing input and output paths to `-Validate` and `-Score`. |

## Layout

| Location | Contents |
| --- | --- |
| [cases](cases/README.md) | Cases, local fixtures, results and reviews by behavior |
| [test](test/README.md) | Contributor-authored HCL specifications |
| [shared](shared/) | Configuration, schemas, helpers and [cross-behavior fixtures](shared/fixtures/README.md) |
| [modules](modules/) | Internal implementation, not public entry points |
| `results/drafts/<domain>/<behavior>/` | Generated drafts mirroring the case folder |
| `results/history/<year>/<month>/` | Archived suite snapshots; older flat snapshots remain readable |
| `results/latest/` | Current reports consumed by CI |
| `runs/<execution-id>/` | Captured inputs, metadata and output for a separate evaluation |

<!-- Cross-Document Section Anchors -->

[regression-provider-lint]: ../../docs/maintainers/AI_REGRESSION_HARNESS.md#regression-provider-lint
