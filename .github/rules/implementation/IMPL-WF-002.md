Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-002-EOF` as the final marker.

<a name="impl-wf-002"></a>

### IMPL-WF-002: Require Resource Identity and a List resource for new managed resources
- Rule: For each new managed resource, implement Resource Identity ([IMPL-WF-002C], [IMPL-WF-002D]) before listing. A List exception never waives identity.
- Rule: Unless HashiCorp has granted an exception for this resource, implement and register its List with query tests and documentation whenever the target API can [enumerate these objects][impl-list-support]. Verify the operation's scope and returned IDs against the managed resource. A method name, a singleton name or the absence of a subscription-wide operation is not decisive.
- Rule: If no operation can enumerate this resource, explain the verified limitation to the contributor. Recommend stating the reason in the PR description and asking a HashiCorp maintainer for `list-not-supported` or `allow-without-list`. Do not invent a List or grant the exception yourself. If capability is unresolved, identify the evidence needed rather than assuming support or an exemption.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - Upstream contributor guidance in [`guide-new-resource.md`][guide-new-resource] Step 5 and Step 6 says Resource Identity and List Resource implementations are mandatory for all new resources
  - [`guide-list-resource.md`][guide-list-resource] describes the `list-not-supported` exception. The [PR workflow][list-exception-labels] accepts either label. The [filename check][list-filename-check] targets `*_resource.go` and `*_resource_list.go`; it does not establish coverage of a [split list implementation][split-list].

<!-- Contract Rule References -->

[IMPL-WF-002C]: ./IMPL-WF-002C.md#impl-wf-002c
[IMPL-WF-002D]: ./IMPL-WF-002D.md#impl-wf-002d

<!-- Cross-Document Section Anchors -->

[impl-list-support]: ../../companions/implementation/implementation-guide.md#impl-list-support

<!-- External Sources and Examples -->

[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[list-exception-labels]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-check-list-resources-required.yaml#L27-L47
[list-filename-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/scripts/checks/enforce-list-for-new-resources.sh
[split-list]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2f95c241d99c4c2ef8460382edaf89bcfd2fb165/internal/services/network/resources/virtual_network/list.go

<!-- IMPL-WF-002-EOF -->
