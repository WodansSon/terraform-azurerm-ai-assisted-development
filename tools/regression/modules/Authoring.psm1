$RegressionRoot = Split-Path -Parent $PSScriptRoot
$ErrorActionPreference = 'Stop'
. (Join-Path $RegressionRoot 'shared/helpers/Common.ps1')
. (Join-Path $RegressionRoot 'shared/helpers/RegressionCases.ps1')
. (Join-Path $RegressionRoot 'shared/helpers/RegressionPaths.ps1')
. (Join-Path $RegressionRoot 'shared/helpers/TestSpecDefinition.ps1')
Import-Module (Join-Path $PSScriptRoot 'Validation.psm1') -Scope Local

function Get-HclDecodedString {
    param([string] $Value)

    $decoded = $Value -replace '\\"', '"'
    $decoded = $decoded -replace '\\\\', '\\'
    return $decoded
}

function Get-HclStringArrayValues {
    param([string] $Content)

    $values = @()
    $matches = [regex]::Matches($Content, '"((?:[^"\\]|\\.)*)"')
    foreach ($match in $matches) {
        $values += Get-HclDecodedString -Value $match.Groups[1].Value
    }

    return $values
}

function Get-HclAssignment {
    param([string] $Line)

    if ($Line -match '^([a-z_]+)\s*=\s*"((?:[^"\\]|\\.)*)"\s*$') {
        return [pscustomobject]@{ key = $Matches[1]; kind = 'string'; value = (Get-HclDecodedString -Value $Matches[2]) }
    }

    if ($Line -match '^([a-z_]+)\s*=\s*(true|false)\s*$') {
        return [pscustomobject]@{ key = $Matches[1]; kind = 'bool'; value = ($Matches[2] -eq 'true') }
    }

    if ($Line -match '^([a-z_]+)\s*=\s*\[\s*\]\s*$') {
        return [pscustomobject]@{ key = $Matches[1]; kind = 'array'; value = @() }
    }

    if ($Line -match '^([a-z_]+)\s*=\s*\[(.*)\]\s*$') {
        return [pscustomobject]@{ key = $Matches[1]; kind = 'array'; value = @(Get-HclStringArrayValues -Content $Matches[2]) }
    }

    if ($Line -match '^([a-z_]+)\s*=\s*\[$') {
        return [pscustomobject]@{ key = $Matches[1]; kind = 'array-start'; value = $null }
    }

    throw "unsupported HCL assignment: $Line"
}

function Get-HclBraceDelta {
    param([string] $Line)

    $sanitized = [regex]::Replace($Line, '"(?:[^"\\]|\\.)*"|''(?:[^''\\]|\\.)*''', '')
    $openCount = ([regex]::Matches($sanitized, '\{')).Count
    $closeCount = ([regex]::Matches($sanitized, '\}')).Count
    return ($openCount - $closeCount)
}

function Get-ConfigBlockBody {
    param(
        [string[]] $Lines,
        [int] $StartLineIndex
    )

    $bodyLines = @()
    $braceDepth = 1
    $lineIndex = $StartLineIndex + 1

    while ($lineIndex -lt $Lines.Count) {
        $rawLine = $Lines[$lineIndex]
        $updatedDepth = $braceDepth + (Get-HclBraceDelta -Line $rawLine)

        if ($updatedDepth -lt 0) {
            throw "invalid brace structure inside config block"
        }

        if ($updatedDepth -eq 0 -and $rawLine.Trim() -eq '}') {
            $braceDepth = $updatedDepth
            break
        }

        $bodyLines += $rawLine.TrimEnd()
        $braceDepth = $updatedDepth
        $lineIndex++
    }

    if ($braceDepth -ne 0) {
        throw "unterminated config block in regression test spec"
    }

    return [pscustomobject]@{
        body = (($bodyLines -join "`n").Trim())
        endLineIndex = $lineIndex
    }
}

function Set-RegressionTestValue {
    param(
        $Spec,
        [string] $ContextName,
        $ContextData,
        $Assignment
    )

    $definition = Get-RegressionTestDefinition

    switch ($ContextName) {
        'root' {
            switch ($Assignment.key) {
                'title' { $Spec.title = [string]$Assignment.value; break }
                default { throw "unsupported root property '$($Assignment.key)' in regression test spec" }
            }
            break
        }
        'test_case' {
            switch ($Assignment.key) {
                'task' {
                    Assert-RegressionTestAllowedValue -Definition $definition -EnumName 'task' -Value ([string]$Assignment.value) -Context 'test_case.task'
                    $Spec.task = [string]$Assignment.value
                    break
                }
                'source_kind' {
                    Assert-RegressionTestAllowedValue -Definition $definition -EnumName 'sourceKind' -Value ([string]$Assignment.value) -Context 'test_case.source_kind'
                    $Spec.sourceKind = [string]$Assignment.value
                    break
                }
                'case_status' {
                    Assert-RegressionTestAllowedValue -Definition $definition -EnumName 'caseStatus' -Value ([string]$Assignment.value) -Context 'test_case.case_status'
                    $Spec.caseStatus = [string]$Assignment.value
                    break
                }
                'changed_files' { $Spec.changedFiles = @($Assignment.value); break }
                'notes' { $Spec.scopeNotes = [string]$Assignment.value; break }
                default { throw "unsupported property '$($Assignment.key)' inside test_case block" }
            }
            break
        }
        'provenance' {
            switch ($Assignment.key) {
                'origin_kind' {
                    Assert-RegressionTestAllowedValue -Definition $definition -EnumName 'originKind' -Value ([string]$Assignment.value) -Context 'provenance.origin_kind'
                    $ContextData.originKind = [string]$Assignment.value
                    break
                }
                'origin_summary' { $ContextData.originSummary = [string]$Assignment.value; break }
                'why_it_mattered' { $ContextData.whyItMattered = [string]$Assignment.value; break }
                'generic_condition' { $ContextData.genericCondition = [string]$Assignment.value; break }
                'notes' { $ContextData.notes = [string]$Assignment.value; break }
                default { throw "unsupported property '$($Assignment.key)' inside provenance block" }
            }
            break
        }
        'config' {
            switch ($Assignment.key) {
                'body' { $Spec.config = [string]$Assignment.value; break }
                default { throw "unsupported property '$($Assignment.key)' inside config block" }
            }
            break
        }
        'rules' {
            switch ($Assignment.key) {
                'description' { $Spec.description = [string]$Assignment.value; break }
                'notes' { $Spec.caseNotes = [string]$Assignment.value; break }
                'include_sample_output' { $Spec.includeSampleOutput = [bool]$Assignment.value; break }
                default { throw "unsupported property '$($Assignment.key)' inside rules block" }
            }
            break
        }
        'must_catch' {
            switch ($Assignment.key) {
                'description' { $ContextData.description = [string]$Assignment.value; break }
                'severity' {
                    Assert-RegressionTestAllowedValue -Definition $definition -EnumName 'severity' -Value ([string]$Assignment.value) -Context 'must_catch.severity'
                    $ContextData.severity = [string]$Assignment.value
                    break
                }
                'file' { $ContextData.file = [string]$Assignment.value; break }
                default { throw "unsupported property '$($Assignment.key)' inside must_catch block" }
            }
            break
        }
        'must_not_flag' {
            switch ($Assignment.key) {
                'description' { $ContextData.description = [string]$Assignment.value; break }
                default { throw "unsupported property '$($Assignment.key)' inside must_not_flag block" }
            }
            break
        }
        default {
            throw "unsupported regression test context '$ContextName'"
        }
    }
}

function Get-RegressionTestSpec {
    param([string] $Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "file not found: $Path"
    }

    $spec = [ordered]@{
        id = $null
        title = $null
        runName = $null
        task = $null
        description = $null
        config = $null
        sourceKind = 'real-pr'
        provenance = [ordered]@{
            originKind = 'synthetic-design'
            originSummary = $null
            whyItMattered = $null
            genericCondition = $null
            notes = $null
        }
        caseStatus = 'planned'
        scopeNotes = $null
        caseNotes = $null
        changedFiles = @()
        includeSampleOutput = $false
        mustCatch = @()
        mustNotFlag = @()
    }

    $lines = Get-Content -LiteralPath $Path
    $seenRoot = $false
    $blockStack = New-Object System.Collections.ArrayList
    $currentArray = $null
    $currentArrayValues = @()
    $lineIndex = 0

    while ($lineIndex -lt $lines.Count) {
        $rawLine = $lines[$lineIndex]
        $line = $rawLine.Trim()
        if ([string]::IsNullOrWhiteSpace($line) -or $line -match '^(#|//)') {
            $lineIndex++
            continue
        }

        if ($null -ne $currentArray) {
            if ($line -eq ']') {
                $assignment = [pscustomobject]@{ key = $currentArray.key; kind = 'array'; value = @($currentArrayValues) }
                Set-RegressionTestValue -Spec $spec -ContextName $currentArray.contextName -ContextData $currentArray.contextData -Assignment $assignment
                $currentArray = $null
                $currentArrayValues = @()
                $lineIndex++
                continue
            }

            $currentArrayValues += @(Get-HclStringArrayValues -Content $line)
            $lineIndex++
            continue
        }

        if (-not $seenRoot) {
            if ($line -match '^(AccTest)\s+"([a-zA-Z0-9-]+)"\s+"([a-zA-Z0-9_-]+)"\s*\{$') {
                $spec.id = Convert-ToKebabCase -Value $Matches[2]
                $spec.runName = $Matches[3]
                $seenRoot = $true
                [void]$blockStack.Add([pscustomobject]@{ name = 'test'; label = $spec.id; data = $null })
                $lineIndex++
                continue
            }

            throw "expected regression test root block, got: $line"
        }

        if ($line -eq '}') {
            if ($blockStack.Count -eq 0) {
                throw "unexpected closing brace in regression test spec"
            }

            $currentBlock = $blockStack[$blockStack.Count - 1]
            $blockStack.RemoveAt($blockStack.Count - 1)

            switch ($currentBlock.name) {
                'must_catch' {
                    if ([string]::IsNullOrWhiteSpace($currentBlock.data.description)) {
                        throw "must_catch block requires description"
                    }
                    if ([string]::IsNullOrWhiteSpace($currentBlock.data.severity)) {
                        $currentBlock.data.severity = 'medium'
                    }
                    $spec.mustCatch += [pscustomobject]$currentBlock.data
                }
                'must_not_flag' {
                    if ([string]::IsNullOrWhiteSpace($currentBlock.data.description)) {
                        throw "must_not_flag block requires description"
                    }
                    $spec.mustNotFlag += [pscustomobject]$currentBlock.data
                }
            }

            $lineIndex++
            continue
        }

        if ($line -match '^config\s*\{$') {
            $currentContext = if ($blockStack.Count -gt 0) { $blockStack[$blockStack.Count - 1] } else { $null }
            if ($null -eq $currentContext -or $currentContext.name -ne 'test_case') {
                throw "config block must be nested inside test_case"
            }
            $configBlock = Get-ConfigBlockBody -Lines $lines -StartLineIndex $lineIndex
            $spec.config = $configBlock.body
            $lineIndex = $configBlock.endLineIndex + 1
            continue
        }

        if ($line -match '^rules\s*\{$') {
            $currentContext = if ($blockStack.Count -gt 0) { $blockStack[$blockStack.Count - 1] } else { $null }
            if ($null -eq $currentContext -or $currentContext.name -ne 'test') {
                throw "rules block must be a direct child of AccTest"
            }
            [void]$blockStack.Add([pscustomobject]@{ name = 'rules'; label = $spec.runName; data = $null })
            $lineIndex++
            continue
        }

        if ($line -match '^provenance\s*\{$') {
            $currentContext = if ($blockStack.Count -gt 0) { $blockStack[$blockStack.Count - 1] } else { $null }
            if ($null -eq $currentContext -or $currentContext.name -ne 'test') {
                throw "provenance block must be a direct child of AccTest"
            }
            [void]$blockStack.Add([pscustomobject]@{ name = 'provenance'; label = $spec.runName; data = $spec.provenance })
            $lineIndex++
            continue
        }

        if ($line -match '^(test_case|must_catch|must_not_flag)\s*\{$') {
            $blockName = $Matches[1]
            $blockData = if ($blockName -in @('must_catch', 'must_not_flag')) { [ordered]@{} } else { $null }
            [void]$blockStack.Add([pscustomobject]@{ name = $blockName; label = $null; data = $blockData })
            $lineIndex++
            continue
        }

        $currentContext = if ($blockStack.Count -gt 0) { $blockStack[$blockStack.Count - 1] } else { $null }
        $contextName = if ($null -eq $currentContext -or $currentContext.name -eq 'test') { 'root' } else { $currentContext.name }
        $contextData = if ($null -eq $currentContext) { $null } else { $currentContext.data }

        $assignment = Get-HclAssignment -Line $line
        if ($assignment.kind -eq 'array-start') {
            if ($assignment.key -ne 'changed_files') {
                throw "only changed_files supports array syntax in regression test specs"
            }
            $currentArray = [pscustomobject]@{
                key = $assignment.key
                contextName = $contextName
                contextData = $contextData
            }
            $currentArrayValues = @()
            $lineIndex++
            continue
        }

        Set-RegressionTestValue -Spec $spec -ContextName $contextName -ContextData $contextData -Assignment $assignment
        $lineIndex++
    }

    if (-not $seenRoot) {
        throw "regression test spec did not define a test block"
    }

    if ([string]::IsNullOrWhiteSpace($spec.id) -or [string]::IsNullOrWhiteSpace($spec.title) -or [string]::IsNullOrWhiteSpace($spec.task) -or [string]::IsNullOrWhiteSpace($spec.description)) {
        throw "regression test spec is missing one of the required properties: id, title, task, description"
    }

    if ($spec.changedFiles.Count -eq 0) {
        throw "regression test spec must define at least one changed_files entry"
    }

    if ([string]::IsNullOrWhiteSpace($spec.task)) {
        throw "regression test spec must define task inside test_case"
    }

    if ([string]::IsNullOrWhiteSpace($spec.config)) {
        throw "regression test spec must define config inside test_case"
    }

    if ([string]::IsNullOrWhiteSpace($spec.provenance.originKind) -or [string]::IsNullOrWhiteSpace($spec.provenance.originSummary) -or [string]::IsNullOrWhiteSpace($spec.provenance.whyItMattered) -or [string]::IsNullOrWhiteSpace($spec.provenance.genericCondition)) {
        throw "regression test spec must define provenance.origin_kind, provenance.origin_summary, provenance.why_it_mattered, and provenance.generic_condition"
    }

    return [pscustomobject]$spec
}

function Convert-ToKebabCase {
    param([string] $Value)

    $normalized = $Value.ToLowerInvariant()
    $normalized = [Regex]::Replace($normalized, "[^a-z0-9]+", "-")
    return $normalized.Trim('-')
}

function Read-RequiredValue {
    param(
        [string] $Prompt,
        [string] $CurrentValue
    )

    if (-not [string]::IsNullOrWhiteSpace($CurrentValue)) {
        return $CurrentValue.Trim()
    }

    while ($true) {
        $value = Read-Host $Prompt
        if (-not [string]::IsNullOrWhiteSpace($value)) {
            return $value.Trim()
        }
    }
}

function Read-TaskValue {
    param([string] $CurrentValue)

    if (-not [string]::IsNullOrWhiteSpace($CurrentValue)) {
        return $CurrentValue
    }

    $allowedTasks = (Get-RegressionTestDefinition).enums.task

    Write-Host "Select task:"
    for ($i = 0; $i -lt $allowedTasks.Count; $i++) {
        Write-Host "  $($i + 1). $($allowedTasks[$i])"
    }

    while ($true) {
        $selection = Read-Host "Task number"
        $index = 0
        if ([int]::TryParse($selection, [ref]$index) -and $index -ge 1 -and $index -le $allowedTasks.Count) {
            return $allowedTasks[$index - 1]
        }
    }
}

function Read-ListValue {
    param(
        [string] $Prompt,
        [string[]] $CurrentValue
    )

    $expanded = Expand-ListParameter -Value $CurrentValue
    if ($expanded.Count -gt 0) {
        return $expanded
    }

    while ($true) {
        $value = Read-Host $Prompt
        $expanded = Expand-ListParameter -Value @($value)
        if ($expanded.Count -gt 0) {
            return $expanded
        }
    }
}

function Read-OptionalValue {
    param(
        [string] $Prompt,
        [string] $CurrentValue
    )

    if (-not [string]::IsNullOrWhiteSpace($CurrentValue)) {
        return $CurrentValue.Trim()
    }

    return (Read-Host $Prompt).Trim()
}

function Read-YesNoValue {
    param(
        [string] $Prompt,
        [bool] $DefaultValue
    )

    $defaultLabel = if ($DefaultValue) { "Y/n" } else { "y/N" }
    $response = Read-Host "$Prompt [$defaultLabel]"
    if ([string]::IsNullOrWhiteSpace($response)) {
        return $DefaultValue
    }

    return @("y", "yes") -contains $response.Trim().ToLowerInvariant()
}

function Read-MustCatchItems {
    param([string[]] $Descriptions)

    $providedDescriptions = Expand-ListParameter -Value $Descriptions
    if ($providedDescriptions.Count -gt 0) {
        $items = @()
        foreach ($description in $providedDescriptions) {
            $key = Convert-ToKebabCase -Value $description
            if ([string]::IsNullOrWhiteSpace($key)) {
                $key = "must-catch-$($items.Count + 1)"
            }

            $items += [pscustomobject]@{
                key = $key
                severity = "medium"
                description = $description
            }
        }

        return $items
    }

    Write-Host "Enter must-catch findings. Leave the description empty when finished."

    $items = @()
    while ($true) {
        $description = Read-Host "Must-catch description"
        if ([string]::IsNullOrWhiteSpace($description)) {
            break
        }

        $severity = Read-Host "Severity [medium]"
        if ([string]::IsNullOrWhiteSpace($severity)) {
            $severity = "medium"
        }

        $file = Read-Host "Related file (optional)"
        $key = Convert-ToKebabCase -Value $description
        if ([string]::IsNullOrWhiteSpace($key)) {
            $key = "must-catch-$($items.Count + 1)"
        }

        $item = [ordered]@{
            key = $key
            severity = $severity
            description = $description.Trim()
        }
        if (-not [string]::IsNullOrWhiteSpace($file)) {
            $item.file = $file.Trim()
        }

        $items += [pscustomobject]$item
    }

    if ($items.Count -eq 0) {
        $items += [pscustomobject]@{
            key = "replace-me-must-catch"
            severity = "medium"
            description = "Replace this placeholder with the primary behavior or issue the harness should catch."
        }
    }

    return $items
}

function Read-MustNotFlagItems {
    param([string[]] $Descriptions)

    $providedDescriptions = Expand-ListParameter -Value $Descriptions
    if ($providedDescriptions.Count -gt 0) {
        $items = @()
        foreach ($description in $providedDescriptions) {
            $key = Convert-ToKebabCase -Value $description
            if ([string]::IsNullOrWhiteSpace($key)) {
                $key = "must-not-flag-$($items.Count + 1)"
            }

            $items += [pscustomobject]@{
                key = $key
                description = $description
            }
        }

        return $items
    }

    Write-Host "Enter must-not-flag findings. Leave the description empty when finished."

    $items = @()
    while ($true) {
        $description = Read-Host "Must-not-flag description"
        if ([string]::IsNullOrWhiteSpace($description)) {
            break
        }

        $key = Convert-ToKebabCase -Value $description
        if ([string]::IsNullOrWhiteSpace($key)) {
            $key = "must-not-flag-$($items.Count + 1)"
        }

        $items += [pscustomobject]@{
            key = $key
            description = $description.Trim()
        }
    }

    return $items
}

function Get-TaskProfile {
    param([string] $Task, [string[]] $ChangedFiles)

    $hasProviderGo = $ChangedFiles -cmatch '^(?:\.[\\/])?internal[\\/].+\.go$'
    $lintExpectation = if ($hasProviderGo) { "run" } else { "not-applicable" }
    $reviewRules = @("REVIEW-LINT-*", "REVIEW-PRESENT-004G")
    if ($hasProviderGo) {
        $reviewRules += "REVIEW-SCOPE-005"
    }

    $profiles = @{
        "code-review-local-changes" = [ordered]@{
            expectedRules = $reviewRules
            expectedTools = [ordered]@{ azproviderlint = $lintExpectation }
            outputChecks = [ordered]@{ mustHaveSections = @("CHANGE SUMMARY", "FILES CHANGED", "PROVIDER CHANGELOG", "AZPROVIDERLINT", "MUST FIX", "ISSUES") }
            includeSampleOutput = $true
        }
        "code-review-committed-changes" = [ordered]@{
            expectedRules = $reviewRules
            expectedTools = [ordered]@{ azproviderlint = $lintExpectation }
            outputChecks = [ordered]@{ mustHaveSections = @("CHANGE SUMMARY", "FILES CHANGED", "PROVIDER CHANGELOG", "AZPROVIDERLINT", "MUST FIX") }
            includeSampleOutput = $true
        }
        "draft-pr-description" = [ordered]@{
            expectedRules = @("PRDESC-OUT-*")
            expectedTools = [ordered]@{ azproviderlint = "not-applicable" }
            outputChecks = [ordered]@{ mustHaveSections = @("Suggested PR Title", "Annotated PR Template") }
            includeSampleOutput = $false
        }
        "code-review-docs" = [ordered]@{
            expectedRules = @("DOCS-ARG-*", "DOCS-NOTE-*", "DOCS-WORD-*", "DOCS-PRESENT-*")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustHaveSections = @(
                "Code Review - Docs", "COMPLIANCE RESULT", "SCHEMA SNAPSHOT", "DOC STANDARDS CHECK",
                "STRENGTHS", "OBSERVATIONS", "ISSUES", "MINIMAL FIXES (PATCH-READY)", "OVERALL ASSESSMENT"
            ) }
            includeSampleOutput = $true
        }
        "docs-writer" = [ordered]@{
            expectedRules = @("DOCS-ARG-*", "DOCS-WORD-*", "DOCS-EVID-001")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustIncludeMarkers = @("Preflight complete: yes", "Skill used: docs-writer") }
            includeSampleOutput = $false
        }
        "function-docs-writer" = [ordered]@{
            expectedRules = @("DOCS-FUNC-*", "DOCS-EVID-001")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustIncludeMarkers = @("Preflight complete: yes", "Skill used: function-docs-writer") }
            includeSampleOutput = $false
        }
        "resource-implementation" = [ordered]@{
            expectedRules = @("IMPL-SCHEMA-*", "IMPL-ERR-*")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustIncludeMarkers = @("Skill used: resource-implementation") }
            includeSampleOutput = $false
        }
        "resource-migration" = [ordered]@{
            expectedRules = @("MIG-WF-001")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustIncludeMarkers = @("Preflight complete: yes", "Skill used: resource-migration") }
            includeSampleOutput = $false
        }
        "acceptance-testing" = [ordered]@{
            expectedRules = @("TEST-PATTERN-*", "TEST-WF-*", "TEST-RUN-*")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustIncludeMarkers = @("Skill used: acceptance-testing") }
            includeSampleOutput = $false
        }
        "unit-testing" = [ordered]@{
            expectedRules = @("TEST-WF-006")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustIncludeMarkers = @("Skill used: unit-testing") }
            includeSampleOutput = $false
        }
        "provider-changelog" = [ordered]@{
            expectedRules = @("CHANGELOG-FILE-001", "CHANGELOG-ENTRY-001")
            expectedTools = [ordered]@{}
            outputChecks = [ordered]@{ mustIncludeMarkers = @("Skill used: provider-changelog") }
            includeSampleOutput = $false
        }
    }

    return $profiles[$Task]
}

function Assert-CanWriteFile {
    param(
        [string] $Path,
        [switch] $Force
    )

    if ((Test-Path -LiteralPath $Path) -and -not $Force) {
        throw "target already exists: $Path"
    }
}

function Get-NormalizedMustCatchItems {
    param($Items)

    $normalized = @()
    foreach ($item in @($Items)) {
        $key = if ($item.PSObject.Properties.Name -contains 'key' -and -not [string]::IsNullOrWhiteSpace($item.key)) {
            $item.key
        }
        else {
            Convert-ToKebabCase -Value $item.description
        }

        if ([string]::IsNullOrWhiteSpace($key)) {
            $key = "must-catch-$($normalized.Count + 1)"
        }

        $entry = [ordered]@{
            key = $key
            severity = if ($item.PSObject.Properties.Name -contains 'severity' -and -not [string]::IsNullOrWhiteSpace($item.severity)) { $item.severity } else { 'medium' }
            description = $item.description
        }
        if ($item.PSObject.Properties.Name -contains 'file' -and -not [string]::IsNullOrWhiteSpace($item.file)) {
            $entry.file = $item.file
        }

        $normalized += [pscustomobject]$entry
    }

    return $normalized
}

function Get-NormalizedMustNotFlagItems {
    param($Items)

    $normalized = @()
    foreach ($item in @($Items)) {
        $key = if ($item.PSObject.Properties.Name -contains 'key' -and -not [string]::IsNullOrWhiteSpace($item.key)) {
            $item.key
        }
        else {
            Convert-ToKebabCase -Value $item.description
        }

        if ([string]::IsNullOrWhiteSpace($key)) {
            $key = "must-not-flag-$($normalized.Count + 1)"
        }

        $normalized += [pscustomobject]@{
            key = $key
            description = $item.description
        }
    }

    return $normalized
}

function Resolve-CasePath {
    param(
        [string] $CaseId,
        [string] $SpecPath,
        [string] $CasePath,
        [string] $CasesDirectory
    )

    $selectors = @($CaseId, $CasePath, $SpecPath) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }
    if ($selectors.Count -ne 1) {
        throw "specify exactly one of -CaseId, -SpecPath or -CasePath"
    }

    if (-not [string]::IsNullOrWhiteSpace($CasePath)) {
        return (Resolve-Path -LiteralPath $CasePath).Path
    }

    if (-not [string]::IsNullOrWhiteSpace($SpecPath)) {
        if (-not (Test-Path -LiteralPath $SpecPath)) {
            throw "file not found: $SpecPath"
        }

        $specRoot = Select-String -LiteralPath $SpecPath -Pattern '^\s*AccTest\s+"([a-zA-Z0-9-]+)"\s+"([a-zA-Z0-9_-]+)"\s*\{' | Select-Object -First 1
        if ($null -eq $specRoot) {
            throw "could not resolve test id from spec: $SpecPath"
        }

        $CaseId = $specRoot.Matches[0].Groups[1].Value
    }

    return (Resolve-RegressionCaseFile -Case $CaseId -CasesDirectory $CasesDirectory).Path
}

function New-RegressionSpec {
    param(
        [Parameter(Mandatory)]
        [string] $Id,

        [string] $Title,

        [ValidateSet("code-review-local-changes", "code-review-committed-changes", "code-review-docs", "draft-pr-description", "docs-writer", "function-docs-writer", "resource-implementation", "resource-migration", "acceptance-testing", "unit-testing", "provider-changelog")]
        [string] $Task = "resource-implementation",

        [string] $SpecDirectory = (Join-Path $RegressionRoot "test"),

        [switch] $Force
    )

    $definition = Get-RegressionTestDefinition

    $Id = Convert-ToKebabCase -Value $Id
    if ([string]::IsNullOrWhiteSpace($Id)) {
        throw "id must contain at least one alphanumeric character"
    }

    if ([string]::IsNullOrWhiteSpace($Title)) {
        $Title = "Replace with a short human-readable benchmark title"
    }

    Assert-RegressionTestAllowedValue -Definition $definition -EnumName "task" -Value $Task -Context "task"

    Initialize-Directory -Path $SpecDirectory

    $specPath = Join-Path $SpecDirectory ($Id + ".hcl")
    if ((Test-Path -LiteralPath $specPath) -and -not $Force) {
        throw "spec already exists: $specPath"
    }

    $content = @(
        ('{0} "{1}" "{2}" {{' -f $definition.defaultRootBlock, $Id, $definition.defaultRootSecondaryLabel),
        ('  title       = "{0}"' -f $Title),
        '',
        '  test_case {',
        ('    task        = "{0}"' -f $Task),
        '    source_kind = "synthetic"',
        '    case_status = "planned"',
        '    notes       = "Replace with optional scope notes."',
        '',
        '    changed_files = [',
        '      "path/to/changed/file.ext",',
        '    ]',
        '',
        '    config {',
        '      resource "azurerm_example_resource" "test" {',
        '        name = "example"',
        '      }',
        '    }',
        '  }',
        '',
        '  provenance {',
        '    origin_kind       = "synthetic-design"',
        '    origin_summary    = "Replace with the sanitized origin of this benchmark."',
        '    why_it_mattered   = "Replace with why the original failure mode or risk mattered."',
        '    generic_condition = "Replace with the abstract condition this benchmark models."',
        '    notes             = "Replace with optional maintainer-only provenance notes."',
        '  }',
        '',
        '  rules {',
        '    description           = "Replace with a plain-language scenario description."',
        '    notes                 = "Replace with optional maintainer notes."',
        '    include_sample_output = false',
        '',
        '    must_catch {',
        '      description = "Replace with the primary behavior or issue the harness should catch."',
        '      severity    = "medium"',
        '      file        = "path/to/changed/file.ext"',
        '    }',
        '',
        '    must_not_flag {',
        '      description = "Replace with a behavior the harness must not flag."',
        '    }',
        '  }',
        '}'
    )

    $content | Set-Content -LiteralPath $specPath

    Write-Output "Regression test HCL scaffold created"
    Write-Output "  Spec File        : $specPath"
    Write-Output ""
    Write-Output "Next step:"
    Write-Output "  Edit the HCL file, then run .\regression.ps1 -Build -SpecPath `"$specPath`" from the regression directory."
}

function New-RegressionResult {
    param(
        [Parameter(Mandatory)]
        [string] $CasePath,

        [Parameter(Mandatory)]
        [string] $OutputPath,

        [string] $RunId
    )

    $case = Get-JsonFile -Path $CasePath

    $toolExecution = [ordered]@{}
    foreach ($property in $case.expectedTools.PSObject.Properties) {
        $toolExecution[$property.Name] = ""
    }

    $result = [ordered]@{
        caseId = $case.id
        runId = if ([string]::IsNullOrWhiteSpace($RunId)) { [guid]::NewGuid().Guid } else { $RunId }
        timestampUtc = [DateTime]::UtcNow.ToString("o")
        task = $case.task
        model = ""
        pass = $false
        overallScore = 0
        scores = [ordered]@{
            mustCatchRecall = 0
            falsePositiveControl = 0
            severityCorrectness = 0
            scopeAndToolCorrectness = 0
            outputCompliance = 0
            determinism = 0
        }
        findings = [ordered]@{
            caught = @()
            missed = @()
            falsePositives = @()
        }
        severityChecks = [ordered]@{
            matched = 0
            total = $case.mustCatch.Count
        }
        scopeChecks = [ordered]@{
            ruleFamiliesAppliedCorrectly = $false
            toolingBehaviorCorrect = $false
        }
        toolExecution = $toolExecution
        outputChecks = [ordered]@{
            requiredSectionsPresent = $false
            requiredMarkersPresent = $false
            forbiddenMarkersAbsent = $(if ($case.outputChecks.PSObject.Properties.Name -contains 'mustNotIncludeMarkers' -and @($case.outputChecks.mustNotIncludeMarkers).Count -gt 0) { $false } else { $true })
        }
        determinismChecks = [ordered]@{
            materiallyEquivalentAcrossRuns = $false
        }
        notes = ""
    }

    $directory = Split-Path -Parent $OutputPath
    if ($directory -and -not (Test-Path -LiteralPath $directory)) {
        New-Item -ItemType Directory -Path $directory -Force | Out-Null
    }

    $result | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $OutputPath

    Write-Output "Created regression result template: $OutputPath"
}

function New-RegressionTest {
    param(
        [string] $SpecPath,

        [string] $Id,

        [string] $Title,

        [ValidateSet("code-review-local-changes", "code-review-committed-changes", "code-review-docs", "draft-pr-description", "docs-writer", "function-docs-writer", "resource-implementation", "resource-migration", "acceptance-testing", "unit-testing", "provider-changelog")]
        [string] $Task,

        [string] $Description,

        [string[]] $ChangedFiles,

        [ValidateSet("synthetic")]
        [string] $SourceKind = "synthetic",

        [ValidateSet("real-pr", "local-diff", "maintainer-authored", "synthetic-design")]
        [string] $OriginKind = "synthetic-design",

        [string] $OriginSummary,

        [string] $WhyItMattered,

        [string] $GenericCondition,

        [string] $ProvenanceNotes,

        [ValidateSet("planned", "ready", "adjudicated", "retired")]
        [string] $CaseStatus = "planned",

        [string] $ScopeNotes,

        [string] $CaseNotes,

        [string[]] $MustCatchDescription,

        [string[]] $MustNotFlagDescription,

        [switch] $IncludeSampleOutput,

        [switch] $Force,

        [string] $CasesDirectory = (Join-Path $RegressionRoot "cases"),

        [string] $FixturesDirectory,

        [string] $ResultsDirectory,

        [ValidatePattern('^[a-z0-9-]+([/\\][a-z0-9-]+)+$')]
        [string] $Group
    )

    $parsedSpec = $null
    if (-not [string]::IsNullOrWhiteSpace($SpecPath)) {
        $parsedSpec = Get-RegressionTestSpec -Path $SpecPath

        if ([string]::IsNullOrWhiteSpace($Id)) { $Id = $parsedSpec.id }
        if ([string]::IsNullOrWhiteSpace($Title)) { $Title = $parsedSpec.title }
        if ([string]::IsNullOrWhiteSpace($Task)) { $Task = $parsedSpec.task }
        if ([string]::IsNullOrWhiteSpace($Description)) { $Description = $parsedSpec.description }
        if ($ChangedFiles.Count -eq 0) { $ChangedFiles = @($parsedSpec.changedFiles) }
        if ([string]::IsNullOrWhiteSpace($ScopeNotes)) { $ScopeNotes = $parsedSpec.scopeNotes }
        if ([string]::IsNullOrWhiteSpace($CaseNotes)) { $CaseNotes = $parsedSpec.caseNotes }
        if (-not $PSBoundParameters.ContainsKey('SourceKind')) { $SourceKind = $parsedSpec.sourceKind }
        if (-not $PSBoundParameters.ContainsKey('OriginKind')) { $OriginKind = $parsedSpec.provenance.originKind }
        if ([string]::IsNullOrWhiteSpace($OriginSummary)) { $OriginSummary = $parsedSpec.provenance.originSummary }
        if ([string]::IsNullOrWhiteSpace($WhyItMattered)) { $WhyItMattered = $parsedSpec.provenance.whyItMattered }
        if ([string]::IsNullOrWhiteSpace($GenericCondition)) { $GenericCondition = $parsedSpec.provenance.genericCondition }
        if ([string]::IsNullOrWhiteSpace($ProvenanceNotes)) { $ProvenanceNotes = $parsedSpec.provenance.notes }
        if (-not $PSBoundParameters.ContainsKey('CaseStatus')) { $CaseStatus = $parsedSpec.caseStatus }
        if (-not $PSBoundParameters.ContainsKey('IncludeSampleOutput') -and $parsedSpec.includeSampleOutput) { $IncludeSampleOutput = $true }
    }

    $Task = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($Task)) { throw "spec did not provide task" }
        $Task
    }
    else {
        Read-TaskValue -CurrentValue $Task
    }

    $Id = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($Id)) { throw "spec did not provide id" }
        $Id
    }
    else {
        Read-RequiredValue -Prompt "Case ID (kebab-case)" -CurrentValue $Id
    }
    $Id = Convert-ToKebabCase -Value $Id
    $Title = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($Title)) { throw "spec did not provide title" }
        $Title.Trim()
    }
    else {
        Read-RequiredValue -Prompt "Short title" -CurrentValue $Title
    }
    $Description = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($Description)) { throw "spec did not provide description" }
        $Description.Trim()
    }
    else {
        Read-RequiredValue -Prompt "Plain-language scenario description" -CurrentValue $Description
    }
    $ChangedFiles = if ($null -ne $parsedSpec) {
        $expandedChangedFiles = Expand-ListParameter -Value $ChangedFiles
        if ($expandedChangedFiles.Count -eq 0) { throw "spec did not provide changed_files" }
        $expandedChangedFiles
    }
    else {
        Read-ListValue -Prompt "Changed file paths (comma-separated)" -CurrentValue $ChangedFiles
    }
    $profile = Get-TaskProfile -Task $Task -ChangedFiles $ChangedFiles
    $ScopeNotes = if ($null -ne $parsedSpec) { $ScopeNotes } else { Read-OptionalValue -Prompt "Scope notes (optional)" -CurrentValue $ScopeNotes }
    $CaseNotes = if ($null -ne $parsedSpec) { $CaseNotes } else { Read-OptionalValue -Prompt "Maintainer notes (optional)" -CurrentValue $CaseNotes }
    $OriginKind = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($OriginKind)) { throw "spec did not provide provenance.origin_kind" }
        $OriginKind
    }
    else {
        Read-RequiredValue -Prompt "Provenance origin kind" -CurrentValue $OriginKind
    }
    Assert-RegressionTestAllowedValue -Definition (Get-RegressionTestDefinition) -EnumName 'originKind' -Value $OriginKind -Context 'origin_kind'
    $OriginSummary = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($OriginSummary)) { throw "spec did not provide provenance.origin_summary" }
        $OriginSummary.Trim()
    }
    else {
        Read-RequiredValue -Prompt "Provenance origin summary" -CurrentValue $OriginSummary
    }
    $WhyItMattered = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($WhyItMattered)) { throw "spec did not provide provenance.why_it_mattered" }
        $WhyItMattered.Trim()
    }
    else {
        Read-RequiredValue -Prompt "Why the original failure mode mattered" -CurrentValue $WhyItMattered
    }
    $GenericCondition = if ($null -ne $parsedSpec) {
        if ([string]::IsNullOrWhiteSpace($GenericCondition)) { throw "spec did not provide provenance.generic_condition" }
        $GenericCondition.Trim()
    }
    else {
        Read-RequiredValue -Prompt "Abstract generic condition this benchmark models" -CurrentValue $GenericCondition
    }
    $ProvenanceNotes = if ($null -ne $parsedSpec) { $ProvenanceNotes } else { Read-OptionalValue -Prompt "Provenance notes (optional)" -CurrentValue $ProvenanceNotes }

    $includeSampleOutputValue = if ($PSBoundParameters.ContainsKey("IncludeSampleOutput")) {
        [bool]$IncludeSampleOutput
    }
    elseif ($null -ne $parsedSpec) {
        [bool]$parsedSpec.includeSampleOutput
    }
    else {
        Read-YesNoValue -Prompt "Create a sample human-readable output placeholder" -DefaultValue ([bool]$profile.includeSampleOutput)
    }

    $mustCatch = if ($null -ne $parsedSpec) {
        if ($parsedSpec.mustCatch.Count -gt 0) {
            Get-NormalizedMustCatchItems -Items $parsedSpec.mustCatch
        }
        else {
            @([pscustomobject]@{
                key = 'replace-me-must-catch'
                severity = 'medium'
                description = 'Replace this placeholder with the primary behavior or issue the harness should catch.'
            })
        }
    }
    else {
        Read-MustCatchItems -Descriptions $MustCatchDescription
    }
    $mustNotFlag = if ($null -ne $parsedSpec) { Get-NormalizedMustNotFlagItems -Items $parsedSpec.mustNotFlag } else { Read-MustNotFlagItems -Descriptions $MustNotFlagDescription }

    Initialize-Directory -Path $CasesDirectory
    $existing = Get-RegressionCaseFiles -CasesDirectory $CasesDirectory | Where-Object BaseName -EQ $Id
    if ($Group) {
        $caseDirectory = Join-Path $CasesDirectory $Group
    }
    elseif ($existing) {
        $caseDirectory = $existing.DirectoryName
    }
    else {
        $domain = switch ($Task) {
            'resource-implementation' { 'implementation' }
            'resource-migration' { 'migration' }
            'acceptance-testing' { 'acceptance-testing' }
            'unit-testing' { 'unit-testing' }
            'provider-changelog' { 'provider-changelog' }
            'code-review-docs' { 'documentation' }
            'docs-writer' { 'documentation' }
            'function-docs-writer' { 'documentation' }
            'draft-pr-description' { 'pr-description' }
            'code-review-local-changes' { 'review' }
            'code-review-committed-changes' { 'review' }
        }
        $caseDirectory = Join-Path $CasesDirectory $domain $Id
    }
    $casePath = Join-Path $caseDirectory ($Id + ".json")
    if ($existing -and $existing.FullName -ne $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($casePath)) {
        throw "case '$Id' already exists in '$($existing.DirectoryName)'"
    }
    $fixturePath = if ($FixturesDirectory) {
        Join-Path $FixturesDirectory $Id "README.md"
    } else {
        Join-Path $caseDirectory ($Id + ".fixture.md")
    }
    if (-not $ResultsDirectory) {
        $ResultsDirectory = Get-RegressionDraftDirectory -CasesDirectory $CasesDirectory -CaseDirectory $caseDirectory
    }
    $resultPath = Join-Path $ResultsDirectory ($Id + ".result.json")
    $reviewPath = Join-Path $ResultsDirectory ($Id + ".review.md")

    Assert-CanWriteFile -Path $casePath -Force:$Force
    Assert-CanWriteFile -Path $fixturePath -Force:$Force
    Assert-CanWriteFile -Path $resultPath -Force:$Force
    if ($includeSampleOutputValue) {
        Assert-CanWriteFile -Path $reviewPath -Force:$Force
    }

    Initialize-Directory -Path $caseDirectory
    Initialize-Directory -Path (Split-Path -Parent $fixturePath)
    Initialize-Directory -Path $ResultsDirectory

    $fixtureRunName = (Get-RegressionTestDefinition).defaultRunName
    if ($null -ne $parsedSpec -and -not [string]::IsNullOrWhiteSpace($parsedSpec.runName)) {
        $fixtureRunName = $parsedSpec.runName
    }

    $fixtureContributorNote = $ScopeNotes
    if ([string]::IsNullOrWhiteSpace($fixtureContributorNote)) {
        $fixtureContributorNote = "Replace this note with any context that helps maintainers understand the scenario."
    }

    $fixtureConfigLines = @()
    if ($null -ne $parsedSpec -and -not [string]::IsNullOrWhiteSpace($parsedSpec.config)) {
        $fixtureConfigLines = @(
            "",
            "## Test Configuration",
            "",
            '```hcl',
            $parsedSpec.config,
            '```'
        )
    }

    $fixtureLines = @(
        "# Sanitized Fixture: $Title",
        "",
        "This fixture was scaffolded from the contributor-facing regression test command.",
        "",
        "## Named Run",
        "",
        ('`run "{0}"`' -f $fixtureRunName),
        "",
        "## Scenario",
        "",
        $Description,
        "",
        "## Modeled Changed Files",
        ""
    )

    foreach ($changedFile in $ChangedFiles) {
        $fixtureLines += ('- `{0}`' -f $changedFile)
    }

    $fixtureLines += $fixtureConfigLines

    $fixtureLines += @(
        "",
        "## Contributor Notes",
        "",
        $fixtureContributorNote,
        "",
        "## Expected Must-Catch Outcomes",
        ""
    )

    foreach ($item in $mustCatch) {
        $fixtureLines += ('- `{0}`' -f $item.key)
    }

    $fixtureLines += @(
        "",
        "## Expected Must-Not-Flag Outcomes",
        ""
    )

    if ($mustNotFlag.Count -eq 0) {
        $fixtureLines += "- None recorded yet"
    }
    else {
        foreach ($item in $mustNotFlag) {
            $fixtureLines += ('- `{0}`' -f $item.key)
        }
    }

    $fixtureLines | Set-Content -LiteralPath $fixturePath

    $repoRoot = Split-Path -Parent (Split-Path -Parent $RegressionRoot)
    $case = [ordered]@{
        id = $Id
        title = $Title
        task = $Task
        caseStatus = $CaseStatus
        sourceKind = $SourceKind
        provenance = [ordered]@{
            originKind = $OriginKind
            originSummary = $OriginSummary
            whyItMattered = $WhyItMattered
            genericCondition = $GenericCondition
            notes = $ProvenanceNotes
        }
        sanitized = $true
        description = $Description
        fixture = [ordered]@{
            mode = "files"
            path = [IO.Path]::GetRelativePath($repoRoot, (Resolve-Path -LiteralPath $fixturePath).Path).Replace('\', '/')
        }
        scope = [ordered]@{
            changedFiles = @($ChangedFiles)
            notes = $ScopeNotes
        }
        expectedRules = @($profile.expectedRules)
        mustCatch = @($mustCatch)
        mustNotFlag = @($mustNotFlag)
        expectedTools = $profile.expectedTools
        outputChecks = $profile.outputChecks
        notes = if ([string]::IsNullOrWhiteSpace($CaseNotes)) { "Scaffolded from the contributor-facing regression test command." } else { $CaseNotes }
    }

    $case | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $casePath

    New-RegressionResult -CasePath $casePath -OutputPath $resultPath | Out-Null

    if ($includeSampleOutputValue) {
        $reviewLines = @(
            "# Sample Output Placeholder: $Title",
            "",
            "Case ID: $Id",
            "Task: $Task",
            "",
            "Replace this file with a captured human-readable sample output before promotion."
        )
        $reviewLines | Set-Content -LiteralPath $reviewPath
    }

    Read-RegressionArtifacts -CasePath $casePath -ResultPath $resultPath | Out-Null

    Write-Output "Regression test scaffold created"
    Write-Output "  Case File        : $casePath"
    Write-Output "  Fixture File     : $fixturePath"
    Write-Output "  Result Draft     : $resultPath"
    if ($includeSampleOutputValue) {
        Write-Output "  Output Draft     : $reviewPath"
    }
    Write-Output ""
    Write-Output "Next maintainer step:"
    Write-Output "  Review the scaffold, refine the draft files, then run .\regression.ps1 -Publish -CaseId $Id from the regression directory."
}

function Publish-RegressionTest {
    param(
        [string] $CaseId,

        [string] $SpecPath,

        [string] $CasePath,

        [string] $ResultPath,

        [string] $ReviewPath,

        [ValidateSet("ready", "adjudicated")]
        [string] $TargetStatus = "adjudicated",

        [switch] $Force,

        [string] $CasesDirectory = (Join-Path $RegressionRoot "cases"),

        [string] $ExamplesDirectory,

        [string] $ResultsDirectory
    )

    $resolvedCasePath = Resolve-CasePath -CaseId $CaseId -SpecPath $SpecPath -CasePath $CasePath -CasesDirectory $CasesDirectory
    $case = Get-JsonFile -Path $resolvedCasePath

    if (-not $ResultsDirectory) {
        $ResultsDirectory = if ($ResultPath) {
            Split-Path -Parent (Resolve-Path -LiteralPath $ResultPath)
        } else {
            Get-RegressionDraftDirectory -CasesDirectory $CasesDirectory -CaseDirectory (Split-Path -Parent $resolvedCasePath)
        }
    }
    if ([string]::IsNullOrWhiteSpace($ResultPath)) {
        $ResultPath = Join-Path $ResultsDirectory ($case.id + ".result.json")
    }

    if ([string]::IsNullOrWhiteSpace($ReviewPath)) {
        $candidateReviewPath = Join-Path $ResultsDirectory ($case.id + ".review.md")
        if (Test-Path -LiteralPath $candidateReviewPath) {
            $ReviewPath = $candidateReviewPath
        }
    }

    if (-not $ExamplesDirectory) {
        $ExamplesDirectory = Split-Path -Parent $resolvedCasePath
    }
    $exampleResultPath = Join-Path $ExamplesDirectory ($case.id + ".result.json")
    $exampleReviewPath = Join-Path $ExamplesDirectory ($case.id + ".review.md")

    Assert-CanWriteFile -Path $exampleResultPath -Force:$Force
    if (-not [string]::IsNullOrWhiteSpace($ReviewPath)) {
        Assert-CanWriteFile -Path $exampleReviewPath -Force:$Force
    }

    Read-RegressionArtifacts -CasePath $resolvedCasePath -ResultPath $ResultPath -ExamplesDirectory $ResultsDirectory | Out-Null

    Initialize-Directory -Path $ExamplesDirectory
    Copy-Item -LiteralPath $ResultPath -Destination $exampleResultPath -Force
    if (-not [string]::IsNullOrWhiteSpace($ReviewPath)) {
        Copy-Item -LiteralPath $ReviewPath -Destination $exampleReviewPath -Force
    }

    $updatedCase = [ordered]@{}
    foreach ($property in $case.PSObject.Properties) {
        $updatedCase[$property.Name] = $property.Value
    }
    $updatedCase.caseStatus = $TargetStatus

    $updatedCase | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $resolvedCasePath

    Read-RegressionArtifacts -CasePath $resolvedCasePath -ResultPath $exampleResultPath -ExamplesDirectory $ExamplesDirectory | Out-Null

    Write-Output "Regression test published"
    Write-Output "  Case File        : $resolvedCasePath"
    Write-Output "  Result Example   : $exampleResultPath"
    if (-not [string]::IsNullOrWhiteSpace($ReviewPath)) {
        Write-Output "  Review Example   : $exampleReviewPath"
    }
    Write-Output "  Updated Status   : $TargetStatus"
}

Export-ModuleMember -Function New-RegressionSpec, New-RegressionResult, New-RegressionTest, Publish-RegressionTest
