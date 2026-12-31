Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-EVID-002-EOF` as the final marker.

<a name="impl-evid-002"></a>

### IMPL-EVID-002: Use nearby implementations before inventing new patterns
- Example: [Reusing a sibling validator][impl-variants]
- Rule: For authoring and review, identify the applicable rule and required behavior first. Look for a compatible same-service implementation before inventing a pattern. Examples show how to meet a requirement; neither proximity nor frequency establishes a requirement or overrides one.
- Rule: Verify the assumptions that matter to the target operation against its registration, callers, client and API version as applicable. Reuse the pattern where constraints match. A different name does not justify different behavior, and equivalent behavior need not use identical code.
- Rule: Apply an exception only within the owning rule's scope. Identify the verified constraint, why the default cannot work and the alternative that satisfies the requirement. Change only the affected behavior. If the evidence is insufficient, state what is unknown rather than copying an assumption or inventing an exception. A difference from an example alone is not a review finding.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`schema-design-considerations.md`][schema-design-considerations] recommends looking for validators on similar resources. The target's accepted inputs determine whether the validator fits ([IMPL-SCHEMA-004]).
  - [`best-practices.md`][best-practices] bases a PATCH exception on what the API supports ([IMPL-PATCH-002]), not on a sibling's choice of method.

<!-- Contract Rule References -->

[IMPL-PATCH-002]: ./IMPL-PATCH-002.md#impl-patch-002
[IMPL-SCHEMA-004]: ./IMPL-SCHEMA-004.md#impl-schema-004

<!-- Cross-Document Section Anchors -->

[impl-variants]: ../../companions/implementation/implementation-guide.md#impl-variants

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[schema-design-considerations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/schema-design-considerations.md

<!-- IMPL-EVID-002-EOF -->
