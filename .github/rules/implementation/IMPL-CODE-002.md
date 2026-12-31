Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-CODE-002-EOF` as the final marker.

<a name="impl-code-002"></a>

### IMPL-CODE-002: Avoid redundant lifecycle/provider logging by default
- Example: [Lifecycle logging][clarity-comments]
- Rule: Do not add generic resource lifecycle logging such as `Import check for %s`, `Creating %s`, `Reading %s`, `Updating %s`, or `Deleting %s` when those messages only duplicate Terraform core or provider-native logging.
- Rule: Add provider-side logging only when it contributes unique diagnostic value that is not already present in the existing Terraform/provider log stream.
- Rule: If broad, consistent lifecycle logging is desired, prefer solving that at the shared SDK or framework layer rather than adding ad hoc per-resource log lines.
- Rule: This does not prohibit targeted not-found or removing-from-state diagnostics when they are part of established provider behavior and add distinct debugging value.
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - Maintainer review feedback in `hashicorp/terraform-provider-azurerm` PR `#32194` comment `discussion_r3256881651` says generic lifecycle logging is redundant with Terraform core native logging and should be removed
  - Maintainer PR `hashicorp/terraform-provider-azurerm#32423` (`provider: remove antiquated lifecycle logging patterns`) states lifecycle logging was inconsistent, implemented only by a minority of resources, and should likely live in the SDK if desired consistently
  - Maintainer follow-up discussion in PR `#32423` keeps the standardized not-found/removing-from-state diagnostic as the narrow acceptable exception

<!-- Cross-Document Section Anchors -->

[clarity-comments]: ../../companions/implementation/code-clarity-enforcement.md#clarity-comments

<!-- IMPL-CODE-002-EOF -->
