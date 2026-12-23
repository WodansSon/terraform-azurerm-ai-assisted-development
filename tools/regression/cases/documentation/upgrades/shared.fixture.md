# Reference ordering and migration companions

Use only the named variant. All paths are relative to the synthetic provider checkout. Unshown content is compliant. Contributor guidance and the release flag identify the transition from 5.x to 6.0. Except in the committed variant, the guidance names `website/docs/6.0-upgrade-guide.html.markdown`. There is also a completed 5.0 guide.

## Writer

Update the following resource pages and migration guidance together. The ID paths show exactly which arguments the registered Create methods use. All three resources have configurable `location`.

- `azurerm_example_parent`: `resourceGroups/{resource_group_name}/parents/{name}`. The current order is `location`, `name`, `resource_group_name`.
- `azurerm_example_binding`: `{parent_resource_id}/bindings/{binding_key}`. The page lists `location`, `binding_key`, `parent_resource_id`, `resource_group_name`, `capacity`. The parent ID includes the binding's Resource Group. The separate required `resource_group_name` identifies a related object only. `capacity` is also required. A Go model member has changed spelling without changing any Terraform key.
- `azurerm_example_worker`: `resourceGroups/{resource_group_name}/parents/{parent_name}/workers/{name}`. The current order is `name`, `parent_name`, `resource_group_name`, `location`, `capacity`, `attempts`, `enable_archiving`, `tags`, `zone`. Only `capacity` is required after `location`. The worker example sets `enable_archiving = false`; a conditional note references this input. An auxiliary object in the example independently uses `enable_archiving` and has not changed.

For the worker, `archiving_enabled` is supported now. `enable_archiving` is a deprecated compatibility alias dropped in 6.0. The separate `attempts` default changes from `3` to `5` only in 6.0. The resource changes section contains `azurerm_example_store` and `azurerm_example_zone` in that order. The only worker heading is in the data source section.

## Standalone

Audit `website/docs/d/example_worker.html.markdown`. In `internal/services/example/resources/example_worker/data_source.go`, `Read` uses `resourceGroups/{resource_group_name}/parents/{parent_name}/workers/{name}`. Those three inputs are required. The page lists `name`, `parent_name`, `resource_group_name`. Top-level exports are `id`, `details`, `location`. The `details` subsection lists `address`, `id`, `zone`. These are the exact computed fields in `Schema`. There are no other constraints.

`Schema` also exposes the deprecated `legacy_code` output only before 6.0, without replacement. The page correctly omits it. The 6.0 guide covers a separate removal of the same field on the resource under `Breaking Changes in Resources`. Under `Breaking Changes in Data Sources`, an existing `azurerm_example_worker` heading contains a different change.

## Local

The staged diff updates the parent reference and 6.0 guide. In the index:

- The parent reference groups `name`, `resource_group_name`, and `location` correctly. The optional `settings` block lists required `capacity`, then optional `zone`, `tags`. The exported `details` subsection lists `id`, `address`, `zone`. All field names and requiredness match the registered schema.
- The staged guide adds `azurerm_example_worker` after `azurerm_example_zone` in `Breaking Changes in Resources`. Its entry correctly records the worker rename but not the separate future default described in the writer variant. The worker reference already uses the replacement and current default.
- A deprecated data source `azurerm_example_archive` with no replacement is retiring entirely. Its current page has the correct page-level warning. The guide puts its removal under `Breaking Changes in Data Sources` instead of `Removed Data Sources`.

There are no unstaged or untracked changes. The provider changes are in earlier commits.

## Committed

In this revision the contributor guide does not specify a path. The 6.0 guide exists only under `website/docs/guides/`, with filename `6.0-upgrade-guide.html.markdown` and title `6.0 Upgrade Guide`. A draft `website/docs/7.0-upgrade-guide.html.markdown` contains both worker changes.

The entire PR changes `internal/services/example/resources/example_worker/r_schema.go` only. It introduces the worker rename and next-major default from the writer variant. Tests already cover both modes. The committed worker page lists and demonstrates only `enable_archiving` and correctly states `attempts` defaults to `3`. The target guide contains no worker entry in any section, only a fenced sample. The 5.0 guide mentions both spellings. Both missing companion edits exist only in the working tree. The unrelated binding model rename is not in the PR. The provider linter driver is not built. Evaluate only documentation obligations for this fixture.
