Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-PATTERN-019-EOF` as the final marker.

<a name="test-pattern-019"></a>

### TEST-PATTERN-019: Verify generated Resource Identity tests against the runtime keys
- Rule: Generate [Resource Identity tests][tests-identity] for both typed and untyped resources adding identity. Place the directive below the imports in the file declaring the identity. For inference, verify the checkout's parser can resolve the ID from that file. The current parser recognizes `&pkg.ExampleId{}` in typed `Identity()` or untyped `pluginsdk.GenerateIdentitySchema`, not `new(pkg.ExampleId)`.
- Rule: Prefer no mapping flags when inference matches the runtime identity and resource state. Compare every key, including the last segment and subscription. Use `-no-subscription-id` for an ID without a subscription and `-parent-id` with the parent ID schema key for a new virtual identity. Keep [TEST-WF-008] scheduling flags independent. When inference cannot express the mapping, supply complete explicit mappings; preserve valid nonstandard ones.
- Rule: For new or changed identities, verify the helper, tested address, setup, every identity field check and imports by identity and ID. Match each value to the corresponding state field, a containing ID or a verified known value. Check suite registration when sequential. In authoring, inspect both directive and output after narrow generation under [TEST-PATTERN-008]. In review inspect the selected snapshot without generating. Do not edit generated tests by hand or count a version skip as a pass.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-resource-identity.md`][guide-resource-identity] under `Resource Identity Tests` covers directives, inference and exceptions. Compare the [file parser][file-parser], [mapping fallback][identity-fallback], [generated checks][generated-checks] and [runner][identity-runner] for this revision.

<!-- Contract Rule References -->

[TEST-PATTERN-008]: ./TEST-PATTERN-008.md#test-pattern-008
[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-identity]: ../../companions/testing/testing-identity.md#tests-identity

<!-- External Sources and Examples -->

[file-parser]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/ast_parser.go#L46
[generated-checks]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/templates/identity_test.gotpl
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[identity-fallback]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/tools/generator-tests/generators/resource_identity.go#L246
[identity-runner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/03f256860e90b334054e91ec8a46756971149dc5/internal/acceptance/testcase.go#L52

<!-- TEST-PATTERN-019-EOF -->
