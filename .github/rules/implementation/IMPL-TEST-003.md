Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-TEST-003-EOF` as the final marker.

<a name="impl-test-003"></a>

### IMPL-TEST-003: Identify the provider feature change before selecting tests
- Example: [Feature setting or routine use][tests-feature-flags]
- Rule: Trace the provider setting from its effective default through the affected operation. Apply [TEST-PATTERN-011] to distinguish a new setting, a material change to existing behavior and routine use of a shared implementation. Check Create import protection and early persistence independently under [IMPL-WF-002B] and [IMPL-WF-002C].
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-feature.md`][guide-new-feature] distinguishes configuring a new setting from implementing its effect on the resource.

<!-- Contract Rule References -->

[IMPL-WF-002B]: ./IMPL-WF-002B.md#impl-wf-002b
[IMPL-WF-002C]: ./IMPL-WF-002C.md#impl-wf-002c
[TEST-PATTERN-011]: ../testing/TEST-PATTERN-011.md#test-pattern-011

<!-- Cross-Document Section Anchors -->

[tests-feature-flags]: ../../companions/testing/testing-features.md#tests-feature-flags

<!-- External Sources and Examples -->

[guide-new-feature]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-feature.md

<!-- IMPL-TEST-003-EOF -->
