Part of the [owning contract](../../contracts/code-review.md). Read this rule to EOF and verify `REVIEW-SCOPE-005C-EOF` as the final marker.

<a name="review-scope-005c"></a>

### REVIEW-SCOPE-005C: Classify a missing List by the managed resource's API
- Rule: In both review modes, verify the omission in the reviewed snapshot, not just the diff or filenames. For each new managed resource missing its List, record `list-resource-exception` under [IMPL-WF-002]. A supplied but unreachable or miswired List is a separate registration check under [REVIEW-SCOPE-005J], not an exception request.
- Rule: If available evidence confirms a HashiCorp maintainer granted an exception covering this resource, report no omission. A PR-wide label alone cannot identify which of several resources it covers. Do not require a PR, label lookup or PR explanation to classify the change. Missing metadata proves neither approval nor a violation.
- Rule: Otherwise apply the following outcomes to the List and its dependent registration, query tests and docs together. Do not turn a non-blocking outcome into separate blocking companion findings. Check Resource Identity independently under [REVIEW-SCOPE-005A].

| [Enumeration evidence][impl-list-support] | Review outcome |
| --- | --- |
| The API lists these objects, including under a parent only. | **Issue** (blocking). Cite the applicable operation and require implementation, registration, query tests and List documentation. |
| No applicable enumeration exists, including a verified get-only singleton. | **Observation** (non-blocking). State the technical reason. In `RECOMMENDATIONS`, summarize the follow-up from [IMPL-WF-002]: explain that reason in the PR and request a HashiCorp maintainer exception. Do not claim it was granted. |
| The omission is verified but applicability is unresolved. | **Concern** (non-blocking) under [REVIEW-CLASS-002C]. Identify which objects might be undiscoverable and ask the contributor to verify the operation's scope and returned IDs against the managed type. Do not prescribe a List or an exception yet. |

If the omission itself cannot be verified, disclose the evidence gap under [REVIEW-EVID-001] instead of inferring a finding.

<!-- Contract Rule References -->

[IMPL-WF-002]: ../implementation/IMPL-WF-002.md#impl-wf-002
[REVIEW-CLASS-002C]: ./REVIEW-CLASS-GENERAL.md#review-class-002c
[REVIEW-EVID-001]: ./REVIEW-EVID-001.md#review-evid-001
[REVIEW-SCOPE-005A]: ./REVIEW-SCOPE-005A.md#review-scope-005a
[REVIEW-SCOPE-005J]: ./REVIEW-SCOPE-005J.md#review-scope-005j

<!-- Cross-Document Section Anchors -->

[impl-list-support]: ../../companions/implementation/implementation-list.md#impl-list-support

<!-- REVIEW-SCOPE-005C-EOF -->
