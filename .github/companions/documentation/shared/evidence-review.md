# Evidence and reader impact

This companion illustrates the [documentation shared contract](../../../instructions/documentation-shared-compliance-contract.instructions.md). The contract owns the requirements.

Read this guide to EOF and verify `DOCUMENTATION-EVIDENCE-REVIEW-EOF` as the final marker. Stop if either check fails.

<a name="docs-preflight"></a>

## Recover a truncated read

A request for an entire contract returns lines 1 through 120. A second read returns lines 201 through 240, including the correct final marker. Preflight is still incomplete. Read lines 121 through 200 and confirm they were returned. If that closes the only gap, continue without rereading either end. If the missing text remains unavailable, stop before editing or issuing a report.

<a name="docs-evidence"></a>

## Separate the claims

The text itself establishes a missing comma in a three-item list ([DOCS-EVID-001], [DOCS-WORD-005]). It does not establish that all three values are supported. Check that claim against the implementation before changing the list.

```markdown
The `mode` can be `Basic`, `Standard`, or `Premium`.
```

For `mode = provider::azurerm::example_mode("trial")`, a valid call returning `Trial` still fails if the argument accepts only the three values above. Without evidence of the accepted values, leave that check unverified ([DOCS-EVID-001]).

Suppose a resource example instead uses `provider::azurerm::example_mode("basic")` and the registered function returns `Basic`. With no version claim, keep the working example as written. Terraform 1.8 introduced provider-defined functions, but that fact alone does not make a missing version sentence an Issue under [DOCS-EX-000] or [DOCS-EX-003]. If the page promises the example works on Terraform 1.7, correct that claim ([DOCS-EVID-001]). A missing runtime note on a legacy function page is a separate violation of [DOCS-FUNC-003].

<a name="docs-citations"></a>

## Verify the cited occurrence

Suppose a numbered search of the reviewed page returns:

```text
31:resource "azurerm_example_worker" "example" {
32:  attempts = 0
```

The argument is on line 32, not the block opener on line 31. If a diff shows a removed assignment at old line 31, that coordinate describes only the old version. If the numbered output is unavailable, identify the page and `Example Usage` assignment and say the line could not be verified ([REVIEW-EVID-001]).

<a name="docs-priority"></a>

## Documentation review examples

Under [DOCS-PRIORITY-001], the same example can have independent findings:

- **High**: `provider::azurerm::example_parse("item/blue").label` selects a member absent from the registered result. The function returns only `name` and `labels`. Terraform rejects the expression even though the fix is one word ([DOCS-FUNC-001], [DOCS-FUNC-004]).
- **Low**: The same configuration uses a `terraform` fence instead of `hcl`. Changing the label corrects the formatting, not the expression ([DOCS-EX-001]).
- **Observation only**: A valid example name differs from the preferred spelling. Neither the example nor the verdict needs to change for that preference.

Contrast a missing support note on a legacy function page (**Medium**, [DOCS-FUNC-003]) with an explicit promise that the call works on an incompatible version (**High**, [DOCS-EVID-001]). On a page with no disclosure requirement or version claim there is no defect.

Suppose a migration note tells readers to delete a policy to detach it while retaining its assignments. The verified Delete path permanently removes those assignments. Following the advice would destroy the data the reader intends to keep (**Critical**, [DOCS-NOTE-004]). An accurate caution about the same deletion is not an Issue.

<!-- Contract Rule References -->

[DOCS-EVID-001]: ../../../rules/documentation/DOCS-EVID-001.md#docs-evid-001
[DOCS-EX-000]: ../../../rules/documentation/DOCS-EX-000.md#docs-ex-000
[DOCS-EX-001]: ../../../rules/documentation/DOCS-EX-001.md#docs-ex-001
[DOCS-EX-003]: ../../../rules/documentation/DOCS-EX-003.md#docs-ex-003
[DOCS-FUNC-001]: ../../../rules/documentation/DOCS-FUNC.md#docs-func-001
[DOCS-FUNC-003]: ../../../rules/documentation/DOCS-FUNC.md#docs-func-003
[DOCS-FUNC-004]: ../../../rules/documentation/DOCS-FUNC.md#docs-func-004
[DOCS-NOTE-004]: ../../../rules/documentation/DOCS-NOTE-004.md#docs-note-004
[DOCS-PRIORITY-001]: ../../../rules/documentation/DOCS-PRIORITY-001.md#docs-priority-001
[DOCS-WORD-005]: ../../../rules/documentation/DOCS-WORD-005.md#docs-word-005
[REVIEW-EVID-001]: ../../../instructions/code-review-compliance-contract.instructions.md#review-evid-001

<!-- DOCUMENTATION-EVIDENCE-REVIEW-EOF -->
