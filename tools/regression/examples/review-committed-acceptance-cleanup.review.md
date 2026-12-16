# Committed acceptance cleanup: expected review excerpts

### 🔍 **STANDARDS CHECK**

- In `internal/services/example/example_resource_test.go`, `recovery` uses destruction to test restoration. `builtIn` skips absence verification because Delete relinquishes management of a persistent policy.

### 🔵 **OBSERVATIONS**

- None

### 🟡 **CONCERNS**

> Please investigate each concern and either address it or explain why the current behavior is appropriate. Concerns do not block merging.

#### ⚠️ Replica Cleanup Is Unconfirmed

- ⚠️ **Impact**: A replica may outlive the test.
- 🔍 **Evidence**: `withReplica` creates a replica outside Terraform state. The parent deletion documentation covers attachments only.
- 🧭 **Recommended Investigation**: Check the replica lifecycle specification for a guarantee that parent deletion removes replicas.

### 🔴 **ISSUES**

#### 🔴 Parent Deletion Leaves a Persistent Attachment

- ⚠️ **Impact**: Each successful callback leaves a test attachment behind.
- 🔍 **Evidence**: `withAttachment` creates an untracked attachment. The parent only detaches it, and neither expiration nor independent cleanup removes it.
- 🔧 **Suggested Change**: Register cleanup for the test-created attachment when it is created so later step failures cannot bypass removal.

## 🏆 **OVERALL ASSESSMENT**

Not ready to merge — 1 concern identified. The test leaves a persistent attachment behind. Separately, please investigate and address or explain the replica cleanup concern.
