---
applyTo: ".changelog/*.hcl"
description: "Worked examples and contributor commands for AzureRM provider changelog entries."
---

# Writing AzureRM Provider Changelog Entries

This guide is a companion to the [provider changelog contract](./provider-changelog-compliance-contract.instructions.md). That contract governs eligibility, filenames, and validity. The examples illustrate the format; they are not a catalog of approved types.

When selected, read this guide to EOF and verify `PROVIDER-CHANGELOG-EOF` as the final marker. Stop if either check fails.

<a name="changelog-eligibility"></a>

## Deciding whether an entry is needed

| Change set | Source-branch action |
| --- | --- |
| Add a unit test for an existing boundary, repair an acceptance assertion, or update only the test runner | No entry. The provider behavior is unchanged. |
| Fix the provider's handling of the boundary, with or without a regression test | Add an entry for the fix, not the test. |
| Add a configurable property and update its documentation | Add an entry for the new property. |
| Correct documentation or move code without changing behavior | No entry. |
| Deprecate a field without another user-facing change | Write the next major upgrade guide entry instead. |
| A test-only change also supplies an entry with an unknown type | No entry was required, but the submitted block is invalid. |

## One PR file with several entries

Suppose a PR adds a `size` property and fixes two distinct bugs. Its numbered HCL file could look like this:

```hcl
change "new-property" {
  body = "`azurerm_example_widget` - add support for the `size` property"
}

change "resource-fix" {
  body = "`azurerm_example_widget` - fix a timeout when deleting the resource"
}

change "resource-fix" {
  body = "`azurerm_example_widget` - preserve the configured name during refresh"
}
```

With these types in the provider catalog, the first block becomes an enhancement and the other two become separate bug-fix bullets. There is no `kind` wrapper in the PR file. Here `new-property` is the type; `enhancement` is its group, not a substitute label.

## Match the catalog and the wording

For a new resource and an unrelated addition to an existing one, check each type in the checkout's `.changeloggy.hcl`. With the corresponding formats, keep the required title on the first block and use lowercase change wording and a serial comma on the second:

```hcl
change "new-resource" {
  body = "**New Resource**: `azurerm_example_item`"
}

change "new-property" {
  body = "`azurerm_example_widget` - add support for the `height`, `width`, and `depth` properties"
}
```

Do not shorten the names to `azurerm_example_*`.

## Finding a type and adding an entry

In the provider checkout, `make changelog-types` lists that revision's types. For the property change above, a contributor preparing an entry before opening a PR could run:

```sh
make changelog TYPE=new-property BODY='`azurerm_example_widget` - add support for the `size` property'
```

This writes to `.changelog/0.hcl`. With a known PR number, passing `PR={{PR_NUMBER}}` selects the numbered file instead. For an existing placeholder, rename it rather than creating a second copy.

<!-- PROVIDER-CHANGELOG-EOF -->
