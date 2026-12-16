# 📋 **Code Review**: Discriminator-specific project connection support

## 📊 **CHANGE SUMMARY**
- **Files Changed**: 4 files (0 new, 0 deleted, 4 modified)
- **Line Changes**: 32 insertions, 11 deletions
- **Branch**: fixture/committed-review-discriminator-cold-review
- **Scope**: reviews a mixed PR with a new discriminator-specific managed resource, companion tests, validation logic, and changed reference docs

## 📁 **FILES CHANGED**
**Modified Files:**
- `internal/services/example/example_aad_project_connection_resource.go`
- `internal/services/example/example_aad_project_connection_resource_test.go`
- `internal/services/example/example_project_connection_id_validation.go`
- `website/docs/r/example_aad_project_connection.html.markdown`

## 🎯 **PRIMARY CHANGES ANALYSIS**
The new resource can adopt and delete foreign variants. Read also repopulates omitted metadata, and the documentation uses different keys from the tested example. Update uses a read-modify-write PUT, but the client omits an empty `routes` list.

## 📋 **DETAILED TECHNICAL REVIEW**

### 🔄 **RECURSION PREVENTION**
- **File Skipped**: none

### 🔍 **STANDARDS CHECK**
- **Contract**: shared review contract applied
- **Repo Guidance**: committed-review path applied with the routed review workflow and docs contract loaded for the changed reference doc
- **Scope Rules**: `REVIEW-CLASS-001A`, `REVIEW-COORD-003A`, `REVIEW-COORD-004`, `REVIEW-COORD-006B`, and `DOCS-EX-010` were directly relevant because the PR mixes a new discriminator-specific managed surface with changed reference docs and implementation-backed example evidence
- **Docs Contract**: loaded and applied for `website/docs/**/*.html.markdown` in scope
- **Update**: `REVIEW-SCOPE-005I` and `IMPL-PATCH-002` support the PUT choice. `REVIEW-CLASS-002B` distinguishes a possible change in semantics from proven data loss.

### 🧰 **AZPROVIDERLINT**
- **Version**: v0.20.0
- **Status**: No issues
- **Run Scope**: `./internal/services/example`; findings filtered to the PR diff
- **Issue Count**: 0
- **Summary**: linter completed successfully for the in-scope provider Go files with no findings that change the review outcome

### 🎯 **MUST FIX**
- None

### 🟢 **STRENGTHS**
- The modeled change already has enough nearby test-helper and docs evidence to justify a mixed implementation-plus-docs review instead of guessing at the docs example behavior.

### 🔵 **OBSERVATIONS**
- None

### 🟡 **CONCERNS**

> Please investigate each concern and either address it or explain why the current behavior is appropriate. Concerns do not block merging.

#### ⚠️ Empty Routes Are Omitted During Update
- ⚠️ **Impact**: A tags-only update might restore default routes on a connection configured with none.
- 🔍 **Evidence**: The GET returns `routes: []`, but `omitempty` drops the empty slice from the PUT. Create distinguishes omission from an empty list. The evidence does not establish how Update interprets omission.
- 🧭 **Recommended Investigation**: Check whether a tags-only update preserves an explicitly empty route list after refresh.

### 🔴 **ISSUES**
- Import/read/update/delete behavior is not lifecycle-symmetric for foreign variants: read can accept them into state, update later rejects them, and delete still removes them. This must remain a separate critical-severity finding from the raw ownership-boundary problem.
- The new resource accepts a generic project-connection identifier and its read path can hydrate foreign variants into state, so the surface can adopt or later delete foreign resources outside its intended discriminator boundary.
- Omitted optional metadata is repopulated from the API into state on read, so config that intentionally leaves metadata unset can still drift when provider-owned values are written back.
- The changed reference-doc example in `website/docs/r/example_aad_project_connection.html.markdown` contains an evidence-backed docs example correctness bug under `DOCS-EX-010`: the implementation-backed test helper uses metadata keys `ApiType`, `ResourceId`, and `Location` with the `aiservices` cognitive-account reference, while the docs example still shows `apiType`, `resourceId`, and `location` with the `openai` reference. That docs metadata mismatch must survive the same mixed review even though stronger Go findings are already present.

## ✅ **RECOMMENDATIONS**

### 🎯 **IMMEDIATE**
- Tighten identifier parsing and read-state gating so foreign variants cannot be adopted into this discriminator-specific resource.
- Make import/read/update/delete behavior ownership-symmetric for foreign variants instead of allowing read to accept them while later lifecycle stages diverge.
- Filter omitted optional metadata consistently on read so API-owned values do not repopulate unset config.
- Align the docs example metadata keys and cognitive-account reference with the implementation-backed example evidence so the docs page satisfies `DOCS-EX-010`.

### 🔄 **FUTURE CONSIDERATIONS**
- Verify empty `routes` on a tags-only update.

## 🏆 **OVERALL ASSESSMENT**
Not ready to merge — 1 concern identified. Address foreign-variant adoption and deletion, metadata drift and the incorrect documentation example. Separately, please investigate and address or explain the empty routes concern.
