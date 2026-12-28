# Case Authoring Guide

Group cases by the behavior they exercise, not by the workflow that runs them. Start with the [domain index][find-a-regression]. For example, put all workflows that exercise lookup timeouts in [implementation/data-source/timeout](implementation/data-source/timeout/).

From `tools/regression/`, use `.\regression.ps1 -Run -Group implementation/data-source/timeout` to score that folder or `.\regression.ps1 -Run -Case review-local-data-source-timeout` to check one stored result. Neither command changes reports or history.

| File | Purpose |
| --- | --- |
| `<id>.json` | Case definition. The filename matches the globally unique case ID. |
| `<id>.result.json` | Adjudicated result for scoring, not a live execution. |
| `<id>.review.md` | Optional rendered example. |
| `<id>.fixture.md` | Optional scenario input for one case. |
| `shared.fixture.md` | One input referenced by multiple cases in this folder. |

For an input used across behavior folders, follow the [shared fixture guide](../shared/fixtures/README.md).

Use the same ID when moving a case. Move its artifacts together and update each `fixture.path` that points to a moved input. Changed fixture selection follows these references, not the fixture filename.

## Required Traits

Each case should define:

- The task under test
- The expected rule families
- The must-catch findings or behaviors
- The must-not-flag findings or behaviors
- The expected tool behavior
- The required output structure

## Sanitization Rule

Final case artifacts should not depend on live PR links or contributor identity.

Use neutral case IDs and scenario summaries instead.

Modeled changed-file paths may still use real repository locations when that is necessary to preserve realistic routing or rule activation. Keep fixtures inside the harness rather than creating benchmark-only files in the live repo surface.

## Status Progression

- `planned`
- `ready`
- `adjudicated`
- `retired`

## Corpus Growth Rule

Whenever an observed prompt or skill run misses an important issue, raises a recurring false positive, or shows a workflow regression, convert that incident into a new case here and capture the origin in the case provenance metadata.

## Adjudication Rule

When promoting a case to `adjudicated`:

- Attach or reference a sanitized fixture
- Ensure the final artifact does not contain a live PR link or contributor identity
- Attach a reviewed result with the expected pass decision
- Add a sample human-readable output artifact when the case is prompt-review-oriented and output structure matters to the benchmark

Every adjudicated case needs a stored result for CI. Set `pass` to `true` for an approved passing example. Reserve `false` for an intentionally failing example and explain it in the result notes. A generated draft starts with `false`; review that value before publishing. A case that tests whether a skill correctly rejects bad input is still a **passing** example when the skill behaves as expected.

## Example Pairing Rule

For adjudicated review-style cases, prefer keeping three artifacts together:

- The case definition
- The sample review Markdown output
- The sample scored result JSON

<!-- Cross-Document Section Anchors -->

[find-a-regression]: ../README.md#find-a-regression
