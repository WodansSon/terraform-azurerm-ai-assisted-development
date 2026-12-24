# Synthetic migration handoff

The sample describes a flat typed move that stopped before the Update correction could be applied. The ordering of the technical and assessment entries is intentional. The commands and results are modeled evidence, not execution logs.

```json
{
  "target": "azurerm_example_item",
  "mode": "Flat typed to packaged typed",
  "source": "Synthetic revision A, flat typed resource, clean worktree.",
  "destination": "Typed receiver in resources/example_item/.",
  "changes": [{ "property": "Package Layout", "before": "Flat", "after": "Per-resource" }],
  "files": {
    "modified": ["internal/services/example/registration.go"],
    "added": ["internal/services/example/resources/example_item/resource.go", "internal/services/example/resources/example_item/resource_test.go"],
    "deleted": ["internal/services/example/example_item_resource.go", "internal/services/example/example_item_resource_test.go"]
  },
  "analysis": "Moved the typed resource and tests into their own package. The Update test exposed a regression before the correction could be applied.",
  "comparisons": [
    { "area": "Registration", "before": "ExampleItemResource{}", "after": "example_item.Resource{}", "status": "Preserved", "evidence": "registration.go:22 retains the same Terraform name, typed interface and configured client." },
    { "area": "Update", "before": "Sends false", "after": "Omits false", "status": "Regression", "evidence": "resource.go:61 and TestUpdateFalse" },
    { "area": "State", "before": "Schema version 1", "after": "Schema version 1", "status": "Not verified", "evidence": "No prior-state plan." }
  ],
  "list": {
    "identity": { "status": "Implemented" },
    "binding": { "status": "Not implemented" },
    "eligibility": { "status": "Supported", "reason": "Parent-scoped enumeration returns complete IDs." },
    "evidence": "Identity and importer preserved. No List binding in either revision. The client enumerates this child type."
  },
  "checks": [
    { "check": "go test ./internal/services/example/resources/example_item -run ^TestUpdateFalse$", "status": "Failed", "evidence": "Expected false; property absent." },
    { "check": "terraform plan", "status": "Not verified", "evidence": "Prior state unavailable." }
  ],
  "technical": {
    "behavior": [
      { "kind": "Warning", "component": "State Compatibility", "text": "Existing deployment compatibility is unverified." },
      { "kind": "Failure", "component": "Update", "text": "The request omits explicit `false`." }
    ],
    "standards": "Passed",
    "validation": [
      { "kind": "Warning", "component": "Existing Deployment Plan", "text": "Prior state unavailable." },
      { "kind": "Failure", "component": "Unit Tests", "text": "`TestUpdateFalse` failed." }
    ]
  },
  "strengths": ["Preserved the registered Terraform name and configured client."],
  "observations": [
    { "summary": "List Support Is Feasible", "impact": "List queries cannot discover these objects.", "evidence": "Parent-scoped enumeration returns complete IDs and Identity is implemented.", "suggestedChange": "Add List support separately." }
  ],
  "concerns": [
    { "summary": "Existing Deployment Compatibility", "impact": "The migration introduces a potential breaking change if state encoding differences cause unexpected updates or replacements.", "evidence": "The schema version is still 1, but no prior-state plan ran.", "recommendedInvestigation": "Check for an empty plan against an existing deployment." }
  ],
  "regressions": [
    {
      "summary": "Update Drops Explicit False",
      "impact": "The migration prevents users from disabling the feature.",
      "evidence": "`resource.go:61` omits the value previously sent by Update. `TestUpdateFalse` reproduces the loss.",
      "suggestedChange": "Send the configured value whenever the property changes.",
      "code": {
        "language": "go",
        "migratedCode": "if model.Enabled {\n    properties.Enabled = pointer.To(model.Enabled)\n}",
        "suggestedCode": "if metadata.ResourceData.HasChange(\"enabled\") {\n    properties.Enabled = pointer.To(model.Enabled)\n}"
      }
    }
  ],
  "remaining": ["Correct Update and rerun the failed test.", "Verify the existing deployment plan."],
  "future": ["Implement List support."],
  "outcome": "Partial",
  "assessment": [
    { "kind": "Opportunity", "component": "List Resource", "text": "Eligible for separate implementation." },
    { "kind": "Warning", "component": "State Compatibility", "text": "Verify the existing deployment plan." },
    { "kind": "Failure", "component": "Update", "text": "Restore explicit `false` handling." },
    { "kind": "Failure", "component": "Unit Tests", "text": "Rerun `TestUpdateFalse`." }
  ],
  "conclusion": "**The migration is not ready for submission.** Correct the regression and verify deployment compatibility."
}
```
