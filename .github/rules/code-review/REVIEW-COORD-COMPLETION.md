Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-COORD-COMPLETION-EOF` as the final marker.

<a name="review-coord-006"></a>

### REVIEW-COORD-006: Findings cannot freeze before coverage completion
- Rule: Findings, routed review-role passes, and final output must not freeze until the deterministic coverage matrix is complete.
- Rule: A coverage-matrix row is complete only when every required window is present in `completedWindows` or `notApplicableWindows`, and every required issue class is present in `completedIssueClasses` or `notApplicableIssueClasses`.
- Rule: A coverage matrix is complete only when every required row is complete, every top-level required issue class is present in `completedIssueClasses` or `notApplicableIssueClasses`, and all not-applicable states are justified by current-run evidence.
- Rule: A required issue class must not be marked `completed` until every evidence-backed finding is serialized into the shared [REVIEW-HANDOFF-*][review-handoff-rules] record set, including both non-blocking classifications.
- Rule: A required issue class that found an evidence-backed concern must link that concern to at least one handoff record ID through `issueClassToRecordIds` before the issue class can be marked `completed`.
- Rule: Every handoff record ID referenced by a row-level `issueClassToRecordIds` entry must also appear in that row's `emittedRecordIds` and in the matrix-level `emittedRecordIds`.
- Rule: Before any routed role begins, the workflow must assert that every evidence-backed concern discovered in the primary review pass is represented by at least one emitted handoff record ID; if that assertion fails, the review must hard-stop.
- Rule: The primary review pass must keep `emittedRecordIds` and `issueClassToRecordIds` current as concerns are discovered so the later linkage-validation phase is validating already-emitted workflow state rather than reconstructing reviewer memory after the fact.
- Rule: Standards-dependent issue-class checks may be marked complete only after the relevant workspace standards and scoped guidance needed to evaluate them have been loaded in the current run.
- Rule: When a mandatory overlap surface or issue-class check has not been completed, the workflow must continue auditing rather than drafting or freezing findings.

<a name="review-coord-006a"></a>

### REVIEW-COORD-006A: Router validation sub-phase is the canonical completion gate
- Rule: The router's validation sub-phase is the canonical mechanism that confirms coverage-matrix completion before findings or routed roles can proceed.
- Rule: Entry-point skills may orchestrate when that validation sub-phase runs, but they must not substitute looser prose-only completion checks for the router-owned validation step.
- Rule: If the router validation sub-phase cannot confirm the required row, window, issue-class, overlap-row, and evidence-backed completion invariants from current-run evidence, the workflow must hard-stop rather than continue to findings or routed roles.

<a name="review-coord-007"></a>

### REVIEW-COORD-007: Routed roles start only after coverage completion
- Rule: The routed review roles [`review-architect`](../../skills/review-architect/SKILL.md), [`review-skeptic`](../../skills/review-skeptic/SKILL.md), [`review-advocate`](../../skills/review-advocate/SKILL.md), and [`review-moderator`](../../skills/review-moderator/SKILL.md) must not start until the deterministic coverage matrix is complete.
- Rule: Partial primary-pass findings or partially populated intermediate records must not be handed to routed roles before matrix completion.
- Rule: If the coverage matrix cannot be completed from current-run evidence, the entry-point skill must hard-stop instead of starting routed roles on a partial audit.

<!-- Cross-Document Section Anchors -->

[review-handoff-rules]: ../../contracts/code-review.md#review-handoff-rules

<!-- REVIEW-COORD-COMPLETION-EOF -->
