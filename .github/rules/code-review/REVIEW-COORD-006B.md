Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-COORD-006B-EOF` as the final marker.

<a name="review-coord-006b"></a>

### REVIEW-COORD-006B: Router owns post-review handoff-linkage validation before routed roles
- Rule: After the primary review pass has drafted its frozen current-run findings set and before any routed role begins, the workflow must invoke a router-owned post-review linkage-validation sub-phase.
- Rule: That router-owned linkage-validation sub-phase is the canonical mechanism that confirms reviewer-to-handoff synchronization, including `emittedRecordIds` and `issueClassToRecordIds`, before routed roles can proceed.
- Rule: Entry-point skills may orchestrate when that linkage-validation sub-phase runs, but they must not replace it with a bookkeeping assertion by the entry-point skill alone.
- Rule: If the router-owned linkage-validation sub-phase cannot confirm that every evidence-backed concern discovered in the primary review pass is represented by at least one emitted handoff record ID, the workflow must hard-stop rather than continue to architect, skeptic, advocate, or moderator.
- Rule: For variant-constrained ownership reviews whose current-run evidence supports separate ownership-boundary, lifecycle-symmetry, update-shape-and-residual-state, and optional-state-drift concerns, linkage validation must confirm those concerns remain separate records at the justified classifications rather than a collapsed prose summary.
- Rule: For variant-constrained managed-surface reviews whose current-run evidence makes ownership-boundary, lifecycle-symmetry, update-shape-and-residual-state, optional-state-drift, minimum acceptance-matrix coverage, or docs-example correctness applicable, linkage validation must confirm each applicable issue class ended as a separate emitted record or an evidence-backed completed/non-applicable state rather than disappearing into a partial subset of findings.
- Rule: Validate `patch-residual-state` independently of ownership, lifecycle, optional-state-drift and acceptance-matrix checks. Require links for each distinct policy violation, defect or supported risk; a compliant request completes the check without a finding.
- Rule: Validate `raw-config-safety` independently of lint and other classes. For each distinct finding, require its `issueClasses` lineage and matching row and matrix links under [REVIEW-HANDOFF-006A]. Reuse an existing record for the same lint finding, not a second Issue. One linked read cannot account for a different unsafe read.
- Rule: Validate `default-mapping` independently of raw reads, update clearing, and optional-state drift. Require row and matrix links for each distinct finding under [REVIEW-HANDOFF-006A]. When a single defect spans classes, retain all applicable links on one record.
- Rule: For [REVIEW-SCOPE-004B], verify `companion-completeness` against the changed paths, including Go-only transitions. Require links for each distinct reference or guide defect, even when another companion or changelog check passed.
- Rule: For [REVIEW-SCOPE-005J], verify separate evidence and finding links for each affected registration, client and query path. A local factory or a passing companion check cannot establish provider exposure or correct results.
- Rule: Require one matrix-level `changelogReport` under [REVIEW-SCOPE-007] after primary inspection, even with no findings. Validate it against the loaded presentation schema's report definition. Check the evidence and links for each distinct `changelog-entry` finding, not just the first block. An unperformed check is not an unverified result.
- Rule: Verify `optional-state-drift` independently of metadata, docs and acceptance coverage. Require row and matrix evidence for a completed check without a finding, justified inapplicability or a linked finding under [REVIEW-CLASS-001C]. Link a shared cause once across applicable checks.

<!-- Contract Rule References -->

[REVIEW-CLASS-001C]: ./REVIEW-CLASS-001C.md#review-class-001c
[REVIEW-HANDOFF-006A]: ./REVIEW-HANDOFF-006A.md#review-handoff-006a
[REVIEW-SCOPE-004B]: ./REVIEW-SCOPE-004B.md#review-scope-004b
[REVIEW-SCOPE-005J]: ./REVIEW-SCOPE-005J.md#review-scope-005j
[REVIEW-SCOPE-007]: ./REVIEW-SCOPE-007.md#review-scope-007

<!-- REVIEW-COORD-006B-EOF -->
