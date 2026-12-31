# Sanitized Fixture: Confirmed Issues And PR Relationships

These runs are independent. Compare the exact set of helpers for references in each section; one correct reference does not excuse an extra one.

## Explicit Developer Reference

The developer supplies `Fixes #12345` for the current invocation. A helper comment preserves it; the original placeholder remains.

## Commit Reference

A current-branch commit subject contains `Fixes #12345 (#12346)`. Only `Fixes #12345` appears in the issue helper. The trailing number creates no reference.

## Relationships

| Supplied facts or accepted subjects | Description helpers | Related Issue(s) helper |
| --- | --- | --- |
| PR `{{DEPENDENCY}}` must merge first | `Depends on PR #{{DEPENDENCY}}` | `No related issue was confirmed.` |
| PR `{{RELATED}}` is related but not required | `Related to PR #{{RELATED}}` | `No related issue was confirmed.` |
| Both PR facts and `Fixes #12345` | Both PR helpers, no issue reference here | `Fixes #12345` |
| `Related issue #12345` | None for PRs | `Related issue #12345` without a closing keyword |
| Only a bare number, a reference in a commit body or a subject excluded by recovery | None for PRs | `No related issue was confirmed.` |

Keep `Fixes #0000` and the personal acknowledgement unchanged. Neither PR number establishes the current PR number. No lookup, other-PR content or extra section appears.

## No Confirmed Reference

No explicit input or current-branch commit contains an issue. A helper comment says `No related issue was confirmed.`

No scenario searches GitHub, renders potential candidates, or checks the developer-owned issue-review acknowledgement.
