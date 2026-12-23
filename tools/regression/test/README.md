# Regression Test

This directory stores contributor-facing HCL test specs for the regression harness.

Terraform contributors should be able to read this directory as the harness equivalent of an acceptance-test surface: author one HCL test spec here, then let the scaffolding tools generate the internal JSON and Markdown artifacts.

The accepted blocks, fields, and enum values for this DSL are codified in [TestSpecDefinition.ps1](../shared/helpers/TestSpecDefinition.ps1).

The canonical form uses real nested HCL inside `test_case { config { ... } }`.

## Minimal Shape

```hcl
AccTest "example-case" "basic" {
  title       = "Example benchmark title"

  test_case {
    task        = "resource-implementation"
    source_kind = "synthetic"
    case_status = "planned"
    notes       = "Optional scope notes."

    changed_files = [
      "internal/services/example/example_resource.go",
    ]

    config {
      resource "azurerm_example_resource" "test" {
        name = "example"
      }
    }
  }

  provenance {
    origin_kind       = "synthetic-design"
    origin_summary    = "Replace with the sanitized origin of this benchmark."
    why_it_mattered   = "Replace with why the original failure mode or risk mattered."
    generic_condition = "Replace with the abstract condition this benchmark models."
    notes             = "Optional maintainer-only provenance notes."
  }

  rules {
    description           = "Plain-language scenario description."
    notes                 = "Optional maintainer notes."
    include_sample_output = false

    must_catch {
      description = "Prefer stronger validation when the accepted values are knowable."
      severity    = "medium"
      file        = "internal/services/example/example_resource.go"
    }

    must_not_flag {
      description = "Do not invent unsupported schema constraints."
    }
  }
}
```

## Shape Notes

- `AccTest "case-id" "run-name"` is the canonical top-level block for this DSL.
- `test_case` holds the benchmark metadata and the test configuration in one normal HCL section instead of hanging them off a synthetic runner block.
- `provenance` is maintainer metadata embedded in the canonical case source so origin, rationale, and the normalized generic condition stay attached to the runnable benchmark instead of drifting into a separate hand-maintained inventory.
- The second top-level label carries the run name, so the inner `test_case` and `rules` blocks stay unlabeled.
- `config` lives under `test_case` and holds real nested HCL blocks instead of wrapping Terraform configuration in a string attribute.
- `rules` describes what that named config should or should not trigger in the harness result.

## Build Flow

Use the [regression command](../README.md) from `tools/regression/`:

1. Create a template with `-New -Id <case-id> -Task <task>` or write the HCL test manually.
2. Use `-Build -SpecPath <file> -Group <domain>/<behavior>` to generate the case, fixture and drafts. Choose the [behavior folder](../cases/README.md) shared by related workflows.
3. Review the case and replace placeholder findings, checks and sample output under `results/drafts/<domain>/<behavior>/`.
4. Use `-Publish -SpecPath <file>` to promote the reviewed drafts, then `-Run -Case <case-id>` to verify scoring.

Without `-SpecPath`, `-Build` prompts for missing information. Supply `-Id`, `-Title`, `-Task`, `-Description`, `-ChangedFiles`, `-SourceKind`, `-CaseStatus`, `-ScopeNotes` and `-CaseNotes` to set case metadata. `-OriginKind`, `-OriginSummary`, `-WhyItMattered`, `-GenericCondition` and `-ProvenanceNotes` describe provenance. Use `-MustCatchDescription` and `-MustNotFlagDescription` for expectations and `-IncludeSampleOutput` for a review draft.
