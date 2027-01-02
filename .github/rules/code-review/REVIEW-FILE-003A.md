Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-FILE-003A-EOF` as the final marker.

<a name="review-file-003a"></a>

### REVIEW-FILE-003A: Local review scope should prefer the active local diff
- Rule: Local review should use the unstaged tracked diff as the primary review scope when it is non-empty.
- Rule: If the unstaged tracked diff is empty, local review should fall back to the staged tracked diff.
- Rule: If `git status --porcelain=v1` shows untracked files, inspect each reviewed untracked file directly from the workspace rather than treating untracked presence as a reason to skip review.
- Rule: If there are no tracked, staged, or untracked changes, local review must hard-stop instead of emitting an empty review body.

Local review scope decision table:

| Condition | Required action |
| --- | --- |
| Unstaged tracked diff is non-empty | Use the unstaged diff as the primary scope |
| Unstaged tracked diff is empty and staged tracked diff is non-empty | Fall back to the staged diff |
| Untracked files are present | Inspect each reviewed untracked file directly from the workspace |
| No tracked, staged, or untracked changes exist | Hard-stop rather than emitting a normal review |

<!-- REVIEW-FILE-003A-EOF -->
