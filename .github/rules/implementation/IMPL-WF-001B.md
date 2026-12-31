Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-001B-EOF` as the final marker.

<a name="impl-wf-001b"></a>

### IMPL-WF-001B: Select resource and data source packages independently of the SDK
- Rule: For implementation and review, resolve the Terraform kind and name through the owning service's registration to the implementing Go package and receiver or callback factory. Follow it across files for schema, model, operations, applicable identity, helpers and tests. A filename, typed method or sibling alone does not establish layout.
- Rule: Ordinary work supports packaged typed and untyped implementations, not implementations declared at the service root (flat). Service-root registration is valid wiring. During packaged maintenance keep the package and SDK. Adding a field, method, test or file does not create a new Terraform type.
- Rule: Stop ordinary authoring for a verified flat target. Explain the unsupported layout, continue supported targets and disclose exclusions. Never start a migration implicitly. Only an explicit [`/aztf-migrate`](../../skills/aztf-migrate/SKILL.md) request can start managed resource migration. Ordinary authoring and review do not load its procedure or decide eligibility.
- Rule: A newly introduced flat implementation or a managed conversion left flat violates the package requirement regardless of SDK or PR age. Compare both revisions. An unchanged historical layout is evidence, not a new violation. This compatibility boundary is toolkit policy, not a claim about HashiCorp CI.
- Rule: Place a new or migrated managed resource and its tests in `internal/services/{{SERVICE_NAME}}/resources/{{RESOURCE_NAME}}/` and register it from its service. Preserve shared sequential suite ownership under [TEST-WF-008]. For a [packaged SDK conversion][migration-registration], reuse the existing package.
- Rule: Put a new data source in `internal/services/{{SERVICE_NAME}}/resources/{{DATA_SOURCE_NAME}}/data_source.go`. Reuse the matching resource package if present. Otherwise create a [data-source-only package][impl-data-sources] without adding or moving a managed resource. Put acceptance tests alongside it in `data_source_test.go` unless a shared sequential suite owns the cases under [TEST-WF-008].
- Rule: Check the internal layout of new and migrated typed managed resources under [IMPL-WF-001E]. Do not infer compliance from the file count or require an Update file for a resource without Update. If the registration, package or change intent cannot be established, state what evidence is missing rather than treating an example filename as a requirement.
- Rule: For a [flat-to-package move][migration-package-move], compare the old and new registrations and behavior for the same Terraform type. Assess any behavioral change separately from the move. A package move alone is neither an SDK conversion nor a reason to require a state upgrader.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Upstream [`high-level-overview.md`][high-level-overview] allows legacy service-root files but prescribes per-resource packages for new work and refactored services. The toolkit treats replacing a managed resource's untyped factory with a Typed SDK implementation as a refactor, not maintenance.
  - Upstream [`guide-new-resource.md`][guide-new-resource] scaffolds a new resource in its own package, starts in `resource.go`, and splits files as it grows.
  - Upstream [`guide-new-data-source.md`][guide-new-data-source] shows both package choices in Step 4 and colocated acceptance tests in Step 6.

<!-- Contract Rule References -->

[IMPL-WF-001E]: ./IMPL-WF-001E.md#impl-wf-001e
[TEST-WF-008]: ../../contracts/testing.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[impl-data-sources]: ../../companions/implementation/implementation-guide.md#impl-data-sources
[migration-package-move]: ../../companions/implementation/migration-guide.md#migration-package-move
[migration-registration]: ../../companions/implementation/migration-guide.md#migration-registration

<!-- External Sources and Examples -->

[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[high-level-overview]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/high-level-overview.md

<!-- IMPL-WF-001B-EOF -->
