Part of the [owning contract](../../instructions/documentation-shared-compliance-contract.instructions.md). Read this rule to EOF and verify `DOCS-EVID-001-EOF` as the final marker.

<a name="docs-evid-001"></a>

### DOCS-EVID-001: Verify each claim against the evidence it requires
- Example: [Evidence][docs-evidence]
- **Rule**: For a wording, punctuation, or structural defect established by the page alone, cite the location, offending text or omission, and exact rule. No schema is needed for that finding.
- **Rule**: For each behavioral claim, match the documented surface, registered name, and applicable release mode. Follow relevant helpers to the public result for that scenario. A sibling, model tag, SDK type, or test name alone does not establish behavior.
- **Rule**: A feature's minimum Terraform or provider version establishes when it works, not where to document it. Do not add or require a version statement solely because an example uses that feature. Enforce a missing statement only when an applicable rule requires it for that page or field. Report a proven conflict with the example's stated version as an Issue.
- **Writer behavior**: Document effects, not implementation details. Find evidence or omit the unproven claim. Do not guess example values, import IDs, or argument requirements.
- **Auditor behavior**: Cite the claim and the evidence that contradicts it. A provider design preference or defect alone is not a documentation Issue. Leave checks without evidence unverified, neither an Issue nor a pass. In a standalone audit, record the gap as an Observation under [DOCS-EVID-001].
- **Provenance**: Local safeguard.
- **Evidence**:
  - A valid function result can still be invalid for the argument receiving it. Each claim needs its own evidence.
  - The [current function page][function-scalar-page] demonstrates a version-dependent call without a runtime note. No equivalent resource or data source example was found. Distinguishing compatibility evidence from a disclosure rule is a toolkit safeguard.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001

<!-- Cross-Document Section Anchors -->

[docs-evidence]: ../../companions/documentation/shared/evidence-review.md#docs-evidence

<!-- External Sources and Examples -->

[function-scalar-page]: https://github.com/hashicorp/terraform-provider-azurerm/blob/832bf7518263a420313c77512ad59d424c297140/website/docs/functions/normalise_resource_id.html.markdown

<!-- DOCS-EVID-001-EOF -->
