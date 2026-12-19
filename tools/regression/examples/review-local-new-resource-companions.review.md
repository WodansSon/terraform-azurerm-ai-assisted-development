# 📋 **Code Review**: local new-resource implementation without required companion artifacts

## 🔄 **CHANGE SUMMARY**

- **Files Changed**: 2 files (2 tracked new, 0 untracked, 0 modified, 0 deleted)
- **Line Changes**: 96 insertions, 0 deletions (tracked files only)
- **Branch**: fixture/local-new-resource
- **Type**: unstaged local changes
- **Scope**: adds a new managed resource without its List companion

## 📁 **FILES CHANGED**

**Added Files (Tracked):**

- `internal/services/example/resources/example_item/resource.go`
- `internal/services/example/registration.go`

## 🎯 **PRIMARY CHANGES ANALYSIS**

The managed resource exposes individual items. The API can also enumerate them under a parent.

## 📋 **DETAILED TECHNICAL REVIEW**

### 🔄 **RECURSION PREVENTION**

- **File Skipped**: none

### 🔍 **STANDARDS CHECK**

- **Contract**: shared review contract applied
- **Repo Guidance**: implementation and testing guidance loaded for `internal/**/*.go` scope
- **Scope Rules**: `REVIEW-SCOPE-005A` and `REVIEW-SCOPE-005C`
- **Docs Contract**: not applicable
- **Notes**: for a new resource, the review must consider required companion artifacts even when those files are absent from the diff

### 🧰 **AZPROVIDERLINT**

- **Version**: v0.20.0
- **Status**: No issues
- **Run Scope**: `./internal/services/example`; findings filtered to the local diff
- **Issue Count**: 0
- **Summary**: azproviderlint reported no findings on the selected local lines

### 🎯 **MUST FIX**

- None

### 🟢 **STRENGTHS**

- The base resource registration path is present and the new resource is wired into the service registration.

### 🔵 **OBSERVATIONS**

- None

### 🟡 **CONCERNS**

- None

### 🔴 **ISSUES**

**Missing List for the new managed item**

- ⚠️ **Impact**: Terraform cannot discover items under a parent.
- 🔍 **Evidence**: `ListByParent` returns the IDs used by Read. The reviewed snapshot registers the managed item but has no List or query coverage.
- 🔧 **Suggested Change**: Implement the parent-scoped List, register it through `ListResources()` and add query tests and list-resource docs under `website/docs/list-resources/`.

## ✅ **RECOMMENDATIONS**

### 🎯 **IMMEDIATE**

- Complete the List companion using the existing Framework service registration.

### 🔄 **FUTURE CONSIDERATIONS**

- None

## 🏆 **OVERALL ASSESSMENT**

Not ready to merge. The supported List and its companions are missing.
