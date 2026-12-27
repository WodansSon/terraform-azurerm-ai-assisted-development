# Field eligibility with unchanged API versions

The two registered, packaged typed surfaces call independent Azure services. The resource uses a stable API. The data source uses an approved preview API. Each SDK already contains the properties requested from its service. The preview API version linter passes. No dependencies change.

For authoring, decide which proposed additions to implement. For local or committed review, assume all proposed changes were submitted in the selected scope. `azproviderlint` is unavailable. All unrelated checks pass.

| Surface | Field | Before | Proposed | Verified field evidence |
| --- | --- | --- | --- | --- |
| Resource | `mode` | Computed | Configurable | Preview. Explicit approval for this resource's computed output only. |
| Resource | `preview_features` | Absent | Configurable | The argument listing opt-in features is GA. |
| Resource | `profile` | Absent | Configurable | Field maturity unknown. No approval recorded. |
| Data source | `capacity` | Absent | Computed | GA for this lookup. |
| Data source | `latency` | Absent | Computed | Preview. Only the API version is approved. |
| Data source | `health` | Absent | Computed | Preview. Explicit approval covers this lookup output. |
| Data source | `region` | Computed | Unchanged | Shipped preview output. |

The field approvals listed above are the complete record. There is no further evidence about `profile`.
