# Local acceptance cleanup: expected review excerpts

### 🔍 **STANDARDS CHECK**

- In `internal/services/example/example_resource_test.go`, `basic` and the managed setup for `lookup` rely on automatic teardown. The lookup itself needs no absence check.
- In `withBinding`, deleting the managed parent also removes the external binding.

### 🔵 **OBSERVATIONS**

- None

### 🟡 **CONCERNS**

> Please investigate each concern and either address it or explain why the current behavior is appropriate. Concerns do not block merging.

#### ⚠️ Child Cleanup Depends on Parent Deletion

- ⚠️ **Impact**: A child created outside state may survive the test.
- 🔍 **Evidence**: `withChild` creates the child through a callback. The parent Delete call does not establish whether deletion cascades.
- 🧭 **Recommended Investigation**: Check whether the parent deletion guarantee covers this child type as well as bindings.

#### ⚠️ Absence Verification Is Skipped

- ⚠️ **Impact**: The test could miss a surviving managed object.
- 🔍 **Evidence**: `otherMode` uses `ResourceTestSkipCheckDestroyed` without an apparent reason. The runner still attempts Terraform destroy.
- 🧭 **Recommended Investigation**: Compare this mode's Delete behavior with the absence check to determine whether the object should persist.

### 🔴 **ISSUES**

- None

## 🏆 **OVERALL ASSESSMENT**

Ready to merge — 2 concerns identified. Neither establishes a cleanup defect. Please investigate and address or explain each concern.
