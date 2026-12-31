# Sanitized Fixture: Lean Schema And Output

The valid handoff uses `schemaVersion=3.0`, `repository`, `title`, and `annotatedTemplate`. The synthetic branch adds optional `retention_days` on creation and in-place update. The new acceptance test creates with 7 days, updates to 30 and checks the value. Documentation describes the property and includes an example. The branch contains a committed `.changelog/0.hcl` placeholder. The contributor confirms a prerequisite SDK PR `{{DEPENDENCY}}`, a related data source PR `{{RELATED}}` and `Fixes #90003`. No current PR number, execution result, contributor explanation or disclosure is supplied.

## Expected output

- Two sections: `Suggested PR Title` and `Annotated PR Template`, followed by the verification footer. Branch facts appear only in helper comments in the template. The only boxes changed are `Enhancement` and `AI Assisted`.
- The [reference example](./draft-pr-description-schema-output-contract.review.md) uses [the template at the reviewed AzureRM revision](https://github.com/hashicorp/terraform-provider-azurerm/blob/573ba15352ef718503e63aadca2e59f5697f617c/.github/pull_request_template.md). For this example, strip the nine added `<!-- Helper: ... -->` lines and change only those two `[x]` markers back to `[ ]`. The resulting UTF-8 bytes, including the final LF, must have SHA-256 `1af1fb0d7902e08658f00f74f0bc8dbb6cd3ee425a92cb48a353c4bfc01dea31`. This is a fixed fixture fingerprint, not the maintained upstream drift baseline or a runtime template.
- Check all three ordinary named bases and both accepted recovery paths. For recovery, both base fields equal the selected full commit ID (40 or 64 lowercase hex characters). The other three repository fields match the initial evidence.

## Negative cases

- A missing required field, a v2 handoff, an extra `draftBody` or `worksheet`, a non-main named ref, or a 39-, 41-, 63- or 65-character commit ID fails schema validation. Reject uppercase, non-hex and trailing newline characters in every commit ID, even when the total length is 40 or 64.
- Independently substitute each repository field with a different valid-looking value. A raw commit without accepted recovery, unequal recovered fields and two equal IDs different from the accepted origin fail the evidence check. Each unresolved failure emits only ``☠️ By Blackbeard's beard! The first mate has handed me a forged manifest! The draft payload failed validation. Refresh the workflow files and run `/aztf-draft-pr-description` again! ☠️`` No partial output or success footer.
- A schema-valid string that replaces `Fixes #0000`, rewrites a template URL, adds visible rationale, or checks an unsupported item fails the pre-render comparison or evidence check. Do not render it.
- For template variants, follow renamed or reordered sections with clear meaning. Keep pre-checked markers, existing helper-like comments and changed disclosure wording. Do not recreate removed fields or mark a new, unfamiliar certification. Use a longer fence around a fenced example. Reverse edits against that checkout, not the pinned example.
