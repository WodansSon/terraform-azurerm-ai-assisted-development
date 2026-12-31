Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-EVID-003-EOF` as the final marker.

<a name="impl-evid-003"></a>

### IMPL-EVID-003: Establish what ran before diagnosing a provider failure
- Rule: Before attributing observed behavior to a source change, identify the execution path, provider build, affected operation and failing phase. For a [local CLI reproduction][troubleshoot-provider], distinguish building, installing, selecting and actually starting the provider. A successful build, lock entry or version display alone does not identify the running binary.
- Rule: Compare the configured client, environment, identity, scope and operation where relevant ([IMPL-WF-006A]). A separate client succeeding does not prove the provider took the same path. Separate the observed failure from suspected causes. When evidence is insufficient, state what is unknown and the smallest safe check that distinguishes the alternatives. Do not change defaults, permissions or retry policy on a symptom alone.
- Rule: Use only necessary, non-sensitive evidence ([IMPL-ERR-001], [IMPL-CODE-002]). A troubleshooting example does not authorize running tests, changing state or making requests. Static review does not require a live reproduction.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`building-the-provider.md`][building-the-provider] separates compilation from the CLI override. [`debugging-the-provider.md`][debugging-the-provider] illustrates logging and debugger use. Terraform documents [development overrides][development-overrides] separately from installation.

<!-- Contract Rule References -->

[IMPL-CODE-002]: ./IMPL-CODE-002.md#impl-code-002
[IMPL-ERR-001]: ./IMPL-ERR-001.md#impl-err-001
[IMPL-WF-006A]: ./IMPL-WF-006A.md#impl-wf-006a

<!-- Cross-Document Section Anchors -->

[troubleshoot-provider]: ../../companions/implementation/troubleshooting-decision-trees.md#troubleshoot-provider

<!-- External Sources and Examples -->

[building-the-provider]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/building-the-provider.md
[debugging-the-provider]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/debugging-the-provider.md
[development-overrides]: https://developer.hashicorp.com/terraform/cli/config/config-file#development-overrides-for-provider-developers

<!-- IMPL-EVID-003-EOF -->
