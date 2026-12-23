# Reconciling upstream changes

Read this guide to EOF and verify `UPSTREAM_RECONCILIATION-EOF` as the final marker. Stop if the read or marker cannot be verified.

This procedure is for toolkit maintainers only. Use it to resolve upstream drift or audit a toolkit decision against AzureRM. It does not define provider requirements or ship to provider checkouts.

**A changed source tells us where to look, not what to change.** Under the [maintainer guardrails](../AGENTS.md), preserve the original decision for the same inputs unless evidence justifies a different outcome.

## Inspect changes without editing

Run `/aztf-maintainer-toolkit -show-upstream-changes` for a read-only comparison of the contributor index and topics. The [maintenance skill](../.github/skills/aztf-maintainer-toolkit/SKILL.md) reports the upstream commit, changed sections, before-and-after differences and potentially affected local guidance. The broader drift check still covers separately tracked sources such as the pull request template.

Compare each document from its recorded AzureRM revision, exclusive, through the pinned upstream revision, inclusive. Use the [catalog baseline](../tools/config/upstream-contributor.json) unless the source declares its own `baseline`. The local clone must contain the file at that exact starting revision and its bytes must match `baselineSha256`. Do not replace a missing comparison with a guessed date or the latest baseline from another document.

The report opens with two tables:

- **Upstream Comparison Windows:** Counts each net document once, including a paired rename. Incomplete comparisons are neither changed nor unchanged.
- **Upstream Activity:** Counts distinct commits and individual file events, so several edits can affect one document.

Read the details separately:

- **History** follows upstream contributor commits, including intermediate changes that were reverted. The catalog has its own window for additions, removals and renames. A `catalogOnly` event is already covered by the document's later baseline. Use rename evidence and the old and new paths to investigate moves with edits.
- **Net changes** compare the recorded content with the pinned snapshot. Only a unique exact content match pairs a removal and addition here. Do not count a change twice because it appears in both history and the final diff.

The check time, upstream commit date, baseline recording time and actual review time are different. Legacy snapshots were reconstructed by matching every stored hash against the upstream mainline available when the toolkit recorded the baseline. Their `reviewedAt` is unknown. Never infer approval from those dates. Discovery does not advance any baseline.

Select a path and section to ask what changed or request the exact diff. Reuse the reported commit and verify the same baseline hashes for follow-ups. Leave unavailable comparisons open. Proceed below only when assessing a decision, not just displaying or explaining changes.

## Discover the affected decisions

Start with the [drift report][checklist-validation] or the behavior under investigation. Identify the upstream revisions being compared and the toolkit revision whose behavior should be preserved. Derive the scope from the actual differences, not the files, decisions or test cases from a previous audit.

- Compare the source text and topic catalog across revisions. Follow moved, renamed, merged or removed material to determine which requirements, recommendations and examples actually changed.
- Start with `dynamicReferencedFiles` and `dynamicReferencedRules` from the report. Follow the owning rules to their declared consumers, companion examples and affected workflows, including unchanged callers. For new or unmapped material, search by the behavior it describes. A missing link does not establish a missing rule.
- Separate independent decisions, even within one source. For each one, identify the supported inputs, the expected authoring and review outcomes, and the evidence needed to check them. Do not encode inferred mappings in the detector or [baseline file](../tools/config/upstream-contributor.json).

## Establish the evidence

1. **Original toolkit.** Identify the release or commit being preserved. Read its rules and examples together. For the chosen inputs, state what it generated, what review would flag and what it accepted. Distinguish instructions from observed runs.
2. **Current toolkit.** Trace the same inputs through the owning contract, companion examples, authoring skill and applicable review paths. Identify any changed decision, lost exception or new discretion. Separate a regression from a problem already present in the original.
3. **Upstream requirement.** Compare the relevant source revisions in context. Identify what HashiCorp requires, recommends or merely illustrates. Check applicable provider configuration and the [authority standard][upstream-authority]. A hash alone cannot reconstruct earlier wording.
4. **Provider precedent.** Pin the AzureRM revision and cite implementations with the same constraints. Follow registration, callers and helpers as needed. A merged implementation is evidence, not proof of correctness. If no precedent applies, say so. A broader SDK or a different resource does not expand the developer's intended scope.
5. **Technical behavior.** Check the actual SDK, generator, linter or test runner where it determines the outcome. If inspection cannot settle the question, run a focused, isolated experiment against the relevant revision when safe. State what it proves and what remains unknown. A simulated response does not establish Azure service behavior.

## Decide before editing

| Decision | When it applies | Action |
| --- | --- | --- |
| Preserve | The original decision remains correct and the current toolkit still makes it. | Leave the behavior intact, including compatible local safeguards. Repair stale evidence or links if necessary. |
| Modernize | The decision still holds but the supported implementation, terminology or tooling has changed. | Update the mechanism and examples without changing the outcome. |
| Restore | The current toolkit lost or weakened a still-valid decision. | Restore the specific condition, required action and exception for authors and reviewers. |
| Correct | The original decision was wrong or an applicable upstream requirement or verified behavior now contradicts it. | Explain the conflict and propose the smallest justified change in behavior. |

If the evidence cannot distinguish the outcomes, identify the missing fact and leave the decision open. Do not invent a service constraint, a workaround or a blocking finding.

Present one material decision at a time: **original outcome, current outcome, evidence, recommended action, narrow exceptions and expected review result**. State whether the requirement comes from upstream or the toolkit. Obtain maintainer approval before implementing a material behavior change. Approval for one decision does not cover the rest of a source.

## Implement and verify

- Update the owning rule and its evidence first. Keep the condition and required action explicit. The AI identifies which condition applies; it does not choose between approaches the toolkit has already settled.
- Show each distinct prescribed implementation path with a concrete companion example. Align the affected skills, review routing, tests, documentation and validation through the [alignment checklist](AI_TOOLKIT_ALIGNMENT_CHECKLIST.md). Remove contradictory instructions rather than adding a second rule.
- Derive a compliant case, a violation and a plausible false positive from the condition and its exceptions. Compare what authoring produces and what local and committed reviews report for the same inputs before and after the change. Distinguish observed workflow results from expected results, stored regression samples and mechanical checks.

## Close the source

Report the source revision, decisions, affected rules, validation results and unresolved questions. A wording-only change can be reconciled without a runtime edit. A failed fetch or incomplete comparison is not evidence of alignment.

Do not refresh a baseline just to clear a warning. Only update an approved source after all its affected decisions have been resolved and verified. Confirm the current content still matches the reviewed revision, then rerun the drift check and report remaining differences. Leave unrelated and unresolved baselines untouched.

For a partial refresh, set the source's `baseline` to the full AzureRM `revision`, `reviewedAt` and `recordedAt` in UTC, and update its content hash together. Advance `catalog.baseline` only after reviewing catalog changes and every source inheriting it, or preserve the old baseline explicitly on each outstanding source. Remove redundant overrides when they match the catalog.

[checklist-validation]: AI_TOOLKIT_ALIGNMENT_CHECKLIST.md#checklist-validation
[upstream-authority]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#upstream-authority

<!-- UPSTREAM_RECONCILIATION-EOF -->
