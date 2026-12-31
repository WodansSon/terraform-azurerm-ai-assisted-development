# New services and generated outputs

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-GENERATION-EOF` as the final marker. Stop if either check fails.

<a name="impl-new-service"></a>

##### New service registration and TeamCity

Suppose `{{SERVICE_NAME}}` needs its first API client and Terraform data source. Under [IMPL-WF-001D], split the work by what each PR delivers:

- **API onboarding PR:** In `registration.go`, implement `sdk.TypedServiceRegistration` with `Name()`, `WebsiteCategories()` and empty `Resources()` and `DataSources()`. Register the service through `SupportedTypedServices()`. In `client/client.go`, [configure the SDK client][impl-clients]. In this handwritten example, add the import, `Client` field and initialization in `Build` in `internal/clients/client.go`, propagating any constructor error. Generate and verify the outputs below. The provider can now supply the client but does not expose the lookup.
- **Feature PR after merge:** Add the [typed lookup][impl-data-sources] to `DataSources()` with its tests and documentation. Regenerate outputs affected by the new type name. For a Framework operation, check the [separate Framework path][impl-framework-services].

**Registration only:** If the request is just to enable TeamCity builds, register the empty service and its metadata, then generate and verify the service outputs. No Azure operation needs a client yet. Reuse that registration when onboarding the API; do not add a second provider entry.

TeamCity discovers builds from `generated/services.kt`, not from `.teamcity/components/settings.kt`. For example, given `"example" to "Example Service"`, leave `settings.kt` unchanged when the defaults work. If a verified test constraint requires serial execution, add `"example" to testConfiguration(parallelism = 1)` to `serviceTestConfigurationOverrides`. Use the package key, not `"Example Service"`. For regional restrictions, set `locationOverride` using verified test locations and rotation settings. An override cannot register a missing service. `make teamcity-test` checks the configuration, not Azure acceptance behavior.

<a name="impl-generation"></a>

##### Generation inputs and outputs

Under [IMPL-WF-001D], start with the checkout's `GNUmakefile`. On this revision `make generate` removes selected outputs before running `go generate` in this order:

| Target | Inputs and expected results |
| --- | --- |
| `./internal/clients/` | `generator-client-providers` reads aggregate fields in `client.go` and `client_gen.go`. For an external SDK field type, the constructor assignment identifies the local package. Match the interface and helper in `internal/services/{{SERVICE_NAME}}/client/provider_gen.go` to the getter in `internal/clients/provider_gen.go`. Check [initialization][impl-clients] separately. |
| `./internal/services/...` | Follow each affected directive. Check [Resource Identity tests][tests-identity] and any rewritten flags under [TEST-PATTERN-019]. An existing legacy `generator-resource-id` directive produces a parser, validator and tests for both. Removing a required directive can leave stale files visible until regeneration deletes them. |
| `./internal/provider/` | `generator-services` reads the effective typed and untyped service lists, not the Framework list. Generated membership in `internal/provider/services_gen.go` is an input, just like the aggregate `client_gen.go` above. Neither is recreated by this target. |

Compare the four service outputs separately:

- `.teamcity/components/generated/services.kt`: package key to `Name()`, after deduplication by display name and package exclusions.
- `website/allowed-subcategories`: distinct `WebsiteCategories()` values. Reusing an existing category adds no line.
- `.github/labeler-pull-request-triage.yml`: package paths grouped by `AssociatedGitHubLabel()` where implemented. An empty service can already contribute a path.
- `.github/labeler-issue-triage-generated.yml`: resource and data source names grouped into matchers. Even for an empty service, check the full label group before deciding whether the matcher changes. The similarly named `labeler-issue-triage.yml` holds static labels.

For example, a label covers `azurerm_example_item_one` and `azurerm_example_item_two` with `azurerm_example_item_`. Adding `azurerm_example_item_three` leaves that matcher correct. Adding `azurerm_example_group` widens the prefix to `azurerm_example_` if no other label overlaps. Check the generator's prefix and collision handling across labels, not whether the new name appears literally. Neither addition alone changes the service's package path, display name or categories.

For authorized generation, compare tracked and untracked paths before and after, including deletions. If the cleanup could overwrite existing work, stop before running it. `make gencheck` runs `make generate` first, then `git diff --exit-code` against the index. Unrelated unstaged edits can fail the check; a new untracked file can escape it. Neither command is a read-only review check. For [function documentation][docs-functions], follow [DOCS-FUNC-001] instead.

<!-- Contract Rule References -->

[DOCS-FUNC-001]: ../../rules/documentation/DOCS-FUNC.md#docs-func-001
[IMPL-WF-001D]: ../../rules/implementation/IMPL-WF-001D.md#impl-wf-001d
[TEST-PATTERN-019]: ../../rules/testing/TEST-PATTERN-019.md#test-pattern-019

<!-- Cross-Document Section Anchors -->

[docs-functions]: ../../companions/documentation/functions.md#docs-functions
[impl-clients]: ./implementation-clients.md#impl-clients
[impl-data-sources]: ./implementation-lookup.md#impl-data-sources
[impl-framework-services]: ./implementation-guide.md#impl-framework-services
[tests-identity]: ../testing/testing-identity.md#tests-identity

<!-- IMPLEMENTATION-GENERATION-EOF -->
