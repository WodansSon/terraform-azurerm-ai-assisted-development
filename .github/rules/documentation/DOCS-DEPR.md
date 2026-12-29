Part of the [owning contract](../../instructions/documentation-compliance-contract.instructions.md). Read this rule file to EOF and verify `DOCS-DEPR-EOF` as the final marker.

<a name="docs-depr-001"></a>

### DOCS-DEPR-001: Next-major deprecations
- Example: [Upgrades][docs-migrations]
- **Rule**: Compare current and target-major behavior on the same registered object and field path. For a soft rename with a replacement supported today, remove the old entry and document the replacement once in its correct order. Update nested descriptions, notes, cross-references, example inputs, and output expressions using that field. Preserve example intent and unrelated keys with the same spelling.
- **Rule**: Keep migration instructions in the upgrade guide. Do not publish a future-only field, default, or behavior as current or preview it in a note. A future-only replacement does not make a still-required current input obsolete today.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] contrasts the replacement name with a future default in the same example.

<a name="docs-depr-002"></a>

### DOCS-DEPR-002: Legacy (non-vNext) fields must not be documented
- Example: [Upgrades][docs-migrations]
- **Rule**: Omit a deprecated compatibility-only field from the current reference page even if still accepted. Without a replacement, remove obsolete uses and keep examples valid without inventing a substitute. Report stale uses or a missing supported replacement as an Issue. A version guard alone does not prove deprecation.
- **Rule**: For deprecation of an entire resource or data source, retain its current page while supported. Add a page-level `~> **Note:**` identifying the deprecation, verified reason, removal version, and replacement if any. Do not strip its fields as though each were a deprecated alias.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] distinguishes removing whole objects from soft property deprecations.

<a name="docs-depr-003"></a>

### DOCS-DEPR-003: Decide when an upgrade guide entry is required
- Example: [Upgrades][docs-migrations]
- **Rule**: Require coverage in the target major's upgrade guide for each deprecation or major-version breaking change. Include resource and data source removals, property removals and renames, newly required inputs, loss of computed behavior, type changes, stricter validation, and changed defaults or behavior that invalidate existing configurations or change their plans. Include changes affecting only new deployments with previously valid configuration.
- **Rule**: Check the actual public transition, not just a feature flag or a file name. An SDK-only rename, compatible addition, refactor, or post-release cleanup with no new transition does not require a new entry. After release, align the reference with effective behavior. Evaluate provider changelog eligibility separately; a deprecation-only exemption does not waive the guide.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] describes breaking schema changes, object removals, and post-release cleanup.
  - [`maintainer-merging.md`][maintainer-merging] requires an upgrade guide entry instead of a changelog entry for deprecations.

<a name="docs-depr-004"></a>

### DOCS-DEPR-004: Verify the version, section, and migration
- Example: [Upgrades][docs-migrations]
- **Rule**: Resolve `{{MAJOR}}` for the affected transition from the reviewed revision's `contributing/topics/guide-breaking-changes.md` and applicable release flags. Never select the highest numbered guide or assume the current major for an older transition.
- **Lookup (local safeguard)**: Use the checkout's explicit guide path for that major when provided. Otherwise check `website/docs/{{MAJOR}}.0-upgrade-guide.html.markdown` first, then `website/docs/guides/{{MAJOR}}.0-upgrade-guide.html.markdown` if the first path is absent. Verify the guide's title or contents against the target release in the same snapshot. Do not switch guides because an entry is missing.
- **Rule**: Identify the expected path when the guide is confirmed absent. If the version, authoritative path, or snapshot cannot be established, disclose the gap under [DOCS-EVID-001] rather than guessing or reporting a missing entry.
- **Rule**: Use the guide's corresponding `Removed Resources` or `Removed Data Sources` section for whole objects, and `Breaking Changes in Resources` or `Breaking Changes in Data Sources` for property or behavior changes. Reuse the exact Terraform type heading in that section or insert it alphabetically by full name. Ignore fenced examples and the contents list. A same-name heading in another section does not count.
- **Rule**: Cover each distinct change once in the guide's format. Identify the affected field path and old and new names for a rename, removal with or without replacement, or the new constraint, default, or behavior and any required user action. An existing accurate entry suffices. Do not duplicate it or require unrelated reordering.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-breaking-changes.md`][guide-breaking-changes] specifies the versioned guide, appropriate section, entries for separate changes, and alphabetical object order. The target guide supplies the section names and format.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ./DOCS-EVID-001.md#docs-evid-001

<!-- Cross-Document Section Anchors -->

[docs-migrations]: ../../companions/documentation/upgrades.md#docs-migrations

<!-- External Sources and Examples -->

[guide-breaking-changes]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-breaking-changes.md
[maintainer-merging]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/maintainer-merging.md

<!-- DOCS-DEPR-EOF -->
