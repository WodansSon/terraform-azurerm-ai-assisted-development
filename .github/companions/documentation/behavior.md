# Public values and state

This companion illustrates the [documentation contract](../../instructions/documentation-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-BEHAVIOR-EOF` as the final marker. Stop if either check fails.

<a name="docs-behavior"></a>

## Tracing public behavior

Start with the registered object and schema path (`DOCS-EVID-002`). Follow the value from configuration to the request, or from the response to the final state write, as needed for the claim. A tagged model and a direct state write can produce the same public shape. Neither a Go slice nor an SDK pointer tells readers how to configure a block.

- **Keys** (`DOCS-ARG-001`): If the schema retains `vm_count` and adds `virtual_machine_limit`, use those exact keys. Write "virtual machine" in prose without inventing `virtual_machine_count`. For an actual rename, see [Deprecation and Breaking Change Documentation][docs-migrations].
- **Units** (`DOCS-ARG-005`): Suppose `interval_in_minutes` accepts `1`, `5`, and `10` and the request converts minutes to seconds. Write "The interval in minutes. Possible values are `1`, `5`, and `10`." Neither `60` to `600` seconds nor a continuous range from `1` to `10` describes the input.
- **Defaults** (`DOCS-ARG-004`): If an optional, computed `mode` inherits a regional setting on creation, do not write "Defaults to `Automatic`" based on one Read. If removing `mode` alone preserves prior state without an update, do not promise a reset. For a collection, check separately whether `[]` clears it.
- **Block presence** (`DOCS-NOTE-002`): Suppose an optional `settings` block requires at least one of `logging_enabled` and `priority`. Omission is valid, `settings {}` is not, and either `logging_enabled = false` or `priority = 0` satisfies that presence check if accepted by the respective validator. A nested default alone does not create `settings`.

<a name="docs-none"></a>

## Omission, explicit disablement and computed results

Use the documented surface's actual schema and Read behavior (`DOCS-ARG-005`, `DOCS-EX-010`, and `DOCS-ATTR-003`), not every value in an SDK enum.

- If the argument accepts only `Automatic` and `Manual` and omission sends `None`, write “Possible values are `Automatic` and `Manual`.” Omit the argument in an example of the default behavior.
- If omission inherits a setting but `None` explicitly disables it, document all three supported choices: “Possible values are `Automatic`, `Manual`, and `None`.”
- A computed-only result can return `None`. Describe what it reports without listing enum choices. For a nested output, verify that the example produces the referenced block and supports the chosen access syntax. A disabled flag alone does not establish whether the block exists.

A string enum accepting only `Enabled` and `Disabled` is still a string in the example. A boolean alternative is at most a design Observation (`DOCS-OBS-001`).

## Literal names and keys

For `azurerm_service_store`, start with `example-service-store`, not `example-store`. A supporting `azurerm_service_grant` uses its own `example-service-grant` (`DOCS-EX-007`, `DOCS-EX-015`, `DOCS-EX-016`).

- If only underscores are permitted as separators, use `example_service_store`.
- If only lowercase letters and digits are allowed, use `exampleservicestore`. A 12-character maximum gives `exampleservi`; a 20-character minimum instead gives `exampleservicestore1`. With only lowercase letters, pad with `a` instead.
- If the constraints are unknown, do not propose a speculative rename. A valid but abbreviated name alone warrants at most an Observation.

For a single supported choice write "The only possible value is `Standard`." For an inclusive integer range write "Possible values range between `1` and `10`." Neither wording applies to the discrete interval choices above.

If the provider reads `fooBar` from the same object literal used in a working acceptance configuration, changing the key to `FooBar` to match an SDK member breaks that mapping (`DOCS-EX-010`).

<a name="docs-variants"></a>

## Different supported subsets

Use `DOCS-ARG-001`, `DOCS-ARG-005`, and the applicable `DOCS-NOTE-*` rules for each page. Compare terminology for shared behavior, but verify accepted values, defaults and conditions against that variant's implementation.

For example, if only one managed resource supports `Premium`, only its page should list that tier, show it in an example or include a note about a setting required for `Premium`. A sibling's note is not evidence that the condition applies.

<!-- Cross-Document Section Anchors -->

[docs-migrations]: upgrades.md#docs-migrations

<!-- DOCUMENTATION-BEHAVIOR-EOF -->
