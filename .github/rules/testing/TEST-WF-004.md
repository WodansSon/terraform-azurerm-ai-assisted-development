Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-004-EOF` as the final marker.

<a name="test-wf-004"></a>

### TEST-WF-004: Ephemeral resource tests should use the framework ephemeral test pattern
- Rule: Follow the service's `EphemeralResources()` factory to the receiver. Keep [ephemeral tests][tests-specialized] in its resource directory unless a [shared sequential suite][tests-sequential] owns the cases under [TEST-WF-008]. Use `ephemeral_test.go` for a new file. Never place tests at the service root. For a verified flat implementation, stop test authoring for that target and explain the exclusion.
- Rule: Use `acceptance.BuildTestData(t, "ephemeral.azurerm_<name>", ...)`.
- Rule: Gate ephemeral-resource acceptance tests on Terraform 1.10 support. Select the runner and any additional provider factories under [TEST-WF-007].
- Rule: When the test needs to assert the ephemeral result payload, prefer the [`echo` provider pattern][tests-specialized] with config-state checks rather than inventing a custom assertion mechanism.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The provider's [secret tests][secret-tests] and [certificate tests][certificate-tests] both use `ephemeral_test.go` in their respective resource directories. The toolkit excludes service-root tests because the [single-package test command][running-the-tests] does not discover them.

<!-- Contract Rule References -->

[TEST-WF-007]: ./TEST-WF-007.md#test-wf-007
[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-sequential]: ../../companions/testing/testing-sequential.md#tests-sequential
[tests-specialized]: ../../companions/testing/testing-specialized.md#tests-specialized

<!-- External Sources and Examples -->

[certificate-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_certificate/ephemeral_test.go
[running-the-tests]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/running-the-tests.md
[secret-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/keyvault/resources/key_vault_secret/ephemeral_test.go

<!-- TEST-WF-004-EOF -->
