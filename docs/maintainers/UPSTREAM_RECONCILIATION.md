# Reconciling upstream changes

Read this guide to EOF and verify `UPSTREAM_RECONCILIATION-EOF` as the final marker. Stop if the read or marker cannot be verified.

This procedure is for toolkit maintainers only. Use it to resolve upstream drift or audit a toolkit decision against AzureRM. It does not define provider requirements. Keep it outside every installer manifest section, including retired files.

**A changed source tells us where to look, not what to change.** The AzureRM document baselines below identify upstream changes. They do not select the [maintainer-designated toolkit baseline][toolkit-baseline] that defines intended behavior for supported inputs. Distinguish an approved change in scope from a regression.

## Inspect changes without editing

Use the [maintenance skill](../../.github/skills/aztf-maintainer-toolkit/SKILL.md) to distinguish detection from assessment. A request to show or explain changes ends with the report or explanation. It does not authorize reconciliation, edits or a baseline refresh.

| Evidence | Scope | Where to find affected files and rules |
| --- | --- | --- |
| [Drift report][checklist-validation] | Tracked sources, including the PR template and changelog configuration, plus contributor topic discovery | `sources[].dynamicReferencedFiles` and `sources[].dynamicReferencedRules` |
| `/aztf-maintainer-toolkit -show-upstream-changes` | Pinned history and net changes for the contributor index and topics | `changes[].files` and `changes[].rules` |

For a historical comparison, use each document's recorded AzureRM revision, exclusive, through the pinned upstream revision, inclusive. Use the [catalog baseline](../../tools/config/upstream-contributor.json) unless the source declares its own `baseline`. For a tracked document, verify the local Git object's bytes against `baselineSha256` at that exact starting revision. Distinguish a genuinely new topic from a failed baseline lookup. Never substitute a guessed date or another document's baseline.

Read the two parts of the pinned comparison separately:

- **History** follows upstream contributor commits, including intermediate changes that were reverted. The catalog has its own window for additions, removals and renames. A `catalogOnly` event is already covered by the document's later baseline. Use rename evidence and the old and new paths to investigate moves with edits.
- **Net changes** compare the recorded content with the pinned snapshot. Only a unique exact content match pairs a removal and addition here. Do not count a change twice because it appears in both history and the final diff.

The check time, upstream commit date, baseline recording time and actual review time are different. Legacy snapshots were reconstructed by matching every stored hash against the upstream mainline available when the toolkit recorded the baseline. Their `reviewedAt` is unknown. Never infer approval from those dates. Discovery does not advance any baseline.

Reuse the reported commit and verify the same baseline hashes for follow-ups. Leave unavailable comparisons open. Proceed below only when assessing a decision.

## Discover the affected decisions

Start with the reported difference or the behavior under investigation. Record the AzureRM revisions used as evidence separately from the toolkit release or commit used to establish intent. Derive the scope from the actual differences, not the files or test cases from a previous audit.

- Compare the source text and topic catalog across revisions. Follow moved, renamed, merged or removed material to determine which requirements, recommendations and examples actually changed.
- Treat reported links as leads. Trace each owning rule to its examples, consumers and affected workflows, including unchanged callers. For new or unmapped material, search by the behavior it describes. A missing link does not establish a missing rule.
- Separate independent decisions, even within one source. For each one, identify the supported inputs, the expected authoring and review outcomes, and the evidence needed to check them. Do not encode inferred mappings in the detector or [baseline file](../../tools/config/upstream-contributor.json).

## Establish the evidence

1. **Toolkit baseline.** Confirm the designated toolkit release or commit before comparing behavior. Read its rules and examples together. For the chosen inputs, state what they prescribed for authors and what reviewers should flag or accept. Do not present instructions as observed runs.
2. **Current toolkit.** Trace the same inputs through automatic selection, required reads, the owning contract, companion examples and applicable skills. Check both local and committed review. Compare the result with the [agreed architecture](AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md). Identify lost exceptions, competing instructions or new discretion. Separate pre-existing problems, approved changes and unimplemented decisions from regressions.
3. **Upstream requirement.** Compare the relevant source revisions in context. Identify what HashiCorp requires, recommends or merely illustrates. Check applicable provider configuration and the [authority standard][upstream-authority]. A hash alone cannot reconstruct earlier wording.
4. **Provider precedent.** Pin the AzureRM revision and cite implementations with the same constraints. Follow registration, callers and helpers as needed. A merged implementation is evidence, not proof of correctness. If no precedent applies, say so. A broader SDK or a different resource does not expand the developer's intended scope.
5. **Technical behavior.** Check the actual SDK, generator, linter or test runner where it determines the outcome. If inspection cannot settle the question, run a focused, isolated experiment against the relevant revision when safe. State what it proves and what remains unknown. A simulated response does not establish Azure service behavior.

## Decide before editing

| Decision | When it applies | Action |
| --- | --- | --- |
| Preserve | The toolkit baseline's decision remains correct and the current toolkit still makes it. | Leave the behavior intact, including compatible local safeguards. Repair stale evidence or links if necessary. |
| Modernize | The decision still holds but the supported implementation, terminology or tooling has changed. | Update the mechanism and examples without changing the outcome. |
| Restore | The current toolkit lost or weakened a still-valid decision for supported inputs. | Restore the specific condition, required action and exception for authors and reviewers. |
| Correct | The original decision was wrong or an applicable upstream requirement or verified behavior now contradicts it. | Explain the conflict and propose the smallest justified change in behavior. |

For an explicitly retired path, compare the current outcome with the approved stop or diagnostic, not the former success case. Historical code can still establish behavior that a migration must preserve. Its presence does not restore an ordinary authoring path.

Complete any outstanding checks. If the evidence still cannot distinguish the outcomes, identify the missing fact and leave that decision open. Do not invent a service constraint, a workaround or a blocking finding.

Present one material decision at a time: **toolkit baseline outcome, current outcome, evidence, recommended action, narrow exceptions and expected review result**. State whether the requirement comes from upstream or the toolkit. Obtain approval for implementation separately from agreement on the design. Approval for one decision does not cover the rest of a source.

## Implement and verify

- When a decision changes, update the owning rule and its evidence first. Preserve the stable ID and anchor. State the condition, required action and narrow exceptions so the AI identifies the applicable case rather than choosing the policy.
- Show or link to a worked companion example for each supported path. Follow the [contract and consumer checks][checklist-contracts] for affected skills, review routing, handoffs, tests and documentation. Remove contradictory instructions rather than adding a second rule.
- Apply the [validation checks][checklist-validation] to the affected decision. Compare authoring and both review modes before and after the change using equivalent inputs. For routing changes, check the selected guidance as well as the result, including shared callers. Distinguish live results from stored expectations, isolated experiments and mechanical checks.

## Close the source

Report the source revision, decisions, affected rules, validation results and unresolved questions. A wording-only change can be reconciled without a runtime edit. A failed fetch or incomplete comparison is not evidence of alignment.

Do not refresh a baseline just to clear a warning. Approval to edit guidance is not approval to refresh a baseline. Update only an approved source after all its affected decisions have been resolved and verified. Confirm the current content still matches the reviewed revision, then rerun the drift check and report remaining differences. Leave unrelated and unresolved baselines untouched.

For a partial refresh, set the source's `baseline` to the full AzureRM `revision`, `reviewedAt` and `recordedAt` in UTC, and update its content hash together. Advance `catalog.baseline` only after reviewing catalog changes and every source inheriting it, or preserve the old baseline explicitly on each outstanding source. Remove redundant overrides when they match the catalog.

<!-- Cross-Document Section Anchors -->

[checklist-contracts]: AI_TOOLKIT_ALIGNMENT_CHECKLIST.md#checklist-contracts
[checklist-validation]: AI_TOOLKIT_ALIGNMENT_CHECKLIST.md#checklist-validation
[toolkit-baseline]: ../../AGENTS.md#toolkit-baseline
[upstream-authority]: AI_CUSTOMIZATION_ARCHITECTURE_STANDARD.md#upstream-authority

<!-- UPSTREAM_RECONCILIATION-EOF -->
