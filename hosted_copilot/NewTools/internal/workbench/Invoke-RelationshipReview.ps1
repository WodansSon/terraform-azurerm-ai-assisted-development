[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$RepositoryRoot,
    [string]$DisplayPath,
    [Parameter(Mandatory)][string]$RequestPath,
    [Parameter(Mandatory)][string]$OutputPath,
    [Parameter(Mandatory)][string]$WorkingDatabasePath,
    [string]$ReceiptDirectory,
    [string]$EvaluatorCommand = 'copilot',
    [string]$EvaluatorScriptPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/RelationshipReview.psm1') -DisableNameChecking
Import-Module (Join-Path $PSScriptRoot '../../modules/shared/HostedToolkit.Helpers.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/shared/HostedCli.psm1')
Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/WorkingStore.psm1')
$watch = [Diagnostics.Stopwatch]::StartNew()
$process = $null
$started = $false
$checkStarted = $false
$checkSaved = $false
$storeContext = $null
try {
    $runtime = Get-RelationshipReviewRuntime -RepositoryRoot $RepositoryRoot -DisplayPath $DisplayPath -WorkingDatabasePath $WorkingDatabasePath
    $request = Get-Content -LiteralPath $RequestPath -Raw | ConvertFrom-Json -Depth 100 -DateKind String
    if ($request.authoritySha256 -cne $runtime.authoritySha256) { throw (New-RelationshipReviewException 'snapshot-changed') }
    $working = Get-WorkbenchRuntimeData -RepositoryRoot $RepositoryRoot -DatabasePath $WorkingDatabasePath
    $displayJson = $working.display | ConvertTo-Json -Depth 100
    $displaySchema = Join-Path $RepositoryRoot 'hosted_copilot/NewContracts/workbench/workbench-display-v4.schema.json'
    if (-not (Test-Json -Json $displayJson -SchemaFile $displaySchema -ErrorAction Stop)) { throw (New-RelationshipReviewException 'invalid-request') }
    $inputData = Get-RelationshipReviewInput -Display ($displayJson | ConvertFrom-Json -Depth 100 -DateKind String) -Request $request
    $storeContext = Get-WorkbenchStoreContext `
        -CatalogPath (Join-Path $RepositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
        -ProtectedRulesPath (Join-Path $RepositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json')
    $assignment = Invoke-WorkbenchWorkingStore -DatabasePath $WorkingDatabasePath -Operation 'begin-check' -Context $storeContext -Arguments @{
        candidateKey = $request.candidateKey; requestId = $request.requestId; authoritySha256 = $runtime.authoritySha256
        snapshotKey = $request.snapshotKey; inputSha256 = Get-JsonSnapshotSha256 -Value $inputData -Depth 100
        comparisonRules = @($inputData.effectiveCatalog)
        proposals = @(ConvertTo-RelationshipStoreProposals $request.proposals)
    }
    $checkStarted = $true
    $runtime.model = $assignment.model
    $runtime.reasoningEffort = $assignment.reasoningEffort
    $schema = Get-RelationshipReviewResponseSchema $inputData
    $schemaJson = $schema | ConvertTo-Json -Depth 30 -Compress
    $inputJson = $inputData | ConvertTo-Json -Depth 100 -Compress
    $prompt = Get-Content -LiteralPath (Join-Path $RepositoryRoot 'hosted_copilot/NewTools/prompts/reconciliation/RelationshipReview-v1.md') -Raw
    $requestText = $prompt + "`n`n## Supplied Response Schema`n" + $schemaJson + "`n`n## Supplied Quoted Catalog Data`n" + $inputJson
    $result = [pscustomobject]@{ findings = @() }
    if ($inputData.changedRuleIds.Count -gt 0) {
        if ($EvaluatorScriptPath) {
            $start = [Diagnostics.ProcessStartInfo]::new('pwsh')
            $start.UseShellExecute = $false
            $start.RedirectStandardInput = $true
            $start.RedirectStandardOutput = $true
            $start.RedirectStandardError = $true
            foreach ($argument in @('-NoProfile', '-NonInteractive', '-File', $EvaluatorScriptPath)) { $start.ArgumentList.Add($argument) }
        } else {
            try {
                $launch = Resolve-HostedCliLaunch -EvaluatorCommand $EvaluatorCommand
                $null = Get-HostedCliAvailability -Launch $launch -Profiles @{ ruleEvaluation = $runtime }
            }
            catch { throw (New-RelationshipReviewException 'runtime-unavailable') }
            $directory = Split-Path -Parent $OutputPath
            $start = New-HostedCliStartInfo -Launch $launch -WorkingDirectory $directory -Arguments @(
                '-C', $directory, '--no-color', '--stream', 'off', '--no-custom-instructions', '--no-ask-user', '--disable-builtin-mcps', '--no-auto-update', '--disallow-temp-dir', '--no-remote-export',
                '--model', $runtime.model, '--reasoning-effort', $runtime.reasoningEffort, '--context', 'default', '--available-tools', '--output-format', 'json', '--log-level', 'none', '--log-dir', (Join-Path $directory 'logs')
            )
        }
        $process = [Diagnostics.Process]::new()
        $process.StartInfo = $start
        try { $started = $process.Start() }
        catch { throw (New-RelationshipReviewException 'runtime-unavailable') }
        if (-not $started) { throw (New-RelationshipReviewException 'runtime-unavailable') }
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        $null = Wait-RelationshipReviewTask -Task ($process.StandardInput.WriteAsync($requestText)) -Watch $watch -DeadlineMilliseconds $runtime.deadlineMilliseconds
        $process.StandardInput.Close()
        $remaining = [Math]::Max(1, $runtime.deadlineMilliseconds - [int]$watch.ElapsedMilliseconds)
        if (-not $process.WaitForExit($remaining)) { throw (New-RelationshipReviewException 'deadline') }
        $output = Wait-RelationshipReviewTask -Task $stdout -Watch $watch -DeadlineMilliseconds $runtime.deadlineMilliseconds
        $null = Wait-RelationshipReviewTask -Task $stderr -Watch $watch -DeadlineMilliseconds $runtime.deadlineMilliseconds
        if ($process.ExitCode -ne 0) { throw (New-RelationshipReviewException 'runtime-unavailable') }
        Import-Module (Join-Path $PSScriptRoot '../../modules/workbench/RuleAssistance.psm1') -DisableNameChecking
        try {
            $diagnostic = [ordered]@{ events = [ordered]@{ other = 0; 'model.call_start' = 0 }; answerCount = 0 }
            $answer = Get-RuleAssistanceCliAnswer -Output $output -Model $runtime.model -Diagnostic $diagnostic
        } catch {
            $base = $_.Exception.GetBaseException()
            $knownCode = $base.Data['RuleAssistanceCode']
            $code = if ($knownCode -cin @('cli-response-error', 'tool-operation')) { 'runtime-unavailable' } else { 'invalid-response' }
            throw (New-RelationshipReviewException $code)
        }
        if ($diagnostic.events['model.call_start'] -ne 1) { throw (New-RelationshipReviewException 'invalid-response') }
        $result = Test-RelationshipReviewResult -Json $answer.Trim() -InputData $inputData
    }
    if ($watch.ElapsedMilliseconds -gt $runtime.deadlineMilliseconds) { throw (New-RelationshipReviewException 'deadline') }
    $current = Get-RelationshipReviewRuntime -RepositoryRoot $RepositoryRoot -DisplayPath $DisplayPath -WorkingDatabasePath $WorkingDatabasePath
    if ($current.authoritySha256 -cne $runtime.authoritySha256) { throw (New-RelationshipReviewException 'snapshot-changed') }
    $response = [ordered]@{
        schemaVersion = 1; requestId = $request.requestId; candidateKey = $request.candidateKey
        authoritySha256 = $runtime.authoritySha256; snapshotKey = $request.snapshotKey
        inputSha256 = Get-JsonSnapshotSha256 -Value $inputData -Depth 100
        changedRuleIds = $inputData.changedRuleIds; removedRuleIds = $inputData.removedRuleIds
        effectiveRuleIds = @($inputData.effectiveCatalog | ForEach-Object id | Sort-Object -Unique -CaseSensitive); findings = @($result.findings)
        comparisonRules = @($inputData.effectiveCatalog | ForEach-Object { [ordered]@{ id = $_.id; text = $_.text } })
        elapsedMilliseconds = [int]$watch.ElapsedMilliseconds; model = $runtime.model; reasoningEffort = $runtime.reasoningEffort
    }
    $storeContext.authoritySha256 = $current.authoritySha256
    $null = Invoke-WorkbenchWorkingStore -DatabasePath $WorkingDatabasePath -Operation 'accept-check' -Context $storeContext -Arguments @{
        candidateKey = $request.candidateKey; requestId = $request.requestId; result = $response
    }
    $checkSaved = $true
    Write-JsonSnapshot -Path $OutputPath -Value $response
} catch {
    $exception = $_.Exception.GetBaseException()
    $code = if ($exception.Data.Contains('RelationshipReviewCode')) { [string]$exception.Data['RelationshipReviewCode'] } else { 'unexpected-failure' }
    if ($checkStarted -and -not $checkSaved) {
        try {
            $null = Invoke-WorkbenchWorkingStore -DatabasePath $WorkingDatabasePath -Operation 'fail-check' -Context $storeContext -Arguments @{
                candidateKey = $request.candidateKey; requestId = $request.requestId; failureCode = $code; status = 'failed'
            }
        } catch {
            if ($_.Exception.GetBaseException().Data['WorkingStoreCode'] -cne 'conflict') {
                Write-Warning 'Relationship request persistence could not be confirmed; inspect saved SQL work before retrying.'
            }
        }
    }
    [Console]::Error.WriteLine((@{ error = (Get-RelationshipReviewFailure $code) } | ConvertTo-Json -Compress))
    throw [InvalidOperationException]::new('Relationship review failed; raw diagnostics were not returned')
} finally {
    if ($null -ne $process) {
        if ($started -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
        $process.Dispose()
    }
    $watch.Stop()
}
