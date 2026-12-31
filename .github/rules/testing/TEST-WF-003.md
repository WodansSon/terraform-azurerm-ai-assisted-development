Part of the [owning contract](../../contracts/testing.md). Read this rule to EOF and verify `TEST-WF-003-EOF` as the final marker.

<a name="test-wf-003"></a>

### TEST-WF-003: Exercise the supported List queries
- Rule: Determine List applicability under [IMPL-WF-002] for new resources and [IMPL-WF-002A] for retrofits. Do not decide an exception independently or invent tests for an unsupported List.
- Rule: For either addition, use [Terraform 1.14 query tests][tests-specialized] under [TEST-WF-007] ([TEST-WF-008] for a sequential suite). Provision multiple objects and check the base query with all required scope inputs. When the List supports further filtering, also check at least one narrowed query. A required parent is part of the base query, not an optional filter.
- **Provenance**: Published upstream standard.
- **Evidence**:
  - [`guide-list-resource.md`][guide-list-resource] under `Add Acceptance Tests for this List Resource` specifies multiple objects and illustrates both queries. Requiring the narrowed path when supported is a toolkit safeguard: the base query can bypass the [filtered operation][list-operations].

<!-- Contract Rule References -->

[IMPL-WF-002]: ../implementation/IMPL-WF-002.md#impl-wf-002
[IMPL-WF-002A]: ../implementation/IMPL-WF-002A.md#impl-wf-002a
[TEST-WF-007]: ./TEST-WF-007.md#test-wf-007
[TEST-WF-008]: ./TEST-WF-008.md#test-wf-008

<!-- Cross-Document Section Anchors -->

[tests-specialized]: ../../companions/testing/testing-specialized.md#tests-specialized

<!-- External Sources and Examples -->

[guide-list-resource]: https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/guide-list-resource.md
[list-operations]: https://github.com/hashicorp/terraform-provider-azurerm/blob/ab32aa32e73c5872a59365cf09382bda64400cac/internal/services/analysisservices/resources/analysis_services_server/list.go#L49-L63

<!-- TEST-WF-003-EOF -->
