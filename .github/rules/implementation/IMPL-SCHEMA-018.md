Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-SCHEMA-018-EOF` as the final marker.

<a name="impl-schema-018"></a>

### IMPL-SCHEMA-018: Register state upgrades against the schema that wrote the old state
- Rule: When a change needs a state upgrade, preserve the source version's serialization shape in a point-in-time schema, including collection element types and custom set hashes. Do not derive it from a changing live schema or from the current major-version feature flag.
- Rule: For a typed resource, implement `sdk.ResourceWithStateMigration`. In `sdk.StateUpgradeData`, set `SchemaVersion` to the destination and key each `Upgraders` entry by its source version. The upgrade function transforms persisted attributes; it does not set the schema version in the raw attribute map.
- Rule: When registering a [migration chain][migration-state] through AzureRM's `pluginsdk.StateUpgrades`, including through the typed wrapper, retain every step from source `0` through `SchemaVersion - 1`. Map insertion order does not matter. For direct Plugin SDK registration, follow the checkout's actual migration path, including any earlier `MigrateState` steps, rather than imposing the helper's starting key.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-state-migrations.md`][guide-state-migrations] describes the historical `Schema()`, `UpgradeFunc()`, and typed `StateUpgraders()` registration in the walkthrough.
  - The [typed wrapper][state-upgrade-wrapper] calls the [AzureRM helper][state-upgrade-helper], which sorts keys and panics on a missing initial or intermediate step. The [Plugin SDK][state-upgrade-validator] rejects a nonempty chain that does not end immediately before the destination. The zero start is a constraint of this helper, not a general Plugin SDK requirement.

<!-- Cross-Document Section Anchors -->

[migration-state]: ../../companions/implementation/migration-guide.md#migration-state

<!-- External Sources and Examples -->

[guide-state-migrations]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-state-migrations.md
[state-upgrade-helper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/tf/pluginsdk/state_upgrades.go#L32-L59
[state-upgrade-validator]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema/resource.go#L1279-L1301
[state-upgrade-wrapper]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/sdk/wrapper_resource.go#L172-L177

<!-- IMPL-SCHEMA-018-EOF -->
