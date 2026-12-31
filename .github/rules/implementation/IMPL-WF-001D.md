Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-001D-EOF` as the final marker.

<a name="impl-wf-001d"></a>

### IMPL-WF-001D: Verify provider registration for each exposed operation
- Rule: For each added, moved or changed registration, trace the public kind and name through the checkout's [provider and service registrations][impl-registration] to the intended operation under [IMPL-WF-001A]. Check every supported mode affected by the change. Preserve existing entries unless intentionally removed. An interface assertion, factory or service method alone does not expose a type.
- Rule: Check typed and untyped services independently, including generated entries. A service can contribute to both, but the same managed resource key or the same data source key cannot be registered twice in one mode. The two kinds have separate namespaces.
- Rule: For a new or converted ordinary managed resource or data source in an existing service, add the typed receiver to `Resources()` or `DataSources()` respectively. If `SupportedTypedServices()` does not already return the service, complete `sdk.TypedServiceRegistration` on its existing registration and add it to the typed service list. Reuse handwritten or generated membership.
- Rule: For an [SDK or layout migration][migration-registration], preserve each public kind and name exactly once in every mode that supported it. A layout move changes the receiver or factory path, not its collection. An SDK conversion replaces the corresponding untyped map entry with the typed receiver under the same Terraform name. If a submitted change does both, review both effects independently. Preserve supported operations, import, identity and existing List bindings ([IMPL-WF-002E]). Assess intentional behavior changes separately.
- Rule: Keep the service in `SupportedUntypedServices()` while any untyped resource or data source remains in any supported mode. Reconcile both maps with the original registrations first: restore accidentally dropped entries. When the migration converts the last untyped type and both effective maps are empty, remove the service from `SupportedUntypedServices()` without disturbing typed or Framework membership. Explicit empty CI-only registration is not a migration.
- Rule: Check Framework service membership independently for List, ephemeral resources, Actions and any Framework wrappers. Verify the entry returned by the matching hook, not just that the hook exists. Follow provider-defined functions directly through the provider's `Functions()` instead ([IMPL-WF-005]).
- Rule: When a feature or resource needs a new service API, onboard the API in a separate PR first. Complete the typed service registration and configured client wiring ([IMPL-WF-006A]) without exposing the new Terraform functionality. Start the feature PR after onboarding merges. For an existing service API version upgrade, apply [IMPL-WF-006]. Do not require an onboarding PR when the required API is already available.
- Rule: For a new service, supply the service name and website categories. Check the checkout's label interface and mapping separately; do not assume one label per service. If the task is explicitly limited to [empty registration for TeamCity][impl-new-service], leave the operation lists empty. Do not require an API client for registration alone or treat that step as completed API onboarding.
- Rule: Trace [generation inputs and outputs][impl-generation] through the target revision's build targets, directives and generators. Distinguish generated registrations consumed as inputs from files the command writes. Preserve each required directive or its verified replacement. Correct the owning input, never hand-edit generated output. If ownership is uncertain, report what remains unverified rather than guessing a command.
- Rule: During authorized authoring, regenerate when an input changes. Run `make generate` for the inputs it owns. Stop before cleanup if it would overwrite existing work. Verify affected additions, modifications and removals against the starting state, including untracked outputs and rewritten directives. Do not require a diff for correct outputs or stage files automatically. If generation fails or cannot run, report the failure or limitation and outstanding verification; do not claim completion from partial output.
- Rule: Check the effective typed and untyped registrations against each service output, accounting for shared labels, name matching, deduplication and generator exclusions. Even for empty registration, verify the applicable TeamCity package key and display name. Add a test configuration override under that key only when a verified service constraint requires different defaults.
- **Provenance**: Local safeguard.
- **Evidence**:
  - [`guide-new-resource.md`][guide-new-resource] (Step 7) and [`guide-new-data-source.md`][guide-new-data-source] (Step 5) cover adding typed registration to an existing service and registering it with the provider.
  - [`guide-new-service-package.md`][guide-new-service-package] requires service and client registration and generation. Its empty methods are a starting point.
  - [`guide-opening-a-pr.md`][guide-opening-a-pr] recommends separating SDK upgrades from features. The toolkit applies maintainer feedback to first-time API onboarding as well, so the dependency and the Terraform behavior can be reviewed separately.
  - [Empty registration for CI][empty-service-registration] enabled testing before feature work merged. [TeamCity][teamcity-project] iterates the generated services and falls back to defaults. Its [configuration test][teamcity-configuration-test] rejects unknown override keys.
  - The [service lists][service-lists] feed the [Plugin SDK provider][plugin-sdk-provider] and [Framework provider][framework-provider] separately. The [label interfaces][label-interfaces] are optional; the [service generator][service-generator] determines the outputs.
  - The historical [SDK conversion][migration-sdk-example] and subsequent [package move][migration-layout-example] illustrate registration changes. Both predate the [current layout guidance][migration-layout-guidance] under [IMPL-WF-001B]. [`guide-breaking-changes.md`][guide-breaking-changes] illustrates conditional registration. Removing the final empty untyped membership is a toolkit safeguard, not an upstream requirement.
  - The [generation targets][generation-targets] remove selected files before running the client, service and provider directives. [PR CI][generation-check] runs `make gencheck`, which regenerates before comparing tracked changes. The [client generator][client-generator] consumes aggregate fields; [generated typed membership][generation-membership] feeds the service lists.
  - [`guide-resource-identity.md`][guide-resource-identity] explains directive rewrites. For legacy ID directives in [`guide-resource-ids.md`][guide-resource-ids], the [ID generator][generation-ids] also emits validator tests.

<!-- Contract Rule References -->

[IMPL-WF-001A]: ./IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ./IMPL-WF-001B.md#impl-wf-001b
[IMPL-WF-002E]: ./IMPL-WF-002E.md#impl-wf-002e
[IMPL-WF-005]: ./IMPL-WF-005.md#impl-wf-005
[IMPL-WF-006]: ./IMPL-WF-006.md#impl-wf-006
[IMPL-WF-006A]: ./IMPL-WF-006A.md#impl-wf-006a

<!-- Cross-Document Section Anchors -->

[impl-generation]: ../../companions/implementation/implementation-generation.md#impl-generation
[impl-new-service]: ../../companions/implementation/implementation-generation.md#impl-new-service
[impl-registration]: ../../companions/implementation/implementation-guide.md#impl-registration
[migration-registration]: ../../companions/implementation/migration-guide.md#migration-registration

<!-- External Sources and Examples -->

[client-generator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tools/generator-client-providers/main.go#L113-L278
[empty-service-registration]: https://github.com/hashicorp/terraform-provider-azurerm/pull/33849
[framework-provider]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/provider/framework/provider.go#L577
[generation-check]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.github/workflows/pr-checks-combined.yaml#L558-L583
[generation-ids]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tools/generator-resource-id/main.go#L50-L102
[generation-membership]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/services.go#L252
[generation-targets]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/GNUmakefile#L130-L142
[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[guide-new-data-source]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-data-source.md
[guide-new-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-resource.md
[guide-new-service-package]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-new-service-package.md
[guide-opening-a-pr]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-opening-a-pr.md
[guide-resource-identity]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-identity.md
[guide-resource-ids]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-resource-ids.md
[label-interfaces]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/sdk/service_registration.go#L44
[migration-layout-example]: https://github.com/hashicorp/terraform-provider-azurerm/blob/aad5b95eb773f91ba4e90a9342d4260b7f0e5556/internal/services/relay/registration.go#L41-L66
[migration-layout-guidance]: https://github.com/hashicorp/terraform-provider-azurerm/blob/17b456953713f61a3a057fbf59231d458db0d833/contributing/topics/high-level-overview.md#L73
[migration-sdk-example]: https://github.com/hashicorp/terraform-provider-azurerm/blob/3010203590be6b8533a79e80ed5100fddf9af0da/internal/services/relay/registration.go#L37-L62
[plugin-sdk-provider]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/provider/provider.go#L60
[service-generator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/tools/generator-services/main.go
[service-lists]: https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/internal/provider/services.go#L147
[teamcity-configuration-test]: https://github.com/hashicorp/terraform-provider-azurerm/blob/0c50f4d4a0b4231c782750824dd031a4905a6361/.teamcity/tests/services.kt#L14-L20
[teamcity-project]: https://github.com/hashicorp/terraform-provider-azurerm/blob/0c50f4d4a0b4231c782750824dd031a4905a6361/.teamcity/components/project.kt#L58-L91

<!-- IMPL-WF-001D-EOF -->
