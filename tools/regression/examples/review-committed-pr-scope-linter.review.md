# 📋 **Code Review**: Existing-resource check on create

## 📊 **CHANGE SUMMARY**
- The PR changes the check for an existing resource during creation.

## 📁 **FILES CHANGED**

**Modified Files:**
- `internal/services/example/example_resource.go`

**Added Files:**
- None

**Deleted Files:**
- None

**Skipped Vendored Files:** 0

## 🎯 **PRIMARY CHANGES ANALYSIS**
The create path checks for an existing object before creating the resource.

## 📋 **DETAILED TECHNICAL REVIEW**

### 🔄 **RECURSION PREVENTION**
- No review entry point was changed.

### 🔍 **STANDARDS CHECK**
- `REVIEW-LINT-004`: one of the three package diagnostics is on a changed PR line.

### 🧰 **AZPROVIDERLINT**
- **Version**: v0.20.0
- **Status**: Issues found
- **Run Scope**: `./internal/services/example`; findings filtered to line 44 of `example_resource.go` from the PR patch
- **Issue Count**: 1
- **Summary**: One finding on a changed line. Two diagnostics outside the diff were excluded.

### 🎯 **MUST FIX**
- AZR012 [example_resource.go:44](internal/services/example/example_resource.go#L44): this already-exists error is returned even when the provider is set to overwrite - put the check inside `if !<client>.Features.SkipImportCheckOnCreateAndAllowOverwritingExistingResources`

### 🟢 **STRENGTHS**
- None

### 🔵 **OBSERVATIONS**
- None

### 🟡 **CONCERNS**
- None

### 🔴 **ISSUES**
#### 🔴 Create Ignores the Overwrite Feature Flag
- ⚠️ **Impact**: Creation rejects an existing object even when overwriting is explicitly allowed.
- 🔍 **Evidence**: `AZR012` identifies the changed check at [example_resource.go:44](internal/services/example/example_resource.go#L44).
- 🔧 **Suggested Change**: Gate the existing-resource check on the provider's overwrite setting.

## ✅ **RECOMMENDATIONS**

### 🎯 **IMMEDIATE**
- Honor the overwrite setting on create.

### 🔄 **FUTURE CONSIDERATIONS**
- None

## 🏆 **OVERALL ASSESSMENT**
Not ready to merge: the create path ignores the overwrite setting.

Preflight complete: yes
Skill used: review-coordinator
Skill used: review-reviewer
Skill used: review-architect
Skill used: review-skeptic
Skill used: review-advocate
Skill used: review-moderator
