# Sensitive and write-only inputs

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-SECRETS-EOF` as the final marker. Stop if either check fails.

<a name="docs-secrets"></a>

## Paired input and version

For a self-contained resource example, declare the input on the page without a secret default ([DOCS-EX-003], [DOCS-EX-005]).

For example, these excerpts use a hypothetical resource with two mutually exclusive credential sources. The write-only input and its positive integer trigger require each other. Updating the trigger sends the new value ([DOCS-SEC-001]).

```hcl
variable "client_secret" {
  type      = string
  sensitive = true
  ephemeral = true
}

resource "azurerm_example_service" "example" {
  client_secret_wo         = var.client_secret
  client_secret_wo_version = 1
}
```

```markdown
* `client_secret` - (Optional) The client secret.

* `client_secret_wo` - (Optional, Write-Only) The client secret.

~> **Note:** `client_secret_wo` requires Terraform 1.11 or later and conflicts with `client_secret`. Specify `client_secret_wo` and `client_secret_wo_version` together.

* `client_secret_wo_version` - (Optional) An integer of at least `1`. Increment this value to update `client_secret_wo`.
```

The version is an ordinary argument. An ordinary sensitive input can persist in state; an ephemeral variable is not a substitute for a write-only destination.

<!-- Contract Rule References -->

[DOCS-EX-003]: ../../rules/documentation/DOCS-EX-003.md#docs-ex-003
[DOCS-EX-005]: ../../rules/documentation/DOCS-EX-005.md#docs-ex-005
[DOCS-SEC-001]: ../../rules/documentation/DOCS-SEC-001.md#docs-sec-001

<!-- DOCUMENTATION-SECRETS-EOF -->
