Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Import-Module (Join-Path $PSScriptRoot '../shared/HostedToolkit.Helpers.psm1')
Import-Module (Join-Path $PSScriptRoot '../shared/HostedAdoption.psm1')

function Get-ProtectedCatalogProjection {
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Rules,
        [Parameter(Mandatory)][string]$RepositoryRoot,
        [Parameter(Mandatory)][object]$TokenPolicy
    )
    $root = [IO.Path]::GetFullPath($RepositoryRoot).TrimEnd('\', '/')
    $prefix = $root + [IO.Path]::DirectorySeparatorChar
    return [ordered]@{
        protectedRules = @($Rules | ForEach-Object {
            [ordered]@{
                id = [string]$_.id; status = 'protected'; surfaceId = [string]$_.surfaceId
                title = [string]$_.title; text = [string]$_.text; provenance = [string]$_.provenance
                protectionReason = [string]$_.protectionReason; impact = 100
                guardedTokens = [int][Math]::Ceiling([Math]::Ceiling(([string]$_.text).Length / 4.0) * (1 + $TokenPolicy.policy.safetyMarginPercent / 100.0))
                sourcePath = [string]$_.sourcePath; contentSha256 = [string]$_.contentSha256
            }
        })
        protectedRuleFiles = @($Rules | Group-Object sourcePath | Sort-Object Name | ForEach-Object {
            $sourcePath = [string]$_.Name
            $resolved = [IO.Path]::GetFullPath((Join-Path $root $sourcePath))
            if (-not $resolved.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
                throw "Protected rule source path escapes the repository root: $sourcePath"
            }
            if (-not (Test-Path -LiteralPath $resolved -PathType Leaf)) {
                throw "Protected rule source file was not found: $sourcePath"
            }
            $surfaces = @($_.Group | ForEach-Object { [string]$_.surfaceId } | Sort-Object -Unique)
            if ($surfaces.Count -ne 1) { throw "Protected rule source file must contain rules for exactly one surface: $sourcePath" }
            $snapshot = Get-FileSnapshot -Path $resolved
            [ordered]@{
                path = $sourcePath.Replace([IO.Path]::DirectorySeparatorChar, '/'); surfaceId = $surfaces[0]
                content = $snapshot.Content; contentSha256 = $snapshot.Sha256
                ruleIds = @($_.Group | ForEach-Object { [string]$_.id } | Sort-Object)
            }
        })
    }
}

function Get-WorkbenchCatalogProjection {
    param(
        [Parameter(Mandatory)][string]$RepositoryRoot,
        [Parameter(Mandatory)][object]$Catalog,
        [Parameter(Mandatory)][object]$ProtectedRules,
        [Parameter(Mandatory)][object]$TokenPolicy
    )
    $rules = @{}
    foreach ($rule in $Catalog.rules) {
        if ($rules.ContainsKey([string]$rule.id)) { throw "Duplicate Hosted rule ID: $($rule.id)" }
        $rules[[string]$rule.id] = $rule
    }
    $locations = @{}
    foreach ($surface in $Catalog.surfaces) {
        foreach ($section in $surface.sections) {
            foreach ($id in $section.ruleIds) {
                if (-not $rules.ContainsKey([string]$id)) { throw "Hosted catalog surface references unknown rule ID: $id" }
                if ($rules[[string]$id].status -cne 'active') { throw "Hosted catalog surface references non-active rule ID: $id" }
                if ($locations.ContainsKey([string]$id)) { throw "Active Hosted rule is placed more than once: $id" }
                $locations[[string]$id] = [ordered]@{ surfaceId = [string]$surface.id; sectionHeading = [string]$section.heading }
            }
        }
    }
    $protectedIds = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach ($rule in $ProtectedRules.rules) {
        if (-not $protectedIds.Add([string]$rule.id) -or $rules.ContainsKey([string]$rule.id)) {
            throw "Protected rule ID collides with another catalog rule: $($rule.id)"
        }
        if (@($Catalog.surfaces | Where-Object id -CEQ $rule.surfaceId).Count -ne 1) {
            throw "Protected rule $($rule.id) references an unknown surface: $($rule.surfaceId)"
        }
    }
    $projection = @($Catalog.rules | ForEach-Object {
        $id = [string]$_.id
        if ($_.status -ceq 'active' -and -not $locations.ContainsKey($id)) { throw "Active Hosted rule is not placed: $id" }
        $projected = [ordered]@{
            id = $id; origin = [string]$_.origin; status = [string]$_.status; text = [string]$_.text
            provenance = @($_.provenance); evidenceIds = @($_.evidenceIds)
            canonicalCandidate = $Catalog.canonicalCandidateMappings.$id
            placements = @($(if ($locations.ContainsKey($id)) { $locations[$id] }))
        }
        foreach ($name in @('implementationModels', 'documentationGap', 'selectionFactors', 'selectionRationale')) {
            if ($_.PSObject.Properties[$name]) { $projected[$name] = $_.$name }
        }
        if ($_.status -ceq 'retired') {
            $projected.retirementReason = [string]$_.retirementReason
            $projected.lastPlacement = $_.lastPlacement
        }
        $projected
    })
    $protected = Get-ProtectedCatalogProjection -Rules @($ProtectedRules.rules) -RepositoryRoot $RepositoryRoot -TokenPolicy $TokenPolicy
    return [ordered]@{ rules = $projection; protectedRules = $protected.protectedRules; protectedRuleFiles = $protected.protectedRuleFiles }
}

Export-ModuleMember -Function Get-ProtectedCatalogProjection, Get-WorkbenchCatalogProjection
