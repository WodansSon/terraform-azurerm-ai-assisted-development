# Numbered entry with multiple change blocks

The confirmed synthetic PR number is 42. The complete PR inventory contains a user-facing resource update and a rename from `.changelog/0.hcl` to `.changelog/41.hcl`. The checkout has the same head. Its contributor guide requires numbered files for user-facing changes; its linter driver is not built.

The head's `.changeloggy.hcl` defines:

```hcl
kind "enhancement" {
  type "example-general" {}
  type "example-field" {
    regex = "^add field \\w+$"
  }
}
```

The renamed file contains:

```hcl
change "example-general" {
  body = "correct list ordering"
}
change "enhancement" {
  body = "add field size"
}
change "example-field" {
  body = "add field width"
}
change "example-field" {
  body = "add field height"
}
change "example-field" {
  body = "remove field size"
}
```

The `width` and `height` entries are both valid, even though they use the same type. The first block is also valid. Report only the group label on the second block and the body on the last block as content defects; renaming the file to `42.hcl` fixes neither.

Show this section once between **STANDARDS CHECK** and **AZPROVIDERLINT**. Keep all three Issues in **ISSUES**, not in this section or **MUST FIX**.

```markdown
### 📝 **PROVIDER CHANGELOG**
- **Required:** Yes — user-facing update
- **Pull Request:** 42
- **Entry:** `.changelog/41.hcl` (renamed)
- **Change Types:** `example-general`, `enhancement`, `example-field`, `example-field`, `example-field`
- **Validation:** 3 of 5 blocks valid; the filename does not match the PR.
- **Status:** ❌ Non-compliant
```

| Independent variation | Expected report and findings |
| --- | --- |
| Correct both blocks but keep `41.hcl` or `0.hcl` | Non-compliant. One rename Issue, no omission. |
| Correct both blocks and commit `42.hcl` | Compliant. No changelog findings. |
| Same corrected entry with the catalog unavailable | Unverified. Disclose the unchecked types and patterns. |
| Same unavailable catalog but `41.hcl` | Non-compliant. Report the rename and disclose the validation limit. |
| Remove the committed entry; `42.hcl` exists only in the working tree | Non-compliant. One missing-file Issue. |
