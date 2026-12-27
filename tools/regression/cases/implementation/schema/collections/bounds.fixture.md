# Collection bounds on inputs, outputs and prior state

Use the verified constraints to author the schema. For either review, evaluate the submitted declarations independently in the selected change set. The typed resource and lookup use the Plugin SDK. All lists preserve order, blocks have required children, and other checks pass. Lint is unavailable.

| Field | Verified constraint | Submitted declaration |
| --- | --- | --- |
| `names` | Required list of strings, one to twenty inclusive | `Required: true`, `MaxItems: 20` |
| `pair` | Optional list of strings, exactly two when configured; an explicit empty list is invalid | `Optional: true`, `MinItems: 2`, `MaxItems: 3` |
| `steps` | Optional repeated block, two or more if present | `Optional: true`, `MinItems: 2` |
| `settings` | Optional singleton block | `Optional: true`, `MaxItems: 1` |
| `aliases` | Optional list, empty allowed, no upper limit established | `Optional: true`, no bounds |
| `reported_names` | Computed-only lookup result | `Computed: true`, `MaxItems: 20` |

Terraform Core reports a minimum of zero for `steps`. The provider accepts omission but rejects a single known block. A state upgrader also declares `names` without bounds, preserving the previous type and element shape. No other validation limits the submitted lists.
