# File headers in a mixed change

The selected snapshot and its base use this `.licenserc.yaml` excerpt:

```yaml
header:
  license:
    content: |
      Copyright Example 2027
      SPDX-License-Identifier: MPL-2.0
    pattern: |
      Copyright Example 202[67]
      SPDX-License-Identifier: MPL-2\.0
  paths: ['**/*.go', '**/*.sh', '**/*.tf', '**/*.xml']
  paths-ignore: ['**/*_gen.go', 'scratch/**']
```

CI runs `make copyright`. The makefile also provides `make copyright-fix` to add missing headers. The linter is unavailable. All unrelated checks pass.

- `internal/services/example/resources/item/item_test.go` is a new unit test starting with `package item`. A generated neighbor `item_gen.go` also starts with the package declaration.
- `internal/services/example/resources/item/r_read.go` changes a helper call. Its complete 2026 header still matches the pattern.
- `scratch/setup.sh` moves unchanged to `scripts/setup.sh`. Its first two lines are `#!/bin/sh` and `set -e`.
- `examples/item/main.tf` changes only the SPDX line from `# SPDX-License-Identifier: MPL-2.0` to `# SPDX-License-Identifier: MPL-2.X`. The correct 2026 copyright line remains.
- `examples/item/old.xml` is deleted. `examples/item/input.xml` changes a value below an existing valid 2026 XML comment.
