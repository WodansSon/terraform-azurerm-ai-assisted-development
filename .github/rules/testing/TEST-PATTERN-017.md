Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-017-EOF` as the final marker.

<a name="test-pattern-017"></a>

### TEST-PATTERN-017: Exercise write-only creation, rotation and source changes
- Rule: For a new write-only input, cover Create using the write-only value and an in-place Update with a different value and an incremented positive version. When an ordinary alternative exists, cover each supported switch: ordinary to write-only and write-only back to ordinary. For maintenance, cover the affected paths. Credit existing coverage; the [two example sequences][tests-write-only] are not a required count of test functions.
- Rule: Gate cases using write-only arguments on Terraform 1.11 or later. Select the runner under [TEST-WF-007]. Prefer `acceptance.WriteOnlyKeyVaultSecretTemplate` for compatible secret-backed configurations. Compare generated HCL at the same address across applies. Select only the intended source, include the version only with the write-only input and keep replacement inputs stable. Omission of both sources is not a switch back.
- Rule: Apply [TEST-PATTERN-002] to the actual runner and each step. If a fresh import cannot recover the trigger, check its expected value after apply. Limit import exclusions to verified differences. A version assertion alone does not prove the remote value changed. Use a non-secret effect where available; never require the write-only value in state.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-new-write-only-attribute.md`][guide-new-write-only-attribute] under `Adding Tests` describes four paths and illustrates the Terraform gate, two cases, import exclusions and shared template. [Provider tests][provider-tests] also check the trigger and ordinary state. Apply the paths to supported inputs, not to a nonexistent alternative.

<!-- Contract Rule References -->

[TEST-PATTERN-002]: ./TEST-PATTERN-002.md#test-pattern-002
[TEST-WF-007]: ./TEST-WF-007.md#test-wf-007

<!-- Cross-Document Section Anchors -->

[tests-write-only]: ../../companions/testing/testing-write-only.md#tests-write-only

<!-- External Sources and Examples -->

[guide-new-write-only-attribute]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-write-only-attribute.md
[provider-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/services/keyvault/resources/key_vault_secret/resource_test.go#L51

<!-- TEST-PATTERN-017-EOF -->
