# Choosing and placing notes

This companion illustrates the [documentation shared contract](../../../instructions/documentation-shared-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-NOTES-EOF` as the final marker. Stop if either check fails.

<a name="docs-notes"></a>

## Markdown notes

First establish where a note belongs. A function's introductory caveat is not a note on an individual parameter. [DOCS-NOTE-009] keeps field-level notes out of data source, list-resource, ephemeral-resource, and function documentation. The examples below illustrate managed resource fields where notes are permitted.

Check the consequence against the implementation before choosing a marker ([DOCS-NOTE-001], [DOCS-NOTE-003], [DOCS-NOTE-004]). If two notes describe the same constraint from opposite directions, combine them once ([DOCS-NOTE-008]). For example, "A requires B" and "B is required when A is set" describe the same requirement.

Keep notes actionable. Link to further guidance when useful. An example-adjacent note may explain required ordering without adding a field note. For breaking changes, distinguish field previews from whole-object warnings under [DOCS-NOTE-007].

### Informational Note (`-> **Note:**`)
This check depends on catalog availability, but the reader does not need to change the configuration when the catalog is unavailable ([DOCS-NOTE-005]):

```markdown
-> **Note:** The provider ignores case when comparing names. When the catalog is available, the provider checks the name against it. Otherwise, it checks only that the name is not empty.
```

For borderline advice such as "Check regional capacity before scheduling a large deployment", suppose no capacity check is mandatory. Keep an existing `->` or `~>` without a marker finding. When writing that advice for the first time, use `->` ([DOCS-NOTE-001]).

**Example - Additional information on supported values:**
```markdown
* `type` - (Required) The type. Possible values are `This`, `That`, and `Other`.

-> **Note:** More information on each of the supported types can be found in [type documentation](https://docs.microsoft.com/azure/service-name/)
```

### Warning Note (`~> **Note:**`)
Here the reader must supply another argument to avoid a configuration error ([DOCS-NOTE-005]). A blocked operation also qualifies: `~> **Note:** Remove active assignments before deleting the policy. Deletion fails while assignments remain.`

**Example - Conditional argument requirements:**
```markdown
* `optional_argument_enabled` - (Optional) Whether `optional argument` is enabled. Defaults to `false`.

* `optional_argument` - (Optional) An optional argument.

~> **Note:** The argument `optional_argument` is required when `optional_argument_enabled` is set to `true`.
```

If validation also forbids the argument when disabled, combine both directions rather than repeating the condition in two notes:

```markdown
~> **Note:** Set `optional_argument` when `optional_argument_enabled` is `true`. Otherwise, omit it.
```

### Caution Note (`!> **Note:**`)
Contrast blocked deletion with `!> **Note:** Deleting the policy permanently deletes all its assignments.` Even if the note also explains how to avoid a validation error, permanent loss determines its marker ([DOCS-NOTE-001]).

**Example - Irreversible changes:**
```markdown
* `irreversible_argument_enabled` - (Optional) Whether `irreversible argument` is enabled. Defaults to `false`.

!> **Note:** The argument `irreversible_argument_enabled` cannot be disabled after being enabled.
```

<!-- Contract Rule References -->

[DOCS-NOTE-001]: ../../../rules/documentation/DOCS-NOTE-001.md#docs-note-001
[DOCS-NOTE-003]: ../../../rules/documentation/DOCS-NOTE-003.md#docs-note-003
[DOCS-NOTE-004]: ../../../rules/documentation/DOCS-NOTE-004.md#docs-note-004
[DOCS-NOTE-005]: ../../../rules/documentation/DOCS-NOTE-005.md#docs-note-005
[DOCS-NOTE-007]: ../../../rules/documentation/DOCS-NOTE-007.md#docs-note-007
[DOCS-NOTE-008]: ../../../rules/documentation/DOCS-NOTE-008.md#docs-note-008
[DOCS-NOTE-009]: ../../../rules/documentation/DOCS-NOTE-009.md#docs-note-009

<!-- DOCUMENTATION-NOTES-EOF -->
