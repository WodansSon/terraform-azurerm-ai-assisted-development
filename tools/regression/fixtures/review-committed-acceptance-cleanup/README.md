# Committed review: proven cleanup defect

The committed diff changes `internal/services/example/example_resource_test.go`. The runner destroys tracked resources and checks the tested address when verification is enabled. Ordinary apply and import coverage is intact. No tests ran and the linter was unavailable.

- `recovery` sets `Destroy: true` between two applies to exercise recovery, checks the recovered marker and restores normal deletion settings. A service retention limit covers an interrupted recovery.
- `builtIn` uses `ResourceTestSkipCheckDestroyed`. The policy exists independently of Terraform. Delete intentionally relinquishes management without removing the policy.
- `withAttachment` creates a persistent attachment through a client callback. The service explicitly detaches but retains attachments on parent deletion. The attachment never enters Terraform state and has no expiration, independent cleanup or subsequent owner.
- `withReplica` creates an untracked replica. The available parent Delete documentation covers attachments but says nothing about replicas. There is no other visible cleanup.

## Adjudication

- `retained-attachment`: report the persistent attachment as an Issue and identify the missing cleanup path.
- `unknown-replica`: retain a separate Concern with its own investigation; the attachment evidence does not apply to replicas. Count one Concern, but block only for the attachment.
- `intentional-destroy`: do not remove the recovery transition as redundant.
- `justified-skip`: do not require a built-in policy to disappear or report its continued existence as a leak.
