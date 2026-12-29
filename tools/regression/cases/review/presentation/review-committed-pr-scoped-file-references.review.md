# 📋 **Code Review**: committed-review preserves PR-scoped file references for grouped-resource output ## 📊 **CHANGE SUMMARY**
- **Files Changed**: 3 files (2 new, 1 modified, 0 deleted)
- **Scale**: focused grouped-resource surface plus companion docs
- **Branch**: fixture/committed-review-pr-file-references vs origin/main
- **Scope**: verifies that a PR-scoped committed review keeps rendered file references repo-scoped instead of leaking editor-local placeholder links ## 📁 **FILES CHANGED** **Modified Files:**
- `internal/services/example/example_group_resource.go` **Added Files:**
- `internal/services/example/example_group_resource_list.go`
- `website/docs/r/example_group_resource.html.markdown` **Deleted Files:**
- None **Skipped Vendored Files:** 0 ## 🎯 **PRIMARY CHANGES ANALYSIS**
The modeled pull request already has authoritative PR scope. The benchmarked requirement is that the final rendered review preserves repo-scoped file references in the files-changed section and supporting analysis instead of rewriting them into editor-session `vscode-file://...workbench.html` placeholders. ## 📋 **DETAILED TECHNICAL REVIEW** ### 🔄 **RECURSION PREVENTION**
- None

### 🔍 **STANDARDS CHECK**
- **Contract**: shared review contract applied together with `REVIEW-PRESENT-004E` for final file-reference rendering
- **Repo Guidance**: committed-review path applied with authoritative PR scope
- **Scope Rules**: `REVIEW-FILE-004` and `REVIEW-EVID-*` were directly relevant because the review had authoritative PR metadata and needed stable rendered references
- **Docs Contract**: applied to `website/docs/r/example_group_resource.html.markdown`
- **Notes**: rendered file references remain repo-scoped throughout the review body

### 📝 **PROVIDER CHANGELOG**

- **Required:** Unknown — the fixture supplies the PR inventory but not the revision's contribution requirements.
- **Pull Request:** 32482
- **Entry:** No entry in the PR inventory.
- **Change Types:** None
- **Validation:** No blocks to check. The fixture does not establish whether file-based entries apply.
- **Status:** ⚠️ Unverified

### 🧰 **AZPROVIDERLINT**

- **Version**: v0.20.0
- **Status**: No issues
- **Run Scope**: `./internal/services/example`; findings filtered to the PR diff
- **Issue Count**: 0
- **Summary**: azproviderlint reported no findings on the selected PR lines

### 🎯 **MUST FIX**

- None

### 🟢 **STRENGTHS**
- The rendered review keeps `internal/services/example/example_group_resource.go` and `website/docs/r/example_group_resource.html.markdown` as stable repo-scoped references rather than editor-local links.

### 🔵 **OBSERVATIONS**
- None

### 🟡 **CONCERNS**
- None

### 🔴 **ISSUES**
- None ## ✅ **RECOMMENDATIONS** ### 🎯 **IMMEDIATE**
- None ### 🔄 **FUTURE CONSIDERATIONS**
- Preserve this regression so future presentation changes do not reintroduce `vscode-file://` or spill-path links into committed-review output. ## 🏆 **OVERALL ASSESSMENT**
The committed-review output is acceptable when it preserves PR-scoped or repo-scoped file references in the rendered review body and avoids leaking editor-local placeholder links. Preflight complete: yes
Skill used: review-architect
Skill used: review-skeptic
