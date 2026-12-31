Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-001-EOF` as the final marker.

<a name="impl-wf-001"></a>

### IMPL-WF-001: Require the AzureRM Typed SDK for new ordinary resources and data sources
- Example: [New and existing surfaces][impl-decisions]
- Rule: Implement every new ordinary managed resource as `sdk.Resource` and every new ordinary data source as `sdk.DataSource` using AzureRM's `internal/sdk`. An existing untyped sibling or same-name counterpart is not an exception.
- Rule: Identify the Terraform kind and whether it is new under [IMPL-WF-001A]. Check package layout independently under [IMPL-WF-001B]. A per-resource package does not establish Typed SDK use, and a typed receiver does not establish correct placement.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`best-practices.md`][best-practices] under `Typed vs. Untyped Resources` asks for all new resources and data sources to use the Typed SDK and allows enhancements to existing untyped implementations without conversion.

<!-- Contract Rule References -->

[IMPL-WF-001A]: ./IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ./IMPL-WF-001B.md#impl-wf-001b

<!-- Cross-Document Section Anchors -->

[impl-decisions]: ../../companions/implementation/implementation-guide.md#impl-decisions

<!-- External Sources and Examples -->

[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md

<!-- IMPL-WF-001-EOF -->
