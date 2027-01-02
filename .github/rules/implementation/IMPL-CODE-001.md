Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-CODE-001-EOF` as the final marker.

<a name="impl-code-001"></a>

### IMPL-CODE-001: Explain workarounds and avoid unnecessary comments
- Example: [Required and redundant comments][clarity-comments]
- Rule: Prefer self-documenting code.
- Rule: When a workaround departs from the applicable standard pattern, put a short comment immediately above the affected code explaining the limitation and why the standard approach cannot meet the requirement. Describing the operation or explaining it only in the PR is insufficient. A different spelling, helper or layout alone does not establish a workaround.
- Rule: Preserve required explanations, including the unit-test rationale under [TEST-WF-006] and the PATCH justification under [IMPL-PATCH-002]. Follow any more specific placement rule. One explanation that meets both requirements is enough.
- Rule: Limit discretionary comments to non-obvious Azure quirks, SDK limitations, irreducibly complex business logic or non-obvious state management.
- Rule: Do not narrate variable assignments, struct initialization, standard Terraform or Go patterns, self-explanatory function calls, obvious field mappings, or routine error-handling and nil-check flow.
- Rule: For discretionary comments, prefer improving naming, extraction or structure first and comment only on the context that remains unclear.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The provider [explains the extra wait][routing-wait] after SDK success: provisioning can finish before routing is ready. The [refresh function][routing-refresh] checks routing separately. Recording the constraint with the workaround helps prevent a later edit from removing it as redundant. This precedent illustrates the rationale, not a general HashiCorp comment mandate.

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[TEST-WF-006]: ../testing/TEST-WF-006.md#test-wf-006

<!-- Cross-Document Section Anchors -->

[clarity-comments]: ../../companions/implementation/code-clarity-enforcement.md#clarity-comments

<!-- External Sources and Examples -->

[routing-refresh]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/virtualwan/resources/virtual_hub/r_read.go#L106-L126
[routing-wait]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/virtualwan/resources/virtual_hub/r_create.go#L83-L107

<!-- IMPL-CODE-001-EOF -->
