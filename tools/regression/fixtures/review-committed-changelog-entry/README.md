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
