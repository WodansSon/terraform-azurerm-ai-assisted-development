Part of the [owning contract](../../contracts/code-review.md). Read this rule file to EOF and verify `REVIEW-CLASS-GENERAL-EOF` as the final marker.

<a name="review-class-001"></a>

### REVIEW-CLASS-001: Issues are for actual problems only
- Rule: An Issue must be a real defect, regression, policy violation, missing requirement, or correctness risk with evidence.
- Rule: Do not place stylistic preferences or speculative concerns in Issues.

<a name="review-class-001a"></a>

### REVIEW-CLASS-001A: Blocking classification requires concrete current-run harm
- Rule: Keep a concern in `ISSUES` only when current-run evidence proves a present defect, destructive behavior, policy violation, concrete state corruption risk, or another clearly blocking correctness failure.
- Rule: Unless another rule makes the finding blocking by definition, apply [REVIEW-CLASS-002] and [REVIEW-CLASS-002C] to non-blocking findings.

<a name="review-class-002"></a>

### REVIEW-CLASS-002: Observations are non-blocking
- Rule: An Observation is an evidence-backed suggestion, design preference or follow-up the contributor can consider without investigating a specific risk. Use `classification=observation` and `severity=observation`.
- Rule: If the current implementation is acceptable under the available evidence, keep it out of Issues even if another design might be preferable.

<a name="review-class-002a"></a>

### REVIEW-CLASS-002A: Evidence-backed non-blocking concerns must remain visible
- Rule: Preserve every evidence-backed non-blocking finding from mandatory checks and routed passes in `OBSERVATIONS` or `CONCERNS` according to its final classification.
- Rule: Do not omit such a concern solely because another issue already blocks merge, because the concern does not change the overall verdict, or because a shorter review would be more convenient.

<a name="review-class-002c"></a>

### REVIEW-CLASS-002C: Concerns require a specific investigation
- Rule: In local and committed reviews, use `classification=concern` and `severity=concern` for a non-blocking risk only when current evidence identifies a concrete condition in scope, a credible way it could fail and a specific potential consequence. State what is unproven. A proven Issue takes precedence.
- Rule: Record `presentation.recommendedInvestigation` with the specific check and evidence that would resolve the uncertainty. Ask the contributor to investigate and either address the risk or explain why the behavior is appropriate. Do not prescribe a fix, claim the failure occurred or require a response for merge readiness.
- Rule: Independently implemented transformations of the same input for the same purpose can diverge if only one implementation changes. Cite both paths and identify the affected outcome; investigate whether their semantics must match. Similar names, different file placement or intentionally different requirements alone do not establish a risk.
- Rule: Do not promote preferences, speculation, hypothetical requirements or missing information alone to Concerns. Keep a supported suggestion as an Observation; omit unsupported findings. A coverage category (`issueClasses`) or review type (`thought-or-concern`) does not determine classification.
- **Provenance**: Local safeguard
- **Evidence**:
  - An unverified cleanup path ([REVIEW-TEST-005]) or changed request shape ([REVIEW-CLASS-002B]) can warrant investigation without establishing a defect. This distinction is toolkit policy, not an upstream merge requirement.

<a name="review-class-004"></a>

### REVIEW-CLASS-004: One finding, one classification
- Rule: Each distinct finding appears in exactly one of Observations, Concerns or Issues. Strengths are separate positive feedback.
- Rule: If severity is uncertain, choose the lower justified classification and explain why.

<!-- Contract Rule References -->

[REVIEW-CLASS-002]: ./REVIEW-CLASS-GENERAL.md#review-class-002
[REVIEW-CLASS-002B]: ./REVIEW-CLASS-002B.md#review-class-002b
[REVIEW-CLASS-002C]: ./REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-TEST-005]: ./REVIEW-TEST-005.md#review-test-005

<!-- REVIEW-CLASS-GENERAL-EOF -->
