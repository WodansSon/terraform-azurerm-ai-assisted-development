Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Import-Module (Join-Path $PSScriptRoot '../shared/HostedToolkit.Helpers.psm1')
Import-Module (Join-Path $PSScriptRoot '../shared/HostedCli.psm1')
Import-Module (Join-Path $PSScriptRoot '../shared/HostedAdoption.psm1')
Import-Module (Join-Path $PSScriptRoot 'Workbench.Catalog.psm1')

function Invoke-WorkbenchWorkingStore {
    param(
        [Parameter(Mandatory)][string]$DatabasePath,
        [Parameter(Mandatory)][string]$Operation,
        [Collections.IDictionary]$Arguments = @{},
        [Collections.IDictionary]$Context = @{},
        [switch]$AsHashtable
    )

    $start = [Diagnostics.ProcessStartInfo]::new('node')
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $start.StandardInputEncoding = [Text.UTF8Encoding]::new($false)
    $start.StandardOutputEncoding = [Text.Encoding]::UTF8
    $start.ArgumentList.Add((Join-Path $PSScriptRoot '../../internal/workbench/Invoke-WorkingStore.mjs'))
    $start.ArgumentList.Add($DatabasePath)
    $process = [Diagnostics.Process]::new()
    $process.StartInfo = $start
    $started = $false
    try {
        $started = $process.Start()
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        $request = @{ operation = $Operation; args = $Arguments; context = $Context } | ConvertTo-Json -Depth 100 -Compress
        $process.StandardInput.Write($request)
        $process.StandardInput.Close()
        if (-not $process.WaitForExit(30000)) {
            $exception = [InvalidOperationException]::new('The SQL operation outcome is unknown; reload saved state before retrying')
            $exception.Data['WorkingStoreCode'] = 'unknown-outcome'
            throw $exception
        }
        $output = $stdout.GetAwaiter().GetResult()
        $null = $stderr.GetAwaiter().GetResult()
        try { $response = $output | ConvertFrom-Json -Depth 100 -DateKind String -AsHashtable:$AsHashtable -ErrorAction Stop }
        catch {
            $exception = [InvalidOperationException]::new('The SQL operation returned an unreadable result; reload saved state before retrying')
            $exception.Data['WorkingStoreCode'] = 'unknown-outcome'
            throw $exception
        }
        if ($response.ok -ne $true) {
            $exception = [InvalidOperationException]::new([string]$response.error.message)
            $exception.Data['WorkingStoreCode'] = [string]$response.error.code
            throw $exception
        }
        if ($process.ExitCode -ne 0) {
            $exception = [InvalidOperationException]::new('The SQL operation outcome is unknown; reload saved state before retrying')
            $exception.Data['WorkingStoreCode'] = 'unknown-outcome'
            throw $exception
        }
        return $response.value
    }
    catch {
        if ($_.Exception.GetBaseException().Data.Contains('WorkingStoreCode')) { throw }
        $exception = [InvalidOperationException]::new('The SQL operation could not return a confirmed outcome; inspect saved state before retrying')
        $exception.Data['WorkingStoreCode'] = if ($started) { 'unknown-outcome' } else { 'store-unavailable' }
        throw $exception
    }
    finally {
        if ($started -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
        $process.Dispose()
    }
}

function Get-WorkbenchStoredProfiles {
    param([Parameter(Mandatory)][string]$DatabasePath)
    return (Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-selections').effectiveProfiles
}

function Test-WorkbenchModelSelection {
    param(
        [Parameter(Mandatory)][string]$DatabasePath,
        [Parameter(Mandatory)][string]$Profile,
        [Parameter(Mandatory)][object]$Settings,
        [Parameter(Mandatory)][string]$EvaluatorCommand
    )
    $families = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-families'
    if (-not @($families | Where-Object {
        $Settings.model.StartsWith($_.modelPrefix, [StringComparison]::Ordinal) -and $Settings.model.Length -gt $_.modelPrefix.Length
    }).Count) {
        throw "Unsupported LLM family. Workbench supports only: $($families.name -join ', '). CLI validation was not attempted; no SQL update was performed."
    }
    $launch = Resolve-HostedCliLaunch -EvaluatorCommand $EvaluatorCommand
    $metadata = Get-HostedCliAvailability -Launch $launch -Profiles @{ $Profile = $Settings } -IncludeModels -ModelPrefixes $families.modelPrefix
    return $metadata
}

function Initialize-WorkbenchModelConfiguration {
    param([Parameter(Mandatory)][string]$DatabasePath)
    if (-not [IO.File]::Exists($DatabasePath)) {
        $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($DatabasePath)))
        $null = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'initialize-schema'
    }
    try { return Get-WorkbenchStoredProfiles -DatabasePath $DatabasePath }
    catch {
        if ($_.Exception.GetBaseException().Data['WorkingStoreCode'] -cne 'not-initialized') { throw }
    }
    $profiles = Resolve-HostedLlmProfile -All
    $configuration = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'initialize-configuration' -Arguments @{ profiles = $profiles }
    return Get-WorkbenchStoredProfiles -DatabasePath $DatabasePath
}

function Update-WorkbenchStartupModelConfiguration {
    param(
        [Parameter(Mandatory)][string]$DatabasePath,
        [Parameter(Mandatory)][object]$Launch,
        [switch]$ValidateOnly
    )

    $seeds = $null
    try { $inputs = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'startup-model-inputs' }
    catch {
        if ($ValidateOnly -or $_.Exception.GetBaseException().Data['WorkingStoreCode'] -cne 'not-initialized') { throw }
        $seeds = Resolve-HostedLlmProfile -All
        $inputs = Invoke-WorkbenchWorkingStore -DatabasePath ':memory:' -Operation 'startup-model-inputs' -Arguments @{ profiles = $seeds }
    }
    $configuration = $inputs.configuration
    $families = $inputs.families
    $profiles = [ordered]@{}
    foreach ($entry in $configuration.effectiveProfiles.PSObject.Properties) {
        if ($ValidateOnly -or $entry.Name -cin @('default', 'ruleEvaluation')) { $profiles[$entry.Name] = $entry.Value }
    }
    $availability = Get-HostedCliAvailability -Launch $Launch -Profiles $profiles -IncludeModels -ModelPrefixes $families.modelPrefix
    $resetProfiles = @()
    if (-not $ValidateOnly) {
        if ($null -ne $seeds) {
            if (-not [IO.File]::Exists($DatabasePath)) {
                $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($DatabasePath)))
                $null = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'initialize-schema'
            }
            $null = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'initialize-configuration' -Arguments @{ profiles = $seeds }
        }
        $refresh = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'refresh-startup-models' -Arguments @{
            expectedRevision = $configuration.revision; models = @($availability.models); retirementStatuses = @($availability.retirementStatuses)
        }
        $configuration = $refresh.configuration
        $resetProfiles = @($refresh.resetProfiles)
    }
    return @{ configuration = $configuration; availability = $availability; resetProfiles = $resetProfiles }
}

function Update-WorkbenchModelOptions {
    param([Parameter(Mandatory)][string]$DatabasePath, [Parameter(Mandatory)][string]$EvaluatorCommand)
    $families = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-families'
    $metadata = Get-HostedCliAvailability -Launch (Resolve-HostedCliLaunch -EvaluatorCommand $EvaluatorCommand) -Profiles @{} -IncludeModels -ModelPrefixes $families.modelPrefix
    $models = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'save-supported-model-efforts' -Arguments @{
        models = @($metadata.models); retirementStatuses = @($metadata.retirementStatuses)
    }
    return @{ models = @($models); configuration = (Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-selections') }
}

function Get-WorkbenchStoreContext {
    param(
        [Parameter(Mandatory)][string]$CatalogPath,
        [Parameter(Mandatory)][string]$ProtectedRulesPath,
        [string]$DisplayPath,
        [string]$RuleIssuesPath,
        [object]$Identity,
        [string]$DatabasePath,
        [string]$RepositoryRoot,
        [switch]$ChatOnly
    )
    if ($ChatOnly) {
        $catalog = Get-FileSnapshot -Path $CatalogPath
        $protected = Get-FileSnapshot -Path $ProtectedRulesPath
        $hostedRoot = Join-Path $RepositoryRoot 'hosted_copilot'
        foreach ($input in @(
            @{ snapshot = $catalog; schema = 'instruction-catalog.schema.json' },
            @{ snapshot = $protected; schema = 'protected-rules.schema.json' }
        )) {
            if (-not (Test-Json -Json $input.snapshot.Content -SchemaFile (Join-Path $hostedRoot "NewContracts/catalog/$($input.schema)") -ErrorAction Stop)) {
                throw 'The authoritative Workbench catalog does not satisfy its schema'
            }
        }
        return @{ catalogSha256 = $catalog.Sha256; protectedRulesSha256 = $protected.Sha256 }
    }
    $context = @{
        catalogSha256 = Get-Sha256 -Path $CatalogPath
        protectedRulesSha256 = Get-Sha256 -Path $ProtectedRulesPath
    }
    if (-not [string]::IsNullOrWhiteSpace($DisplayPath)) {
        $context.display = Get-Content -LiteralPath $DisplayPath -Raw | ConvertFrom-Json -Depth 100 -DateKind String
        $context.ruleIssues = Get-Content -LiteralPath $RuleIssuesPath -Raw | ConvertFrom-Json -Depth 100 -DateKind String
        $context.rules = @($context.display.catalog.rules)
        $context.identity = $Identity
        $context.modelProfiles = (Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-configuration').profiles
    }
    elseif (-not [string]::IsNullOrWhiteSpace($RepositoryRoot)) {
        $working = Get-WorkbenchRuntimeData -RepositoryRoot $RepositoryRoot -DatabasePath $DatabasePath
        if ($working.catalogSha256 -cne $context.catalogSha256 -or $working.protectedRulesSha256 -cne $context.protectedRulesSha256) {
            throw 'The current catalog changed while loading saved work'
        }
        $context.display = $working.display
        $context.ruleIssues = $working.ruleIssues
        $context.rules = @($working.display.catalog.rules)
        $context.identity = $Identity
        $context.modelProfiles = $working.modelProfiles
    }
    return $context
}

function Get-WorkbenchRuntimeData {
    param(
        [Parameter(Mandatory)][string]$RepositoryRoot,
        [Parameter(Mandatory)][string]$DatabasePath,
        [string]$EvaluatorCommand
    )

    $arguments = @{ repositoryRoot = $RepositoryRoot }
    if ($PSBoundParameters.ContainsKey('EvaluatorCommand')) { $arguments.evaluatorCommand = $EvaluatorCommand }
    return Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'load-runtime' -Arguments $arguments
}

function Get-WorkbenchRuntimeMetadata {
    param(
        [Parameter(Mandatory)][string]$RepositoryRoot,
        [Parameter(Mandatory)][string]$WorkingDatabasePath,
        [Parameter(Mandatory)][string]$EvaluatorCommand,
        [Parameter(Mandatory)][ValidateNotNull()][object]$WorkingData,
        [ValidateNotNull()][object]$ModelConfiguration
    )

    $arguments = @{ repositoryRoot = $RepositoryRoot; evaluatorCommand = $EvaluatorCommand; working = $WorkingData }
    if ($PSBoundParameters.ContainsKey('ModelConfiguration')) { $arguments.modelConfiguration = $ModelConfiguration }
    return Invoke-WorkbenchWorkingStore -DatabasePath $WorkingDatabasePath -Operation 'runtime-metadata' -Arguments $arguments
}

Export-ModuleMember -Function Invoke-WorkbenchWorkingStore, Update-WorkbenchModelOptions, Get-WorkbenchStoredProfiles, Initialize-WorkbenchModelConfiguration, Update-WorkbenchStartupModelConfiguration, Get-WorkbenchStoreContext, Get-WorkbenchRuntimeData, Get-WorkbenchRuntimeMetadata, Test-WorkbenchModelSelection
