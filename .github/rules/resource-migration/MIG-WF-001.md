Part of the [owning contract](../../contracts/resource-migration.md). Read this rule to EOF and verify `MIG-WF-001-EOF` as the final marker.

<a name="mig-wf-001"></a>

### MIG-WF-001: Identify the registered target and classify the request

- Example: [Classification versus execution][migration-classify]
- Require an explicit [`/aztf-migrate`](../../skills/aztf-migrate/SKILL.md) handoff. Resolve the requested Terraform kind and name through effective registration to the factory or receiver and declaring package under [IMPL-WF-001A] and [IMPL-WF-001B]. Check each supported provider mode. Ask for clarification before editing if the target or starting implementation is ambiguous.
- Classification is read-only. Continue to baseline only when the entry point resumes a supported migration in the same invocation. Never treat a preview, file match or prior classification as authorization.
- **Untyped to packaged typed:** convert an already packaged untyped managed resource to `sdk.Resource` in place. If only a layout move was requested, stop without conversion and explain that the resource is already packaged.
- For a flat managed resource, require an explicit layout-only request before execution. For classification, verify that the PR opening and the same flat implementation on that PR both predate the affected service's move. Record the PR opening, the service's package transition on the base branch and a verifiable earlier PR revision (such as a reviewed head SHA) showing the registered factory or receiver. Trace that Terraform type to the current worktree. PR age, a filename or a commit's author date alone is insufficient.
- Stop before baseline if either condition fails or cannot be established. Explain the conflicting or missing evidence. Do not combine a package move with Terraform SDK conversion. A historical move does not waive [IMPL-WF-001] for a new Terraform type.
- **Flat untyped to packaged untyped:** move the eligible factory, callbacks and tests into the resource package, retaining the Plugin SDK.
- **Flat typed to packaged typed:** move the eligible receiver and tests into the resource package, retaining the AzureRM Typed SDK.
- Stop for other surfaces, incompatible revisions or requests to keep a flat destination. Do not infer migration from maintenance, a review, a state upgrade, a client change or a polling change.
- Only after confirming the managed resource is already typed and in its per-resource package, return **No migration needed** to the entry point without edits. The entry point owns the exact response.
- **Provenance**: Local safeguard.
- **Evidence**:
  - The [earlier registration][flat-registration] and [later registration][packaged-registration] show that SDK and location vary independently. The latter also contains a packaged untyped factory. The historical exception prevents a package move from silently replacing its Terraform callbacks.
  - The command boundary is a toolkit safeguard, not a provider convention. A classification establishes what can be migrated, not whether the developer wants edits.

<!-- Contract Rule References -->

[IMPL-WF-001]: ../implementation/IMPL-WF-001.md#impl-wf-001
[IMPL-WF-001A]: ../implementation/IMPL-WF-001A.md#impl-wf-001a
[IMPL-WF-001B]: ../implementation/IMPL-WF-001B.md#impl-wf-001b

<!-- Cross-Document Section Anchors -->

[migration-classify]: ../../companions/resource-migration/resource-migration.md#migration-classify

<!-- External Sources and Examples -->

[flat-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/3010203590be6b8533a79e80ed5100fddf9af0da/internal/services/relay/registration.go#L37-L62
[packaged-registration]: https://github.com/hashicorp/terraform-provider-azurerm/blob/aad5b95eb773f91ba4e90a9342d4260b7f0e5556/internal/services/relay/registration.go#L41-L66

<!-- MIG-WF-001-EOF -->
