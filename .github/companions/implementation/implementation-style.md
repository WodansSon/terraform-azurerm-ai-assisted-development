# Go standards, file organization and headers

This companion illustrates the [implementation contract](../../contracts/implementation.md).

When selected, read this guide to EOF and verify `IMPLEMENTATION-STYLE-EOF` as the final marker. Stop if either check fails.

## Coding Standards

### Naming Conventions

#### Package Names
- Use the resource directory's name (including underscores) for the declaring package. Acceptance tests use the corresponding external `_test` package.

#### Function Names
- **Exported functions**: PascalCase (e.g., `CreateResource`, `ValidateInput`)
- **Unexported functions**: camelCase (e.g., `parseResourceID`, `buildParameters`)

**Typed Resource Implementation:**
- **Resource struct methods**: Use receiver methods on struct types
  - Example: `(r Resource) Create()` in the resource package
- **Model structs**: Use PascalCase with descriptive suffixes
  - Examples: `ServiceNameModel`, `ServiceNameDataSourceModel`

**UnTyped Resource Implementation:**
- **Resource CRUD functions**: `resource[ResourceType][Operation]`
  - Examples: `resourceVirtualMachineCreate`, `resourceStorageAccountRead`
- **Data source functions**: `dataSource[ResourceType]`
  - Examples: `dataSourceVirtualMachine`, `dataSourceResourceGroup`

#### Variable Names
- **Exported variables**: PascalCase
- **Unexported variables**: camelCase
- **Constants**: PascalCase for exported, camelCase for unexported
- **Acronyms**: Keep uppercase (e.g., `resourceGroupID`, `vmSSH`, `apiURL`)

### Error Handling Standards

#### Typed Resource Error Patterns

See the [typed Read error example][errors-typed] for a missing object or failed lookup and the [typed Create example][impl-typed-crud] for model decoding and the overwrite-aware import check.

#### UnTyped Error Patterns

The [untyped Read example][errors-untyped] handles a missing target before returning other lookup failures. It emits the removal diagnostic itself, unlike the typed helper.

#### Common Error Standards (Both Approaches)

Apply [IMPL-ERR-001] to [static messages, formatted values and underlying errors][errors-wrapping]. For an ID parser that already explains the failure, see [Parsing Error Context][errors-parsing] under [IMPL-ERR-002].

### File Organization

#### Directory Structure
- **Resources, data source and list companions, and tests**: See the [resource package][impl-typed-resource]; do not infer the owning resource from a basename such as `r_read.go` or `resource_test.go`.
- **Validation files**: See [validator placement][schema-validation] for when to use `internal/services/[service]/validate/`.
- **Utility files**: Check for an existing service helper before extracting a new one. For resource-package helpers, see [helper ownership][impl-helpers].
- **Registration**: Each service has a `registration.go` file

#### File Naming
- Use snake_case for file names
- Keep files focused on single responsibility
- Aim for files under 1000 lines when possible
- Separate complex logic into utility functions

---

## Coding Style

<a name="impl-copyright"></a>

### Copyright Header

Under [IMPL-CODE-003], the [example configuration][header-config] gives a new `item.go` or `item_test.go` this header:

```go
// Copyright IBM Corp. 2014, 2026
// SPDX-License-Identifier: MPL-2.0
```

The same content uses `# ` in a [Terraform file][header-tf], HCL, PowerShell, Python or YAML. In a [shell script][header-shell], keep the interpreter line first:

```sh
#!/bin/bash
# Copyright IBM Corp. 2014, 2026
# SPDX-License-Identifier: MPL-2.0
```

An [existing XML file][header-xml] uses a different comment form. Keep its `2025` header because the full text matches `header.license.pattern`:

```xml
<!--
 Copyright IBM Corp. 2014, 2025
 SPDX-License-Identifier: MPL-2.0
-->
```

| Change in this checkout | Authoring and review outcome |
| --- | --- |
| A new `item_test.go` and its neighbor `item_gen.go` have no header. | Add the Go header to `item_test.go` only. `**/*_gen.go` excludes the neighbor. In review, name `item_test.go` and recommend `make copyright-fix`, then `make copyright`. |
| `examples/item/main.tf` changes the SPDX identifier to `MPL-2.X` but keeps a valid 2025 copyright line. | Restore `# SPDX-License-Identifier: MPL-2.0` and verify with `make copyright`. A working-tree repair does not clear a committed violation. |
| A script moves from an excluded directory to a covered path without changing its contents. | Check the destination and add the missing header below the shebang. In contrast, an unrelated edit to a file already missing a required header does not introduce the omission. |
| An excluded workflow already has a header. A function example under `documentation/examples/` has none. | Leave the workflow header alone. Keep the function input header-free under [DOCS-FUNC-004], not simply because it is excluded. |

Check the revision first. For example, `.changelog/*.hcl` was covered [before the exclusion][header-before] but not in the configuration above. Before license-eye, [this revision's Go guide][header-legacy] specified `2025` when adding or updating a header, not the [scanner's `2023`][header-scanner] or the later template's `2026`.

### Code Formatting (gofmt/gofumpt Enforced)
- **gofmt**: All Go code must be formatted with `gofmt` (automatically handled by most editors)
- **gofumpt**: Use `gofumpt` for stricter formatting that enforces additional style rules beyond gofmt
- **Imports**: The provider's `make goimports` target runs both `goimports` and `gci`; standalone `goimports` can preserve incorrect groups. See [Import Management Pattern][impl-import].
- **Indentation**: Use tabs (Go standard, handled by gofmt/gofumpt)
- **Line Length**: Aim for 120 characters max, break longer lines sensibly

### Basic Go Naming Conventions

#### Basic Rules
- **Exported identifiers**: Use PascalCase (e.g., `CreateResource`, `ValidateInput`)
- **Unexported identifiers**: Use camelCase (e.g., `parseResourceID`, `buildParameters`)
- **Acronyms**: Keep as uppercase (e.g., `resourceGroupID`, `vmSSH`, `apiURL`)
- **Interface names**: Often end with 'er' (e.g., `ResourceProvider`, `Validator`)

### Variable Assignment Standards

#### Simplified Variable Assignment Pattern

**PREFERRED - Direct Assignment:**
```go
name := d.Get("name").(string)
enabled := d.Get("enabled").(bool)
```

**FORBIDDEN - Unnecessary Variable Assignment:**
```go
nameFromConfig := d.Get("name").(string)
name := nameFromConfig
```

### Comment Guidelines

#### Minimal Comment Standards

Use the [worked comment checks][clarity-comments] under [IMPL-CODE-001] to distinguish required explanations from discretionary context and routine narration.

---

<!-- Contract Rule References -->

[DOCS-FUNC-004]: ../../rules/documentation/DOCS-FUNC.md#docs-func-004
[IMPL-CODE-001]: ../../rules/implementation/IMPL-CODE-001.md#impl-code-001
[IMPL-CODE-003]: ../../rules/implementation/IMPL-CODE-003.md#impl-code-003
[IMPL-ERR-001]: ../../rules/implementation/IMPL-ERR-001.md#impl-err-001
[IMPL-ERR-002]: ../../rules/implementation/IMPL-ERR-002.md#impl-err-002

<!-- Cross-Document Section Anchors -->

[clarity-comments]: ./code-clarity-enforcement.md#clarity-comments
[errors-parsing]: ./error-patterns.md#errors-parsing
[errors-typed]: ./error-patterns.md#errors-typed
[errors-untyped]: ./error-patterns.md#errors-untyped
[errors-wrapping]: ./error-patterns.md#errors-wrapping
[impl-helpers]: ./implementation-guide.md#impl-helpers
[impl-import]: ./implementation-import.md#impl-import
[impl-typed-crud]: ./implementation-crud.md#impl-typed-crud
[impl-typed-resource]: ./implementation-guide.md#impl-typed-resource
[schema-validation]: ./schema-validation.md#schema-validation

<!-- External Sources and Examples -->

[header-before]: https://github.com/hashicorp/terraform-provider-azurerm/blob/2abff3524acbf3b0dfd3486bdaf9744ea26403d8/.licenserc.yaml#L19-L43
[header-config]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/.licenserc.yaml#L9-L45
[header-legacy]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a70a3295d24365a6548bebcf993d066a445142ca/contributing/topics/best-practices.md#L351-L358
[header-scanner]: https://github.com/hashicorp/terraform-provider-azurerm/blob/a70a3295d24365a6548bebcf993d066a445142ca/.copywrite.hcl#L1-L16
[header-shell]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/examples/virtual-machines/virtual_machine/2-vms-loadbalancer-lbrules/deploy.ci.sh#L1-L5
[header-tf]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/examples/api-management/main.tf#L1-L4
[header-xml]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/examples/virtual-machines/virtual_machine/provisioners/windows/files/FirstLogonCommands.xml#L1-L4

<!-- IMPLEMENTATION-STYLE-EOF -->
