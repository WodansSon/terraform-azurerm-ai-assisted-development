# AI Regression Harness

This document defines the benchmark model for evaluating the toolkit's instructions and skills.

## Goal

Benchmark each entry-point skill and the routed skills it invokes against their contracts as workflow details move between layers.

<a name="model-baseline"></a>

## Model Baseline

The documented historical baseline is `GPT-5.4 high`. It describes the model used to tune the original skills and contracts, not the [current development recommendation][model-guidance].

Changing the recommendation does not revalidate existing cases on another model. Stored results labeled `sample` do not identify the model used. Record the actual model for live evaluations and retain that evidence when the recommendation changes.

The current validation model is strong for structural correctness, but still weak for behavioral regressions.

Today we can validate things like:

- Contract structure
- Markdown formatting
- Manifest coverage
- Release packaging

The harness makes it possible to compare instruction and skill behavior over time using the same evidence.

## Core Principle

The benchmark must score behavior, not prose.

The harness should not fail a run because the wording changed. It should fail a run because the run:
- Missed a must-catch issue
- Raised a false positive that should not be raised
- Used the wrong tool flow
- Loaded the wrong rule family
- Violated the expected output contract

## What Makes The Benchmark Objective

The benchmark becomes objective when all of the following are fixed:

- The repository snapshot under evaluation
- The changed files or patch fixture
- The task being invoked
- The expected rules that should apply
- The adjudicated must-catch and must-not-flag outcomes
- The scoring rubric

This also includes stable output-contract failures such as:

- leaked first-person planning text
- leaked tool or terminal narration
- text emitted before the required first review heading
- other output that violates the review-only output requirements

**_Human judgment is still required when authoring and approving a case_**, but once a case is adjudicated the day-to-day scoring should be automatic.

## Repository Layout

[regression.ps1](../../tools/regression/regression.ps1) is the sole PowerShell entry point. Use `-Run -EnforceExpectations` to check the same stored expectations as CI. See the [user guide](../../tools/regression/README.md) for focused checks and troubleshooting. The harness is not installer payload.

| Internal module | Responsibility |
| --- | --- |
| [Authoring](../../tools/regression/modules/Authoring.psm1) | Create and parse HCL specifications, build drafts and publish reviewed results |
| [Validation](../../tools/regression/modules/Validation.psm1) | Validate schemas, sanitized inputs, fixture references and case/result pairing |
| [Scoring](../../tools/regression/modules/Scoring.psm1) | Apply weights and pass criteria, select cases and calculate coverage |
| [Execution](../../tools/regression/modules/Execution.psm1) | Inspect examples, prepare isolated runs, hydrate examples and clean up runs |
| [Reporting](../../tools/regression/modules/Reporting.psm1) | Coordinate a full run, render reports, persist snapshots and compare history |

The modules use [shared helpers](../../tools/regression/shared/helpers/) for discovery, paths, HCL definitions, JSON loading and repository metadata. Cases are grouped by [behavior][find-a-regression], not by artifact type. Inputs shared across behaviors belong in [shared fixtures](../../tools/regression/shared/fixtures/README.md).

## Case Model

Each case should define:

- A stable case ID
- The task or slash command being invoked
- The intended scope and changed files
- The expected rule families that should activate
- A must-catch set
- A must-not-flag set
- The expected tool behavior
- The required output structure checks

Cases should be sanitized fixtures, not live PR links.

<a name="regression-provider-lint"></a>

### Provider lint expectations

Use `expectedTools.azproviderlint` in a case and `toolExecution.azproviderlint` in its result. These fields record driver invocation, not the [review report status][REVIEW-LINT-003].

- `run`: the driver starts. Check the report separately: valid analysis yields `Issues found` or `No issues` on the selected lines. An analysis failure yields `Not run` even though the driver started.
- `not-run`: the review stops before lint or a prerequisite prevents invocation.
- `not-applicable`: no eligible Go lines exist or the task does not use review lint, such as PR drafting.

Leave the result value empty only in an unfinished draft. Omit the key from both objects when a matrix deliberately spans different invocation expectations.

## Scoring Model

The initial score model is weighted toward correctness over formatting.

- Must-catch recall
- False-positive control
- Severity correctness
- Scope and tool correctness
- Output compliance
- Determinism

The exact weights live in [score-weights.json](../../tools/regression/shared/config/score-weights.json).

## Score Weights File

The scoring configuration controls two things:

- How much each scoring dimension contributes to the final overall score
- The minimum thresholds required for a run to count as passing

### Think of the file as two separate layers:

- `weights`
	- This section controls score composition.
	- It answers: `How much should each dimension matter in the weighted overall score?`
- `passGuidance`
	- This section controls pass or fail policy.
	- It answers: `After the score is calculated, what minimum conditions are required for the run to count as passing?`

Those two sections do different jobs and should be read in order:

- The harness calculates the per-dimension scores
- The harness applies the `weights` section to compute the weighted overall score
- The harness applies the `passGuidance` section to decide whether that scored run is allowed to pass

That means a run can have a high overall score and still fail if it violates a stricter policy floor in `passGuidance`. All numeric values in this file are designed to be easy to reason about as percentages.

### General guidance for the whole file:

- Each value under `weights` should normally be a number from `0` to `100`
- Each numeric value under `passGuidance` should normally be a number from `0` to `100`
- `allowFalsePositives` is a boolean, so its valid values are `true` or `false`

## The `weights` Section

The `weights` section controls how the overall score is calculated.

### General guidance for `weights`:

- The values under `weights` should normally add up to `100`
- Keeping the total at `100` lets reviewers read each weight as a percentage share of the final score
- Totals above `100` or below `100` are not invalid mathematically, but they make the scoring policy harder to reason about

### What higher and lower values mean in the `weights` section:

- A higher weight means that scoring dimension has more influence on the final overall score
- A lower weight means that scoring dimension has less influence on the final overall score
- A weight of `0` effectively removes that dimension from the weighted score

### Current scoring dimensions:

- `mustCatchRecall`
	- **Description:** Measures whether the run actually surfaced the adjudicated must-catch findings.
	- **Reason:** This is intentionally the largest weight because missing a real issue is worse than wording differences.
	- **Expected range:** `0` to `100`.
	- **Higher value:** Must-catch recall matters more in the overall score.
	- **Lower value:** The harness becomes more tolerant of missing important issues, which is usually a bad tradeoff.
- `falsePositiveControl`
	- **Description:** Measures whether the run avoided raising issues that the case explicitly says must not be flagged.
	- **Reason:** This stays heavily weighted because noisy reviews reduce trust in the harness quickly.
	- **Expected range:** `0` to `100`.
	- **Higher value:** False positives hurt the score more strongly.
	- **Lower value:** The harness becomes more permissive of noisy or overreaching output.
- `severityCorrectness`
	- **Description:** Measures whether the important findings were classified at the expected severity.
	- **Reason:** Finding the right issue is important, but classifying it correctly is also part of trustworthy review behavior.
	- **Expected range:** `0` to `100`.
	- **Higher value:** Severity mismatches matter more.
	- **Lower value:** The harness cares less about whether the right issue was classified at the right level.
- `scopeAndToolCorrectness`
	- **Description:** Measures whether the right rule families and tool behavior were applied for the case.
	- **Reason:** A run that uses the wrong tools or applies the wrong rules can look plausible while still being fundamentally unreliable.
	- **Expected range:** `0` to `100`.
	- **Higher value:** Using the right scope and tools matters more in the final score.
	- **Lower value:** The harness becomes more forgiving of incorrect tool or scope behavior.
- `outputCompliance`
	- **Description:** Measures whether required sections or markers are present in the output artifact.
	- **Reason:** Some workflows depend on stable output structure, even when prose wording is allowed to vary.
	- **Expected range:** `0` to `100`.
	- **Higher value:** Output-shape compliance matters more.
	- **Lower value:** The harness focuses less on formatting and required sections.
- `determinism`
	- **Description:** Measures whether repeated runs are materially equivalent.
	- **Reason:** A regression benchmark loses value quickly if the same case produces meaningfully different outcomes from run to run.
	- **Expected range:** `0` to `100`.
	- **Higher value:** Run-to-run stability matters more.
	- **Lower value:** The harness becomes more tolerant of variability.

## The `passGuidance` Section

The `passGuidance` section does not change how the score is calculated. It changes how the harness interprets the score after calculation, this is effectively the policy gate.

### What higher and lower values mean in `passGuidance`:

- A higher pass threshold makes the benchmark stricter
- A lower pass threshold makes the benchmark more permissive
- A stricter `passGuidance` block can cause a run to fail even when the weighted overall score still looks relatively strong

### Current pass-guidance knobs:

- `minimumOverallScore`
	- **Description:** The weighted overall score required for a run to pass.
	- **Reason:** This is the broad policy threshold for deciding whether the full score profile is acceptable.
	- **Expected range:** `0` to `100`.
	- **Higher value:** stricter overall pass criteria.
	- **Lower value:** easier overall pass criteria.
- `minimumMustCatchRecall`
	- **Description:** A floor for must-catch recall so a run cannot pass on formatting or low-severity behavior while still missing the important issue.
	- **Reason:** This protects the harness from approving runs that look polished but fail at the main job of catching important issues.
	- **Expected range:** `0` to `100`.
	- **Higher value:** stricter requirement that important issues must be found.
	- **Lower value:** more tolerance for missing must-catch findings.
- `allowFalsePositives`
	- **Description:** Whether a run with any false positives is allowed to pass.
	- **Reason:** This is a policy choice about whether noise is acceptable while the harness and corpus are still maturing.
	- **Valid values:** `true` or `false`.
	  - **`true`:** More permissive, useful during early experimentation if the corpus is still immature.
	  - **`false`:** Stricter, better when false positives are considered a serious trust problem.

## How `weights` And `passGuidance` Affect Each Other

The simplest way to think about the interaction is:

- `weights` decide the shape of the score
- `passGuidance` decides whether that score is good enough

### Examples:

- If `mustCatchRecall` has a very high weight, then missing important findings will drag the weighted overall score down sharply.
- Even if the weighted overall score stays high, a high `minimumMustCatchRecall` can still force the run to fail.
- If `allowFalsePositives` is `false`, then even a strong weighted score may still fail when the run invents issues that should not have been flagged.

### Why these knobs matter:

- A higher `minimumOverallScore` makes the harness stricter overall
- A higher `minimumMustCatchRecall` makes it harder for a run to pass while missing core issues
- `allowFalsePositives: false` keeps the benchmark conservative while the corpus is still small and trust-sensitive

In other words, `weights` shape the score distribution, while `passGuidance` sets the policy boundary for accepting or rejecting the run.

These values are policy choices, not immutable truths. They should be adjusted only when the team has enough case coverage to justify changing the strictness.

## Corpus Strategy

The corpus covers these review and guidance surfaces:

- Local code review
- Committed code review
- Docs review
- Website and function documentation authoring
- PR description drafting
- Implementation guidance
- Managed resource migration
- Unit and acceptance testing
- AzureRM changelog authoring

The following skills have dedicated regression tasks. Direct task coverage describes what the harness scores, not slash-menu visibility. Only `/aztf-migrate` in this list is a slash command:

- `docs-writer`
- `function-docs-writer`
- `resource-implementation`
- `aztf-migrate`
- `acceptance-testing`
- `unit-testing`
- `provider-changelog`

This benchmark covers both workflow layers: contracts own the rules, and entry-point and routed skills apply them.

Documentation tasks track the first writer used, not the contracts loaded. A mixed example can require both contracts but only one writer. When editing both kinds of page, expect each writer once in first-use order. A plan that only describes a handoff does not earn a writer marker.

The `resource-migration` task maps to `/aztf-migrate`. Its `MIG-WF-*` references cover the executor and `MIG-PRESENT-*` references cover the renderer. Classification alone does not exercise presentation. The entry point appends a single verification footer for the executor and specialists actually used, not the renderer. Stored examples do not establish that a live migration ran.

The benchmark covers contributor workflows, not the repo-only maintainer skills that operate the toolkit.

Runnable case artifacts should now be interpreted with a strict separation:

- the runnable benchmark surface is synthetic and sanitized
- maintainer provenance is embedded in the case metadata as origin, rationale, and normalized generic condition
- any inventory or summary derived from provenance should be generated from case metadata rather than maintained as a second hand-authored source of truth
- generated provenance reports should be written to ignored harness output directories rather than committed alongside the canonical case corpus

The first adjudicated cases derived from historical incidents should be treated as the reference pattern for future case authoring:

- Sanitize the historical source
- Remove PR identity from the runnable artifact
- Preserve the real failure mode and expected review behavior in normalized synthetic form
- Record origin and rationale in embedded provenance metadata
- Attach a scored example result when practical

## Case Lifecycle

Recommended states:

- `planned`: Case idea exists, but fixture or gold-set data is incomplete
- `ready`: Fixture exists and expected outcomes are drafted
- `adjudicated`: Expectations are reviewed and can be used for scoring
- `retired`: No longer representative, but retained for history

## Runner Expectations

For a live evaluation, the evaluator must:

- Prepare a clean fixture workspace
- Invoke the exact skill under test
- Capture the output and tool behavior
- Score the run against the adjudicated case expectations
- Emit a machine-readable result object that matches `review-result.schema.json`

The harness does not invoke skills. Instead, it can:

- Scaffold a result document from a case definition
- Validate case and result artifacts against the benchmark schemas before scoring
- Score a completed result document against a case and the weighted rubric
- Score the adjudicated example corpus as a suite and report both direct skill-task coverage and routed or companion skill coverage gaps
- Present the case fixture, sample review output, and score summary together for easier inspection
- Create a repeatable single-case run directory with snapshotted inputs, repository metadata, and placeholder artifacts so a real run can be captured consistently
- Hydrate a scaffolded run from adjudicated example artifacts so the full run layout can be inspected end to end
- Clean generated run directories as routine housekeeping

That means the repository now supports repeatable scoring once a human or later automation has produced a result file.

## Non-Goals

This foundation does not attempt to:

- Force exact output snapshots
- Replace human review of new benchmark cases
- Act as a release blocker until the corpus is broad enough to be trusted

## Guidance impact

`-Impact` is a separate read-only check. It compares manifest-listed guidance under `.github/` with `HEAD` when the worktree has changes, including untracked files. Otherwise it uses the merge base with the first available `origin/main`, `upstream/main` or `main`.

Changed contract sections match `expectedRules` by exact rule ID or family wildcard. Changed skills match the public task name or a required skill marker. Only adjudicated cases with results count, once per case across all matches. Unreferenced targets and files without a mapping are reported separately. These references identify candidate cases, not proof of live behavior.

## Execution and reporting

`-Run` loads and validates the corpus once. The scorer reads the weights once and scores each selected adjudicated result in the current PowerShell process. Text, JSON and the archived snapshot use the same suite object. Provenance comes from the validated case definitions. No reporting step reruns the scorer.

The suite retains the six recalculated dimension scores in `caseResults[].scores` (`null` for skipped cases). Older snapshots without this field still support historical comparisons.

`-Run -Case`, `-Run -Group` and `-Run -SuiteOnly` return suite results without updating reports. Task and status filters limit scoring, not the inventory used for coverage. Direct coverage uses task IDs. Routed coverage uses markers in case definitions and is not evidence of live skill invocation.

The [CI workflow](../../.github/workflows/regression-harness-validation.yml) runs on pull requests targeting `main` and pushes to `main` that change Copilot guidance, instructions, contracts, skills, the harness, its technical guide, the toolkit validator or the workflow itself. Maintainers can also dispatch it manually. These triggers do not run a model against the changed guidance.

The [toolkit validator](../../tools/validate-ai-toolkit.ps1) passes `-EnforceExpectations` to the full run when invoked with `-EnforceRegressionExpectations`. Invalid artifacts fail validation. After reports are written, the check rejects an empty adjudicated suite, skipped adjudicated cases and recalculated failures for approved passing examples. It does not enforce exact scores or block intentional negative examples. CI publishes the summary and reports when available, including after an expectation failure. Ordinary local runs remain report-only for scores.

Snapshots live under `results/history/<year>/<month>/`. `-History` reads monthly and legacy flat snapshots, orders valid snapshots by creation time and compares cases scored in both of the two most recent snapshots in the window. `selection.added` and `selection.removed` list IDs present on only one side, while `selection.compared` counts IDs scored on both sides. Compare the returned snapshot filters before interpreting changes in selection. With no baseline, `selection` and `deltas` are `null`. Invalid snapshots are reported separately.

## Capturing an evaluation

`-Prepare` creates a timestamped run directory containing the case, weights, optional fixture, repository metadata, capture template and output placeholders. Follow the commands in the generated manifest from the repository root. Record the actual invocation and captured response before adjudicating and scoring the result against the snapshotted inputs.

`-Hydrate` copies a stored example into an existing run for demonstration. It replaces output files and must not be used to claim a live evaluation. `-Clean` targets generated run directories, not case definitions or archived history.

<!-- Contract Rule References -->

[REVIEW-LINT-003]: ../../.github/instructions/review-linter-compliance-contract.instructions.md#review-lint-003

<!-- Cross-Document Section Anchors -->

[find-a-regression]: ../../tools/regression/README.md#find-a-regression
[model-guidance]: ../../README.md#model-guidance
