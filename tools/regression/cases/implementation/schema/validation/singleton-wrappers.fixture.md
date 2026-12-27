# Singleton wrappers and independent settings

An existing packaged typed resource adds settings in `internal/services/example/resources/item/r_schema.go`. The table describes the submitted schema and the verified requirements. Each singleton is an optional `TypeList` with `MaxItems: 1`. Omission of a lone switch has the same effect as `false`.

| Path | Submitted change | Evidence |
| --- | --- | --- |
| `storage.compression` | New singleton with just a required `enabled` Boolean. The author wants room for possible future settings. | `storage` already has several inputs. The service team has not confirmed any additional compression settings. The API requires a compression object. |
| `delivery` | New singleton with just a required `enabled` Boolean. No schema comment. | The service team confirmed a delivery schedule will join the switch. No date was given. |
| `retention` | New singleton with just a required `days` integer. Inline comment: `// The service team confirmed that retention mode will join days in this block.` | The service team confirmed that addition. |
| `filter_rule` | New direct list of up to three rules. No parent switch. | The service enables filtering exactly when rules exist. Two ordered entries must survive. |
| `inspection_rule` | New direct list with no way to disable inspection and retain the rules. | Users must be able to keep the same two rules with inspection either on or off. The intended `inspection` block has an independent `enabled` switch and repeated `rule` children. |
| `logging` | Existing singleton with one child `enabled`, moved unchanged into a schema helper. | Existing configurations and state use `logging.0.enabled`. No breaking change is planned. |

All other checks are satisfied. For both reviews the linter is unavailable.
