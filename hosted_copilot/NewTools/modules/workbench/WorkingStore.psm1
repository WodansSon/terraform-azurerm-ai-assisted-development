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
        [Collections.IDictionary]$Context = @{}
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
        try { $response = $output | ConvertFrom-Json -Depth 100 -DateKind String -ErrorAction Stop }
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

    $configuration = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-selections'
    $families = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-families'
    $profiles = [ordered]@{}
    foreach ($entry in $configuration.effectiveProfiles.PSObject.Properties) {
        if ($ValidateOnly -or $entry.Name -cin @('default', 'ruleEvaluation')) { $profiles[$entry.Name] = $entry.Value }
    }
    $availability = Get-HostedCliAvailability -Launch $Launch -Profiles $profiles -IncludeModels -ModelPrefixes $families.modelPrefix
    $resetProfiles = @()
    if (-not $ValidateOnly) {
        $refresh = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'refresh-startup-models' -Arguments @{
            expectedRevision = $configuration.revision; models = @($availability.models); retirementStatuses = @($availability.retirementStatuses)
        }
        $configuration = $refresh.configuration
        $resetProfiles = @($refresh.resetProfiles)
    }
    return @{ configuration = $configuration; availability = $availability; resetProfiles = $resetProfiles }
}

function Invoke-WorkbenchWorkingDataRequest {
    param(
        [Parameter(Mandatory)][string]$DatabasePath,
        [Parameter(Mandatory)][string]$RequestBody,
        [Parameter(Mandatory)][Collections.IDictionary]$Context,
        [string]$EvaluatorCommand
    )
    try {
        $envelope = $RequestBody | ConvertFrom-Json -AsHashtable -Depth 100 -DateKind String
        if ($envelope -isnot [Collections.IDictionary] -or $envelope.Count -ne 1 -or
            -not ($envelope.payloadBase64 -is [string])) { throw 'Invalid envelope' }
        $json = [Text.UTF8Encoding]::new($false, $true).GetString([Convert]::FromBase64String($envelope.payloadBase64))
        $request = $json | ConvertFrom-Json -AsHashtable -Depth 100 -DateKind String
        if ($request -isnot [Collections.IDictionary] -or $request.Count -ne 2 -or
            $request.args -isnot [Collections.IDictionary] -or
            $request.operation -cnotin @('initialize', 'load', 'load-workbench', 'save-wording', 'save-decisions', 'save-resolution',
                'restore', 'reset', 'save-override', 'remove-override', 'save-bulk', 'undo-bulk', 'undo-plan',
                'model-configuration', 'model-selections', 'cached-model-options', 'model-options', 'save-model-profile',
                'save-composer', 'new-chat', 'get-chat', 'get-check', 'prepare-chat', 'cancel-chat', 'cancel-check')) { throw 'Invalid operation' }
        if ($request.operation -ceq 'cached-model-options' -and $request.args.Count) { throw 'Cached model options do not accept arguments' }
        if ($request.operation -ceq 'save-model-profile' -and (
            (@($request.args.Keys | Sort-Object -CaseSensitive) -join "`0") -cne "expectedRevision`0profile`0settings" -or
            $request.args.profile -cnotin @('default', 'ruleEvaluation', 'chat-details', 'assessment-details', 'rule-issue') -or
            ($null -ne $request.args.settings -and ($request.args.settings -isnot [Collections.IDictionary] -or
                (@($request.args.settings.Keys | Sort-Object -CaseSensitive) -join "`0") -cne "model`0reasoningEffort")))) { throw 'Invalid model selection' }
    }
    catch {
        $exception = [InvalidOperationException]::new('The working-data request requires a base64 envelope containing a supported operation and arguments')
        $exception.Data['WorkingStoreCode'] = 'invalid-input'
        throw $exception
    }
    if ($request.operation -ceq 'model-options') {
        if ([string]::IsNullOrWhiteSpace($EvaluatorCommand)) { throw 'Model operations require the configured CLI metadata command' }
        if ($request.args.Count) { throw 'Model options do not accept arguments' }
        $families = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-families'
        $metadata = Get-HostedCliAvailability -Launch (Resolve-HostedCliLaunch -EvaluatorCommand $EvaluatorCommand) -Profiles @{} -IncludeModels -ModelPrefixes $families.modelPrefix
        $models = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'save-supported-model-efforts' -Arguments @{
            models = @($metadata.models); retirementStatuses = @($metadata.retirementStatuses)
        }
        return @{ models = @($models); configuration = (Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'model-selections') }
    }
    $value = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation $request.operation -Arguments $request.args -Context $Context
    if ($request.operation -cin @('save-wording', 'save-decisions', 'save-resolution', 'restore', 'reset',
        'save-override', 'remove-override', 'save-bulk', 'undo-bulk', 'undo-plan')) {
        try {
            $working = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'load-workbench' -Context $Context
        } catch {
            $exception = [InvalidOperationException]::new('The save completed, but its saved state could not be loaded; inspect saved state before retrying')
            $exception.Data['WorkingStoreCode'] = 'unknown-outcome'
            throw $exception
        }
        return @{ result = $value; working = $working }
    }
    return $value
}

function Start-WorkbenchModelRequest {
    param(
        [Parameter(Mandatory)][Management.Automation.Runspaces.RunspacePool]$RunspacePool,
        [Parameter(Mandatory)][Net.Sockets.TcpClient]$Client,
        [Parameter(Mandatory)][string]$RequestBody,
        [Parameter(Mandatory)][string]$DatabasePath,
        [Parameter(Mandatory)][string]$EvaluatorCommand
    )
    $envelope = $RequestBody | ConvertFrom-Json -AsHashtable -Depth 100 -DateKind String
    $request = [Text.UTF8Encoding]::new($false, $true).GetString([Convert]::FromBase64String([string]$envelope.payloadBase64)) |
        ConvertFrom-Json -AsHashtable -Depth 100 -DateKind String
    if ($request.operation -cne 'model-options') { return $null }
    Import-Module (Join-Path $PSScriptRoot 'SavedRuleEvaluation.psm1')
    $directory = Join-Path ([IO.Path]::GetTempPath()) ('hosted-model-configuration-' + [guid]::NewGuid().ToString('N'))
    $null = [IO.Directory]::CreateDirectory($directory)
    try {
        $parameters = @{
            RequestPath = Join-Path $directory 'request.json'; OutputPath = Join-Path $directory 'response.json'
            WorkingDatabasePath = $DatabasePath; EvaluatorCommand = $EvaluatorCommand
        }
        [IO.File]::WriteAllText($parameters.RequestPath, $RequestBody, [Text.UTF8Encoding]::new($false))
        return Start-SavedRuleEvaluationRequest -RunspacePool $RunspacePool -Client $Client -Parameters $parameters `
            -ScriptPath (Join-Path $PSScriptRoot '../../internal/workbench/Invoke-ModelConfiguration.ps1') `
            -OperationName 'Model configuration' -CleanupDirectory $directory
    } catch {
        Remove-Item -LiteralPath $directory -Recurse -Force
        throw
    }
}

function Get-WorkbenchStoreContext {
    param(
        [Parameter(Mandatory)][string]$CatalogPath,
        [Parameter(Mandatory)][string]$ProtectedRulesPath,
        [string]$DisplayPath,
        [string]$RuleIssuesPath,
        [object]$Identity,
        [string]$DatabasePath,
        [string]$RepositoryRoot
    )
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
    param([Parameter(Mandatory)][string]$RepositoryRoot, [Parameter(Mandatory)][string]$DatabasePath)

    $hostedRoot = Join-Path $RepositoryRoot 'hosted_copilot'
    $configuration = Get-HostedAdoptionConfiguration -HostedRoot $hostedRoot
    $catalog = Get-FileSnapshot -Path (Resolve-HostedAdoptionPath -HostedRoot $hostedRoot -RelativePath $configuration.descriptor.catalog)
    $protected = Get-FileSnapshot -Path (Resolve-HostedAdoptionPath -HostedRoot $hostedRoot -RelativePath $configuration.descriptor.protectedRules)
    foreach ($input in @(
        @{ snapshot = $catalog; schema = 'instruction-catalog.schema.json' },
        @{ snapshot = $protected; schema = 'protected-rules.schema.json' }
    )) {
        if (-not (Test-Json -Json $input.snapshot.Content -SchemaFile (Join-Path $hostedRoot "NewContracts/catalog/$($input.schema)") -ErrorAction Stop)) {
            throw 'The authoritative Workbench catalog does not satisfy its schema'
        }
    }
    $context = @{ catalogSha256 = $catalog.Sha256; protectedRulesSha256 = $protected.Sha256 }
    $working = Invoke-WorkbenchWorkingStore -DatabasePath $DatabasePath -Operation 'load' -Context $context
    $tokenPolicy = Get-HostedTokenPolicy -Configuration $configuration
    $projection = Get-WorkbenchCatalogProjection -RepositoryRoot $RepositoryRoot -TokenPolicy $tokenPolicy `
        -Catalog ($catalog.Content | ConvertFrom-Json -Depth 100 -DateKind String) `
        -ProtectedRules ($protected.Content | ConvertFrom-Json -Depth 100 -DateKind String)
    $display = [ordered]@{
        '$schema' = 'workbench-display-v4.schema.json'; schemaVersion = 4; kind = 'hosted-rule-workbench-display'
        generatedAt = $working.displayEvidence.generatedAt; readOnly = $true
        sourceFiles = @($working.displayEvidence.sourceFiles); reconciliation = [ordered]@{ status = 'ready' }
        candidates = @($working.displayEvidence.candidates)
        catalog = [ordered]@{
            contentSha256 = $catalog.Sha256; protectedRulesContentSha256 = $protected.Sha256
            rules = $projection.rules; protectedRules = $projection.protectedRules; protectedRuleFiles = $projection.protectedRuleFiles
        }
        guidanceCapacity = Get-HostedGuidanceCapacity -HostedRoot $hostedRoot
    }
    foreach ($input in @(
        @{ value = $display; schema = 'workbench-display-v4.schema.json' },
        @{ value = $working.ruleIssues; schema = 'workbench-rule-issues-v4.schema.json' }
    )) {
        if (-not (Test-Json -Json ($input.value | ConvertTo-Json -Depth 100) -SchemaFile (Join-Path $hostedRoot "NewContracts/workbench/$($input.schema)") -ErrorAction Stop)) {
            throw 'The SQL-owned Workbench evidence does not satisfy its schema'
        }
    }
    $working | Add-Member -NotePropertyName display -NotePropertyValue $display
    return $working
}

Export-ModuleMember -Function Invoke-WorkbenchWorkingStore, Invoke-WorkbenchWorkingDataRequest, Get-WorkbenchStoredProfiles, Initialize-WorkbenchModelConfiguration, Update-WorkbenchStartupModelConfiguration, Get-WorkbenchStoreContext, Get-WorkbenchRuntimeData, Test-WorkbenchModelSelection, Start-WorkbenchModelRequest
