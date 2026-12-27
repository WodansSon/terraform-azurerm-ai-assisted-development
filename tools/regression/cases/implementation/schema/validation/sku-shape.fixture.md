# SKU configuration by independent input

Each row is a separate registered typed resource under `internal/services/example/resources/`. The change affects `r_schema.go` in each package. Compare the proposed public paths with the verified request mappings. No breaking change is approved. Other checks are satisfied. The review linter is unavailable.

| Package | Proposed schema | Evidence |
| --- | --- | --- |
| `plan` | New `sku_name` string and computed `sku_family` | Users choose a plan. The family comes only from Read. A sibling uses `sku_name`. |
| `wrapped` | New singleton `sku` with just `name` | Users choose one name. The SDK requires an object, but no additional inputs are confirmed. |
| `pool` | New `sku_name` and `capacity` arguments | Name and capacity independently set the same SKU. Capacity defaults to 1 but users can select 1 through 10. |
| `fixed` | New required `sku` restricted to `Standard` | Only `Standard` works. The provider must send it as both name and tier. There is no user choice. |
| `moved` | Replaces shipped `sku_name` with `sku` during extraction | Existing configurations require `sku_name`. The API and accepted values are unchanged. |
| `scalar` | New `sku` string | A single plan determines both SDK name and tier. |
| `grouped` | New singleton `sku` with required `name` and optional `capacity` | Both are independently configurable. |
| `extended` | Retains shipped `sku` string and adds optional `capacity` | The documented compatibility constraint is verified: changing the string to a block rejects existing configurations. Omitted capacity preserves existing behaviour. |
| `unknown` | Two computed SKU outputs | The SDK exposes two members. No evidence establishes a writable input. |

For authoring, correct only the noncompliant proposals. For local and committed reviews, assess the same proposals without treating a lint result or matching prefix as proof.
