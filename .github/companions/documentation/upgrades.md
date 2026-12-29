# Reference pages and upgrade entries

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-UPGRADES-EOF` as the final marker. Stop if either check fails.

<a name="docs-migrations"></a>

## A rename and a changed default

Use [DOCS-DEPR-001] and [DOCS-DEPR-002] in the [docs contract](../../instructions/documentation-compliance-contract.instructions.md) for the current page and [DOCS-DEPR-003] and [DOCS-DEPR-004] for the migration.

For example, suppose an optional boolean is renamed and both spellings work today. A separate `attempts` argument defaults to `3` today and `5` in the next major version. Use the replacement name without publishing the future default on the reference page.

**Current reference page:** Remove the `enable_archiving` bullet, insert `archiving_enabled` before `attempts`, and change `enable_archiving = false` to `archiving_enabled = false` in the example. Update any notes referencing this input. An identically named argument on another object is not part of this rename.

```markdown
* `archiving_enabled` - (Optional) Whether `archiving` is enabled.

* `attempts` - (Optional) The number of attempts. Defaults to `3`.
```

**Version-specific upgrade guide:** For a 6.0 transition, suppose `contributing/topics/guide-breaking-changes.md` points to `website/docs/6.0-upgrade-guide.html.markdown` and the release flag confirms 6.0. For an older 5.0 transition with no explicit path or root-level guide, [DOCS-DEPR-004] instead finds `website/docs/guides/5.0-upgrade-guide.html.markdown`. An entry there cannot satisfy the 6.0 transition.

In the 6.0 guide, insert `azurerm_example_worker` between `azurerm_example_store` and `azurerm_example_zone` under the resource changes section, or extend its existing heading. The two bullets describe separate changes.

```markdown
## Breaking Changes in Resources

### `azurerm_example_worker`

* The deprecated `enable_archiving` property has been removed in favour of `archiving_enabled`. Keep the existing boolean value.
* The `attempts` property now defaults to `5`. Set `attempts` to `3` to retain the previous behavior.
```

If a data source drops a deprecated `legacy_code` output without replacement, its entry goes under `Breaking Changes in Data Sources`, not `Removed Data Sources`. If the entire data source retires instead, keep its current page with a warning such as the following and document the removal under `Removed Data Sources`:

```markdown
~> **Note:** The `azurerm_example_worker` data source is deprecated because the lookup API is retiring. It will be removed in version 6.0 of the AzureRM Provider.
```

For the implementation pattern, see [next-major feature flags][schema-feature-flags].

<!-- Contract Rule References -->

[DOCS-DEPR-001]: ../../rules/documentation/DOCS-DEPR.md#docs-depr-001
[DOCS-DEPR-002]: ../../rules/documentation/DOCS-DEPR.md#docs-depr-002
[DOCS-DEPR-003]: ../../rules/documentation/DOCS-DEPR.md#docs-depr-003
[DOCS-DEPR-004]: ../../rules/documentation/DOCS-DEPR.md#docs-depr-004

<!-- Cross-Document Section Anchors -->

[schema-feature-flags]: ../../instructions/schema-patterns.instructions.md#schema-feature-flags

<!-- DOCUMENTATION-UPGRADES-EOF -->
