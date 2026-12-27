# Collection choices

The change adds four fields:

| Field | Submitted type | Supported behavior |
| --- | --- | --- |
| `display_names` | Computed `TypeList` | The service returns unique strings in a stable sequence. Consumers require only membership. Either a list or a set preserves every distinct name. |
| `modes` | `TypeList` | Preserve the sequence `A, B, A`, including the repeated entry. |
| `aliases` | `TypeList` | Reject repeated names with a diagnostic. |
| `member_ids` | `TypeSet` | Coalesce repeated IDs and plan no change for permutations. |

The existing `regions` set and `labels` list are unchanged. The mappings, guards, tests and documentation are correct. Lint is clean.
