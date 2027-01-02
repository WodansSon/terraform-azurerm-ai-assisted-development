Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-EVID-001-EOF` as the final marker.

<a name="review-evid-001"></a>

### REVIEW-EVID-001: Do not guess when evidence is required
- Rule: If a compliance-relevant or correctness-relevant claim cannot be backed by available evidence, do not invent it.
- Rule: In local and committed reviews, apply [IMPL-EVID-002] before attributing shared behavior to a provider or test change. Identify what the change introduces or violates, including through a dependency update ([REVIEW-FILE-005]). An upstream limitation alone warrants no Issue, Concern or Observation. Preserve independently supported findings under [REVIEW-CLASS-*][review-class-rules].
- Rule: Before freezing a review, verify every source citation against explicitly numbered, one-based evidence from the cited file and revision. Match the actual text and both ends of a range using `rg -n` or equivalent numbered output. Never count unnumbered lines or use a hunk header as the location of a finding.
- Rule: Use the reviewed side for current text and the explicitly identified old side for removed text. If a number cannot be verified, retain the supported finding with a precise file and symbol or section and disclose the missing coordinate. Do not invent a line for an absent file.
- Reviewer behavior: report only the finding supported by [REVIEW-CLASS-*][review-class-rules], ask for clarification, or disclose the evidence gap. Missing evidence alone is not a Concern.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Repeated audits of identical text cited adjacent blank lines when the affected matches lacked explicit numbers. See [numbered evidence][docs-citations]. This is a review accuracy check, not an AzureRM coding requirement.

<!-- Contract Rule References -->

[IMPL-EVID-002]: ../implementation/IMPL-EVID-002.md#impl-evid-002
[REVIEW-FILE-005]: ./REVIEW-FILE-005.md#review-file-005

<!-- Cross-Document Section Anchors -->

[docs-citations]: ../../companions/documentation/shared/evidence-review.md#docs-citations
[review-class-rules]: ../../contracts/code-review.md#review-class-rules

<!-- REVIEW-EVID-001-EOF -->
