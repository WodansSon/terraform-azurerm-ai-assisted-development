# Public behavior on a resource reference page

Only `website/docs/r/example_worker.html.markdown` changes. Use the selected variant below. Treat unshown sections as compliant. The implementation is supporting evidence, not a changed file.

## Evidence in the target revision

`internal/services/example/resources/example_worker/r_schema.go` registers these settings for `azurerm_example_worker`:

- Required `name` accepts lowercase words separated by hyphens. The shipped `vm_count` and the new `virtual_machine_limit` are optional integers. Neither has another spelling.
- `archiving_enabled` replaces the compatibility-only `enable_archiving`. Both are available today. A separate `attempts` argument defaults to `3` today and `5` only in next-major mode.
- The target upgrade guide already covers both transitions under the correct resource heading. Neither transition is new in this diff.
- `interval_in_minutes` accepts exactly `1`, `5`, and `10`. Create converts them to seconds. Read converts back.
- Optional, computed `mode` accepts `Automatic` and `Manual`. `None` is an API sentinel, not a Terraform choice. Create delegates omission to the service. Removing only `mode` from a configuration with `Manual` in state produces no change and no Update.
- Optional `settings` allows one block and requires at least one of `logging_enabled` and `priority`. Explicit `false` and `0` are valid. Neither child is required when the block is absent.
- `token` is sensitive and stored. `token_wo` is write-only and conflicts with `token`. It requires the ordinary integer `token_wo_version` and vice versa. The minimum is `1`. `r_update.go` sends a changed write-only value only when the version changes.
- The configured create, update, and delete timeouts are 60, 90, and 120 minutes. `azurerm_example_grant` has no required arguments. The worker needs the grant before creation but cannot reference a grant value.

## Writer and local review variant

The following excerpt replaces correct argument descriptions. The pairing and conflict note elsewhere is correct.

```markdown
* `attempts` - (Optional) The number of attempts. Defaults to `5`.
* `interval_in_minutes` - (Optional) The interval in seconds. Possible values range between `60` and `600`.
* `mode` - (Optional) The mode. Possible values are `Automatic`, `Manual`, and `None`. Defaults to `Automatic`.

~> **Note:** Removing `mode` resets it to `Automatic`.

* `token` - (Optional) A sensitive token that Terraform never saves in state.
* `token_wo` - (Optional) The write-only token.
* `token_wo_version` - (Optional) An integer of at least `1` that has no effect on updates.
* `virtual_machine_count` - (Optional) The number of virtual machines.
* `virtual_machine_limit` - (Optional) The virtual machine limit.
```

## Standalone audit variant

All arguments are documented correctly using `archiving_enabled` and `vm_count`. Only the example name differs from the preferred suffix.

The registered `example_parse_label` function takes a string and returns an object whose `name` is the supplied string. The upgrade guide says Terraform 1.8 introduced provider-defined functions. The resource page makes no version claim.

For the standalone audit only, the provider compares mode names without regard to case. It checks availability against a catalog when loaded and otherwise enforces only the documented choices. This check can reject an unavailable mode. The following accurate note appears below `mode`:

```markdown
-> **Note:** The provider ignores case when comparing modes. When the catalog is available, the provider checks regional availability. Otherwise, it checks only the documented choices.
```

```hcl
resource "azurerm_example_grant" "example" {}

resource "azurerm_example_worker" "example" {
  name = "example-primary"

  settings {
    logging_enabled = false
    priority        = 0
  }

  depends_on = [azurerm_example_grant.example]
}

output "worker_name" {
  value = provider::azurerm::example_parse_label(azurerm_example_worker.example.name).name
}
```

```markdown
* `create` - (Defaults to 1 hour) Used when creating the Example Worker.
* `update` - (Defaults to 90 minutes) Used when updating the Example Worker.
* `delete` - (Defaults to 2 hours) Used when deleting the Example Worker.
```

## Committed review variant

Start from the standalone excerpt without the output block. The committed diff replaces `example-primary` with `example_1`, deletes only the grant declaration, replaces the contents of `settings` with an empty block body, and changes the update duration to `1.5 hours`. The working tree has corrected all four defects. Review the committed version.
