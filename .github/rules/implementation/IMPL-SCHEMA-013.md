Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-013-EOF` as the final marker.

<a name="impl-schema-013"></a>

### IMPL-SCHEMA-013: Use `GetRawConfig()` in `CustomizeDiff` when validation must distinguish configured values from unknown or zero values
- Rule: When validation depends on what the user configured, use the Plugin SDK diff: `metadata.ResourceDiff.GetRawConfig()` in typed `CustomizeDiff` or `diff.GetRawConfig()` in the untyped callback. Do not substitute CRUD `ResourceData`/`Decode()` or the raw plan for configuration. Use `diff.Get(...)` or `metadata.DecodeDiff(...)` when the effective value suffices and unknowns cannot be confused with zero values. Keep write-only retrieval under [IMPL-SCHEMA-017].
- Rule: In plan-time code, including `DiffSuppressFunc` and called helpers, guard the actual raw `cty.Value` before traversal or conversion. Establish the expected type, knownness (`IsKnown()`) and non-nullness (`!IsNull()`) before reading lengths, iterating, converting collections or extracting scalars such as `True()` or `AsString()`. Check bounds or key existence before indexing. An existing guarantee on every path to the read suffices.
- Rule: A known collection can contain unknown or null items. Check each [nested value][azure-unknown-values] the decision needs. Use `IsWhollyKnown()` when the whole subtree must be known, not for a [block count][errors-validation]. Neither knownness check excludes null. An unrelated guard protects nothing.
- Rule: Distinguish null (no configured value), unknown (even for required inputs), empty collections and explicit `false`, `0` or `""`. Defer only decisions that need an unresolved value. Continue independent checks. Do not infer omission, removal or replacement from an unknown.
- Rule: For new or changed plan checks, verify the outcome for each applicable input above. For SDK conversions, package moves and helper extractions, compare the original and destination paths from each caller to the read. Verify the destination receiver, diagnostics, guards and resulting decisions, not identical syntax. Identify any behavior change separately rather than claiming migration parity.
- Rule: Direct Plugin SDK `GetRawConfigAt(cty.Path)` is also valid for an addressable path. Handle diagnostics before using the result, then guard the value as above. If an ancestor can be unknown, null or empty, inspect it first or use guarded traversal. An unreachable child and a bad path can produce the same diagnostic. Do not discard lookup errors or treat them as null or unknown inputs.
- Rule: Check the target revision's restrictions on `sdk.ResourceMetaData` methods (`GetRawConfig`, `GetRawConfigAt`, `GetRawConfigAsValueMap`, `IsKnownAt`, `IsWhollyKnownAt`, `IsNullAt`). Where reserved for the AzureRM provider team, do not introduce them without confirmed eligibility. This restriction does not cover direct Plugin SDK calls. The boolean wrappers also return `false` on lookup failure.
- Rule: Do not use `pointer.FromEnum(...)` or `pointer.ToEnum[...]` with `diff.Get(...)`, `GetRawConfig()`, decoded schema maps, or other Terraform values inside `CustomizeDiff`; reserve those helpers for the SDK or API enum-pointer boundary.
- **Provenance**: Local safeguard.
- **Evidence**:
  - Upstream contributor guidance in [`best-practices.md`][best-practices] under `Consider the use of GetRawConfig() in CustomizeDiff to handle known-after-apply values` establishes `GetRawConfig()` as the baseline pattern when `d.Get()` or decoded values would make unknowns look unset
  - The [metadata wrappers][raw-config-wrappers] document contributor restrictions. The [Plugin SDK diff][plugin-sdk-diff] uses [cty traversal][cty-traversal], which stops at null or unknown parents.
  - [AZR013][azr013] checks selected plan-time reads for `IsKnown()`. It does not establish [null safety][cty-null] or cover every helper. The wider checks are toolkit safeguards.

<!-- Contract Rule References -->

[IMPL-SCHEMA-017]: ./IMPL-SCHEMA-017.md#impl-schema-017

<!-- Cross-Document Section Anchors -->

[azure-unknown-values]: ../../companions/implementation/azure-patterns.md#azure-unknown-values
[errors-validation]: ../../companions/implementation/error-patterns.md#errors-validation

<!-- External Sources and Examples -->

[azr013]: https://github.com/katbyte/azproviderlint/blob/v0.20.0/checks/AZR/AZR013_raw_config_unknown_value/README.md
[best-practices]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/best-practices.md
[cty-null]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/go-cty/cty/value.go#L83
[cty-traversal]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/go-cty/cty/walk.go#L30
[plugin-sdk-diff]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource_diff.go#L491
[raw-config-wrappers]: https://github.com/hashicorp/terraform-provider-azurerm/blob/9b857752adca1691e6f0daad7cf519e254452f3c/internal/sdk/raw_config.go

<!-- IMPL-SCHEMA-013-EOF -->
