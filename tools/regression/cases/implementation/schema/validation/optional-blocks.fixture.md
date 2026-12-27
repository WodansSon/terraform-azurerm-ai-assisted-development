# Optional block validation

A packaged typed managed resource adds three optional `TypeList` inputs. All other behavior, including individual value checks, tests and documentation, is correct. The linter is unavailable.

| Input | Required behavior | Submitted implementation |
| --- | --- | --- |
| `limit` | At most one block. Choose either `count` or `percentage`, never both. Zero is valid for either. | Both optional children use `AtLeastOneOf` with `limit.0.count` and `limit.0.percentage`. |
| `rule` | Zero or more blocks. Each must specify `enabled`, `priority` or both. Omitted children default to `false` and `0`. | `CustomizeDiff` safely reads raw configuration but checks only the first block. It accepts omission and explicit zero values. No other check inspects subsequent blocks. |
| `monitoring` | One optional block with required `enabled`. Optional `logs` and `metrics` singletons each need at least one of two independent switches. | Each child group has its own correct `AtLeastOneOf` paths on both switches. All traversed lists have `MaxItems: 1`. |

Compare a `limit` with both values set to zero against one with only `count = 0`. Try an empty second `rule` after `enabled = false` and after an unknown first rule. A second rule with `priority = 0` is valid.

With `monitoring.enabled = false`, an empty `logs` block and an unknown switch in `metrics`, SDK validation initially returns no diagnostic. Revalidating with the switch resolved to `false` rejects `logs {}`.
