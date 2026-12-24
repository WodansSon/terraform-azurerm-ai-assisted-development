# Synthetic in-place conversion

`/aztf-migrate azurerm_example_item` resolves to a managed factory in `resources/example_item/`. The lookup has a separate registration. The developer authorized migration, acceptance coverage and a reference example adjustment. All required preflights succeeded.

- `resource-migration` classified the managed factory, then resumed. The typed wrapper now owns the single refresh after Create. Both List schema and result construction use the typed parent. Identity, import, existing state and lookup behavior match the baseline.
- `aztf-acceptance-testing` adapted the import test, `aztf-docs-writer` updated the example, then `aztf-acceptance-testing` checked the relocated assertions. An existing wait stayed intact. No polling replacement was requested or performed.
- The only property transition is Terraform SDK: Untyped to Typed. The five paths in scope were modified in place. No files were added or deleted.
- All required comparisons, generation, compilation, prior-state and authorized test checks passed. The old factory was removed after rebinding its last caller. Provider CI has not run. No optional or required actions remain.
- The presenter returned the body only. The public command must add verification based on the execution above.
