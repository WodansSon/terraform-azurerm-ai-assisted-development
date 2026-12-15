---
applyTo: ".changelog/*.hcl"
description: "Worked examples and contributor commands for AzureRM provider changelog entries."
---

# Writing AzureRM Provider Changelog Entries

This guide is a companion to the [provider changelog contract](./provider-changelog-compliance-contract.instructions.md). That contract governs eligibility, filenames, and validity. The examples illustrate the format; they are not a catalog of approved types.

When selected, read this guide to EOF and verify `PROVIDER-CHANGELOG-EOF` as the final marker. Stop if either check fails.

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

## Finding a type and adding an entry

In the provider checkout, `make changelog-types` lists that revision's types. For the property change above, a contributor preparing an entry before opening a PR could run:

```sh
make changelog TYPE=new-property BODY='`azurerm_example_widget` - add support for the `size` property'
```

This writes to `.changelog/0.hcl`. With a known PR number, passing `PR={{PR_NUMBER}}` selects the numbered file instead. For an existing placeholder, rename it rather than creating a second copy.

<!-- PROVIDER-CHANGELOG-EOF -->
