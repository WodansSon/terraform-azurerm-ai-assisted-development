Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-006-EOF` as the final marker.

<a name="impl-wf-006"></a>

### IMPL-WF-006: Select a stable ARM API version for the service
- Example: [A field missing from the current API][api-versions]
- Rule: Prefer a single stable ARM API/SDK version per service. If a feature needs a newer version, first submit a separate PR to upgrade the service and verify that its acceptance tests pass before adding the feature.
- Rule: A new preview API exception requires a compelling reason a stable API cannot be used, a service commitment to avoid breaking changes affecting provider users, a specific near-term stable release date committed by the service team, a named contact with deep API knowledge, and agreement between Microsoft and HashiCorp. A feature's preview status is not sufficient. Evaluate schema exposure separately under [IMPL-SCHEMA-007].
- Rule: Record an approved exception in `internal/tools/preview-api-version-linter/exceptions.yml`, sorted by `module`, `service`, then `version`. Run `go run internal/tools/preview-api-version-linter/main.go` after adding an exception or removing a flagged preview dependency.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-api-version.md`][guide-api-version] under `Avoid preview versions`, `Obtaining exception to use preview API`, and `Avoid mixing API versions within the same service`.

<!-- Contract Rule References -->

[IMPL-SCHEMA-007]: ./IMPL-SCHEMA-007.md#impl-schema-007

<!-- Cross-Document Section Anchors -->

[api-versions]: ../../companions/implementation/api-evolution-patterns.md#api-versions

<!-- External Sources and Examples -->

[guide-api-version]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-api-version.md

<!-- IMPL-WF-006-EOF -->
