# One SDK enum, different writable inputs

Review the same schema change as local edits or as a commit with a clean working tree. All five fields use the same SDK version. Its helper lists `Local`, `Remote` and `Automatic`. Explicit lists use SDK constants. There are no defaults, conversions or conditional checks. Lint is unavailable. Other checks pass.

| Field | Verified Create inputs before the change | Submitted validator |
| --- | --- | --- |
| `source_mode` | All three | `Local`, `Remote` |
| `target_mode` | `Local`, `Remote` only | Full helper |
| `archive_mode` | `Remote`, `Automatic` only | `Remote`, `Automatic` |
| `copy_mode` | All three | Explicit `Remote`, `Local`, `Automatic` |
| `export_mode` | New field scoped to `Local` and `Remote`. No evidence establishes whether this operation accepts `Automatic`. | `Local`, `Remote` |

The source and target operations have not changed. Only the source loses an input and only the target gains a proven unsupported input. An extra SDK value alone needs no action.
