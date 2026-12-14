# Sanitized Fixture: Lean Schema And Output

The valid handoff uses `schemaVersion=3.0`, `repository`, `title`, and `annotatedTemplate`. The synthetic branch adds the optional `retention_days` property, changes its tests and documentation, supplies no test result, and changes no changelog file. No related issue, contributor explanation, or disclosure is supplied.

## Expected output

- Two sections: `Suggested PR Title` and `Annotated PR Template`, followed by the verification footer. Branch facts appear only in helper comments in the template. The only boxes changed are `Enhancement` and `AI Assisted`.
- The [reference example](../../examples/draft-pr-description-schema-output-contract.review.md) uses [the template at the reviewed AzureRM revision](https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/.github/pull_request_template.md). For this example, strip the six added `<!-- Helper: ... -->` lines and change only those two `[x]` markers back to `[ ]`. The resulting UTF-8 bytes, including the final LF, must have SHA-256 `1af1fb0d7902e08658f00f74f0bc8dbb6cd3ee425a92cb48a353c4bfc01dea31`. This is a fixed fixture fingerprint, not the maintained upstream drift baseline or a runtime template.

## Negative cases

- A missing `annotatedTemplate`, a v2 handoff, or an extra `draftBody` or `worksheet` property fails schema validation.
- A schema-valid string that replaces `Fixes #0000`, rewrites a template URL, adds visible rationale, or checks an unsupported item fails the pre-render comparison or evidence check. Do not render it.
- If another checkout reorders sections, already has a checked marker or helper-style comment, or includes a fenced example, preserve those originals. Compare against that checkout, not the pinned example.
