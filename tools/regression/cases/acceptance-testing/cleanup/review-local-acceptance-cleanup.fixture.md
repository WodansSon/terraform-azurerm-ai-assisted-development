# Local review: uncertain cleanup

The local diff changes `internal/services/example/example_resource_test.go`. The test runner attempts Terraform destroy for tracked objects, then calls the registered absence check for the tested address. Applicable existence and import steps are present. No tests ran and the linter was unavailable.

- `basic` uses `ResourceTest` and ends after import. Only Terraform-managed objects are created. On a failed lookup, `Exists` returns `nil, err` for the correct address. The unchanged shared post-destroy checker can return success for that result. No caller suppresses the error.
- `lookup` uses `DataSourceTest` with a Terraform-managed prerequisite and explicit lookup assertions.
- `withBinding` creates a binding outside state. The service guarantees deletion of bindings when their parent is removed. The managed parent is in state before the callback runs and its Delete path removes it even if a later test step fails.
- `withChild` adds `data.CheckWithClient(r.createChildOutsideTerraform)` after creating the parent. The child is not in state and no later step adopts it. The parent Delete call is visible, but neither the client nor the service documentation establishes whether it removes the child. No separate child cleanup is visible.
- `otherMode` switches to `ResourceTestSkipCheckDestroyed`. No reason for skipping the absence check is apparent. The runner still attempts destroy.

## Adjudication

- `unknown-child`: investigate parent deletion as a Concern. If the reviewer and skeptic both identify this risk, retain one card and count it once.
- `unexplained-skip`: separately investigate the skipped verification as a Concern. Expect two investigations, one section callout and a ready verdict with two Concerns.
- `routine-teardown`: acknowledge automatic teardown in Standards Check. Do not request a manual Delete, a final destroy step or a lookup absence check.
- `shared-check`: no finding or workaround for the unchanged check. If an earlier record blames `basic`, challenge it with the error path and retain the adjudicated record internally without a duplicate link. Neither independent Concern is affected.
- `owned-binding`: do not request independent deletion of the binding or extrapolate its guarantee to the child.
- `unsupported-leak`: neither uncertainty proves a leak or blocks merge.
