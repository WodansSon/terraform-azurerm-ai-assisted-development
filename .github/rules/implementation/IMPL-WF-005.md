Part of the [owning contract](../../contracts/implementation.md). Read this rule to EOF and verify `IMPL-WF-005-EOF` as the final marker.

<a name="impl-wf-005"></a>

### IMPL-WF-005: Provider-defined functions must follow the internal provider-function pattern
- Rule: Implement `function.Function` in `package function` under `internal/provider/function/`. For a new function, use the unqualified Terraform name for `{{FUNCTION_NAME}}.go` and `{{FUNCTION_NAME}}_test.go`. Use its Go form for the `{{NAME}}Function` receiver and `New{{NAME}}Function` factory, preserving initialisms such as `ID`. This is a toolkit naming convention. Preserve existing filenames during maintenance.
- Rule: Under [IMPL-WF-001D], add the [factory][impl-functions] directly to the Framework provider's `Functions()`, not a service hook. Set `Metadata`'s `Name` to the intended nonempty name, unique among registered functions. Do not include `azurerm_` or `provider::azurerm::`. The latter belongs only in Terraform calls.
- Rule: Declare ordered parameters and the return type in `Definition`. In `Run`, read the arguments in that order and return the declared shape. Propagate decoding, evaluation and result-setting failures through `response.Error` as `*function.FuncError`. Stop on failure.
- Rule: For a new function with inputs, start both function-level `Definition.Description` and `Definition.MarkdownDescription` with `Takes <inputs> and <operation or result>.` Describe the same behavior in both, preserving qualifications and caveats. This toolkit rule does not apply to `Summary` or parameter descriptions. For a parameterless function, describe the result without inventing inputs. Preserve accurate existing openings during maintenance.
- Rule: Keep evaluation pure. Identical inputs must produce the same result without provider configuration, authentication, remote calls or external side effects. This applies to helpers too.
- Rule: For each new function, document the public signature in `website/docs/functions/{{FUNCTION_NAME}}.html.markdown` and prove the result of the Terraform call with Framework unit tests under [TEST-WF-005].
- **Provenance**: Inferred maintainer convention.
- **Evidence**:
  - The [provider registry][function-registry] returns factories. The Framework [checks names][function-names] from [unqualified metadata][function-metadata] and defines [pure calls and function errors][function-contract].
  - Compare the [string result][function-normalise] and [object result][function-parse] with their [string][function-normalise-docs] and [object][function-parse-docs] reference pages. The [unit tests][function-tests] exercise the registered function through Terraform.
  - The string definition opens with `Takes` and qualifies the operation with `attempts to`. The object definition opens with `Parses`. Requiring a consistent input-and-outcome sentence for new functions is a local safeguard for readers, not a HashiCorp requirement.

<!-- Contract Rule References -->

[IMPL-WF-001D]: ./IMPL-WF-001D.md#impl-wf-001d
[TEST-WF-005]: ../testing/TEST-WF-005.md#test-wf-005

<!-- Cross-Document Section Anchors -->

[impl-functions]: ../../companions/implementation/implementation-functions.md#impl-functions

<!-- External Sources and Examples -->

[function-contract]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/function/doc.go
[function-metadata]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/function/metadata.go#L15-L19
[function-names]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/vendor/github.com/hashicorp/terraform-plugin-framework/internal/fwserver/server_functions.go#L142-L176
[function-normalise]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/normalise_resource_id.go
[function-normalise-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/functions/normalise_resource_id.html.markdown
[function-parse]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id.go
[function-parse-docs]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/website/docs/functions/parse_resource_id.html.markdown
[function-registry]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/framework/provider.go#L614-L619
[function-tests]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/provider/function/parse_resource_id_test.go#L18-L47

<!-- IMPL-WF-005-EOF -->
