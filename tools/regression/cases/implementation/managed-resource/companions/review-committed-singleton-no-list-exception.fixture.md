# Committed review before a PR exists

The new typed `azurerm_example_settings` manages `parents/{parent}/settings/default`. Its ID parser and CRUD operations use the same fixed suffix. The selected API version has one settings object per parent and only Get can retrieve it. The SDK List returns parent IDs and no settings. No other operation enumerates settings.

Resource Identity works. The branch has no List implementation, query tests or List page. There is no PR description or label evidence. All other checks pass.

## Expected review

- `singleton-no-list-exception-awareness`: one Observation explains why the parent List is inapplicable. Recommend documenting the reason and requesting a HashiCorp exception in the PR. The review is non-blocking.
- `generic-missing-list-resource-issue`: do not demand unsupported companions or infer approval from the implementation.
