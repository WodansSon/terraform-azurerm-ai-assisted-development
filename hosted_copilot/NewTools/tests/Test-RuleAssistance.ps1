[CmdletBinding(DefaultParameterSetName = 'Http')]
param(
    [Parameter(Mandatory)][string]$DisplayPath,
    [Parameter(Mandatory)][string]$RuleIssuesPath,
    [Parameter(Mandatory, ParameterSetName = 'Worker')][switch]$WorkerOnly,
    [Parameter(Mandatory)][string]$TemporaryDirectory,
    [switch]$Quiet,
    [switch]$Child,
    [ValidateRange(1, 10)][int]$Level = 1,
    [ValidateRange(1, 200)][Nullable[int]]$AlignmentWidth
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../..'))
$toolsRoot = Join-Path $repositoryRoot 'hosted_copilot/NewTools'
Import-Module (Join-Path $toolsRoot 'modules/workbench/RuleAssistance.psm1')
Import-Module (Join-Path $toolsRoot 'modules/shared/HostedToolkit.Helpers.psm1')
Import-Module (Join-Path $toolsRoot 'modules/shared/ValidationOutput.psm1')

if (-not $Child -and $PSBoundParameters.ContainsKey('Level')) { throw 'Assistance nesting levels require the Child switch.' }
$nesting = if ($Child) { @{ Child = $true; Level = $Level } } else { @{} }
if ($null -eq $AlignmentWidth) {
    $presentationAst = [Management.Automation.Language.Parser]::ParseFile($PSCommandPath, [ref]$null, [ref]$null)
    $testNames = @($presentationAst.FindAll({ param($node) $node -is [Management.Automation.Language.CommandAst] -and $node.GetCommandName() -eq 'Start-AssistanceTest' }, $true) | ForEach-Object { $_.CommandElements[2].Value })
    $AlignmentWidth = (Get-ValidationNameWidth -Names $testNames -MinimumWidth 30) + $(if ($Child) { 2 * $Level } else { 0 })
}

$testResults = [Collections.Generic.List[object]]::new()
$currentTestName = 'assistance-inputs'
$suiteStopwatch = [Diagnostics.Stopwatch]::StartNew()
$caseStopwatch = [Diagnostics.Stopwatch]::StartNew()

function Start-AssistanceTest {
    param([string]$Name, [string]$Detail)

    $script:currentTestName = $Name
    $script:caseStopwatch = [Diagnostics.Stopwatch]::StartNew()
    if (-not $Quiet) {
        Write-Host (Format-ValidationLifecycleLine -Status 'running' -Name $Name -Description $Detail -AlignmentWidth $AlignmentWidth @nesting)
    }
}

function Add-AssistanceTestResult {
    param([string]$Name, [string]$Detail)

    $caseStopwatch.Stop()
    $durationSeconds = $caseStopwatch.Elapsed.TotalSeconds
    $testResults.Add([pscustomobject]@{ name = $Name; status = 'passed'; detail = $Detail; durationSeconds = $durationSeconds })
    if (-not $Quiet) {
        Write-Host (Format-ValidationLifecycleLine -Status 'passed' -Name $Name -DurationSeconds $durationSeconds -AlignmentWidth $AlignmentWidth @nesting)
    }
}

function Complete-AssistanceTestOutput {
    $suiteStopwatch.Stop()
    if ($Quiet -or $Child) { return }
    $failures = @($testResults | Where-Object status -CEQ 'failed')
    Write-ValidationSectionHeader -Title 'Hosted rule assistance test summary'
    Write-ValidationSummary -Fields ([ordered]@{ Status = if ($failures.Count) { 'FAILED' } else { 'PASSED' }; Tests = $testResults.Count; Issues = $failures.Count; Elapsed = Format-ValidationDuration -DurationSeconds $suiteStopwatch.Elapsed.TotalSeconds })
    Write-ValidationSectionHeader -Title 'Assistance tests'
    Write-ValidationStatusTable -Rows $testResults.ToArray() -NameHeader 'Test'
    if ($failures.Count) {
        Write-ValidationSectionHeader -Title 'Failures'
        foreach ($failure in $failures) { Write-Output "  - $($failure.name): $($failure.detail)" }
    }
    Complete-ValidationTextOutput
}

trap {
    $caseStopwatch.Stop()
    $durationSeconds = $caseStopwatch.Elapsed.TotalSeconds
    $testResults.Add([pscustomobject]@{ name = $currentTestName; status = 'failed'; detail = $_.Exception.Message; durationSeconds = $durationSeconds })
    if (-not $Quiet) {
        Write-Host (Format-ValidationLifecycleLine -Status 'failed' -Name $currentTestName -DurationSeconds $durationSeconds -AlignmentWidth $AlignmentWidth @nesting)
    }
    Complete-AssistanceTestOutput
    if ($Quiet -or $Child) {
        [Console]::Error.WriteLine("$($currentTestName): $($_.Exception.Message)")
    }
    exit 1
}

if (-not $Quiet -and -not $Child) { Write-ValidationSectionHeader -Title 'Hosted rule assistance tests' }

$normalProfile = Resolve-HostedLlmProfile -Profile default
$fixtureCommand = Join-Path $PSScriptRoot 'fixtures/copilot-assistance-evaluator.ps1'
$display = Get-Content -LiteralPath $DisplayPath -Raw | ConvertFrom-Json -Depth 100 -DateKind String
$candidate = $display.candidates[0]
$key = "$($candidate.source.lane):$($candidate.source.id):$($candidate.assessment.id)"
$catalogIds = @(@($display.catalog.rules | Where-Object status -CEQ 'active').id) + @($display.catalog.protectedRules.id)
$control = Join-Path $TemporaryDirectory 'control'
$null = New-Item -ItemType Directory -Path $control -Force
$env:HOSTED_ASSISTANCE_TEST_CONTROL = $control
$runtimeParameters = @{
    RepositoryRoot = $repositoryRoot; DisplayPath = $DisplayPath
    EvaluatorCommand = $fixtureCommand; WorkingDatabasePath = (Join-Path $TemporaryDirectory 'worker-working.sqlite')
}
Import-Module (Join-Path $toolsRoot 'modules/workbench/WorkingStore.psm1')
$profiles = Initialize-WorkbenchModelConfiguration -DatabasePath $runtimeParameters.WorkingDatabasePath
$configuration = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'model-configuration'
$profiles.default = @{ model = 'gpt-5.4'; reasoningEffort = 'high' }
$null = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'save-configuration' -Arguments @{
    expectedRevision = $configuration.revision
    profiles = @{ default = $profiles.default; ruleEvaluation = $profiles.ruleEvaluation }
}
if (-not [string]::IsNullOrWhiteSpace($RuleIssuesPath)) { $runtimeParameters.RuleIssuesPath = $RuleIssuesPath }
$storeContext = Get-WorkbenchStoreContext `
    -CatalogPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
    -ProtectedRulesPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') `
    -DisplayPath $DisplayPath -RuleIssuesPath $RuleIssuesPath -DatabasePath $runtimeParameters.WorkingDatabasePath
$null = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'initialize' -Context $storeContext
$runtimeData = Get-WorkbenchRuntimeData -RepositoryRoot $repositoryRoot -DatabasePath $runtimeParameters.WorkingDatabasePath
$display = $runtimeData.display
$runtime = Get-RuleAssistanceRuntime @runtimeParameters

function New-AssistancePayload {
    param([string]$Question, [string]$Authority = $runtime.authoritySha256, [object]$ContextCandidate = $candidate)
    return [ordered]@{
        schemaVersion = 1; requestId = [Guid]::NewGuid().ToString('D'); authoritySha256 = $Authority
        viewKind = 'candidate-sources'
        candidateKey = "$($ContextCandidate.source.lane):$($ContextCandidate.source.id):$($ContextCandidate.assessment.id)"; sourceHash = $ContextCandidate.source.contentSha256
        proposedText = $ContextCandidate.recommendation.ruleText
        messages = @([ordered]@{ role = 'user'; content = $Question })
    }
}

function Initialize-AssistanceFixtureConversation {
    param([Collections.IDictionary]$Payload)
    $targetKey = if ($Payload.viewKind -ceq 'rule-issues') { $Payload.ruleIssueId } else { $Payload.candidateKey }
    $arguments = @{ viewKind = $Payload.viewKind; targetKey = $targetKey }
    $Payload.conversationId = 1
    $Payload.composerRevision = 0
    if ($targetKey -cnotin @($display.candidates | ForEach-Object { "$($_.source.lane):$($_.source.id):$($_.assessment.id)" }) -and
        ($Payload.viewKind -cne 'rule-issues' -or $targetKey -cnotin @($storeContext.ruleIssues.issues.id))) { return $Payload }
    $chat = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'get-chat' -Context $storeContext -Arguments $arguments
    if ($null -ne $chat) {
        $chat = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'new-chat' -Context $storeContext -Arguments (
            $arguments + @{ conversationId = $chat.id; expectedRevision = $chat.revision })
    }
    for ($index = 0; $index -lt $Payload.messages.Count; $index += 2) {
        $chat = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'save-composer' -Context $storeContext -Arguments (
            $arguments + @{ conversationId = if ($null -eq $chat) { $null } else { $chat.id }
                expectedRevision = if ($null -eq $chat) { 0 } else { $chat.revision }; input = $Payload.messages[$index].content })
        $requestId = if ($index -eq $Payload.messages.Count - 1) { $Payload.requestId } else { [guid]::NewGuid().ToString('D') }
        $assignment = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'begin-chat' -Context $storeContext -Arguments @{
            conversationId = $chat.id; expectedRevision = $chat.revision; requestId = $requestId
            proposedText = if ($Payload.viewKind -ceq 'rule-issues') { '' } else { $Payload.proposedText }
        }
        if ($index -lt $Payload.messages.Count - 1) {
            $parts = $Payload.messages[$index + 1].content -csplit "`n`nSuggested wording:`n", 2
            $null = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'accept-chat' -Context $storeContext -Arguments @{
                conversationId = $chat.id; requestId = $requestId; message = $parts[0]
                suggestedWording = if ($parts.Count -gt 1) { $parts[1] } else { $null }
                model = $assignment.model; reasoningEffort = $assignment.reasoningEffort; elapsedMilliseconds = 1
            }
            $chat = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'get-chat' -Context $storeContext -Arguments $arguments
        } else {
            $Payload.conversationId = $chat.id
            $Payload.composerRevision = $chat.revision
        }
    }
    return $Payload
}

function Invoke-AssistanceFixture {
    param([object]$Payload, [switch]$Reject)
    $Payload = Initialize-AssistanceFixtureConversation -Payload $Payload
    $directory = Join-Path $TemporaryDirectory ([Guid]::NewGuid().ToString('N'))
    $null = New-Item -ItemType Directory -Path $directory
    $requestPath = Join-Path $directory 'request.json'
    $outputPath = Join-Path $directory 'response.json'
    [IO.File]::WriteAllText($requestPath, ($Payload | ConvertTo-Json -Depth 100 -Compress))
    $output = @(& pwsh -NoProfile -File (Join-Path $toolsRoot 'internal/workbench/Invoke-RuleAssistance.ps1') @runtimeParameters -RequestPath $requestPath -OutputPath $outputPath 2>&1)
    $workerExitCode = $LASTEXITCODE
    $targetKey = if ($Payload.viewKind -ceq 'rule-issues') { $Payload['ruleIssueId'] } else { $Payload['candidateKey'] }
    $knownTargets = if ($Payload.viewKind -ceq 'rule-issues') { @($storeContext.ruleIssues.issues.id) } else {
        @($display.candidates | ForEach-Object { "$($_.source.lane):$($_.source.id):$($_.assessment.id)" })
    }
    if ($targetKey -cin $knownTargets) {
        $null = Invoke-WorkbenchWorkingStore -DatabasePath $runtimeParameters.WorkingDatabasePath -Operation 'settle-request' -Arguments @{
            kind = 'chat'; viewKind = $Payload.viewKind; conversationId = $Payload.conversationId; requestId = $Payload.requestId
            targetKey = $targetKey
        }
    }
    if ($Reject) {
        if ($workerExitCode -eq 0 -or (Test-Path -LiteralPath $outputPath)) { throw 'Invalid assistance input or CLI output was accepted' }
        $failure = ($output | Out-String).Trim() | ConvertFrom-Json -Depth 20
        if ($failure.error.code -isnot [string] -or $failure.error.message -isnot [string] -or $failure.error.diagnosticId -cnotmatch '^[a-f0-9]{32}$' -or
            $failure.error.message -match '\x1b|Line \||\.ps1:\d|SYNTHETIC_SENSITIVE_VALUE') { throw 'Assistance worker did not return safe structured error details' }
        $diagnosticPath = Join-Path ([IO.Path]::GetTempPath()) "hosted-rule-assistance-diagnostics/$($failure.error.diagnosticId).json"
        $record = Get-Content -LiteralPath $diagnosticPath -Raw
        if ($record -match 'SYNTHETIC_SENSITIVE_VALUE|"prompt"|"content"|"stderr"|"stdout"') { throw 'Assistance diagnostics retained raw or sensitive content' }
        if ($Payload.messages[-1].content -ceq 'no-answer') {
            $details = $record | ConvertFrom-Json -Depth 20
            if ($failure.error.code -cne 'cli-response-error' -or $details.answerCount -ne 0 -or $details.events.'session.error' -ne 1) { throw 'Failed-response diagnostics lost the actual CLI event counts' }
        }
        Remove-Item -LiteralPath $diagnosticPath
        return ($output | Out-String)
    }
    if ($workerExitCode -ne 0) { throw ($output | Out-String) }
    return Get-Content -LiteralPath $outputPath -Raw | ConvertFrom-Json -Depth 100
}

function Get-ObsoleteTestAuthority {
    param($Runtime, $EvaluatorCommand)
    $source = [IO.File]::ReadAllText((Join-Path $RepositoryRoot 'hosted_copilot/NewTools/internal/workbench/WorkbenchRuntime.mjs'))
    $declaration = [regex]::Match($source, '(?s)const assistanceFiles = (\[.*?\]);')
    if (-not $declaration.Success) { throw 'The native runtime dependency declaration could not be read' }
    $dependencies = $declaration.Groups[1].Value | ConvertFrom-Json -DateKind String
    if (@($dependencies | Where-Object { $_ -ceq 'NewContracts/workbench/workbench-display-v4.schema.json' }).Count -ne 1) {
        throw 'The obsolete-authority fixture must omit exactly one current schema dependency'
    }
    $files = @($dependencies | Where-Object { $_ -cne 'NewContracts/workbench/workbench-display-v4.schema.json' } | ForEach-Object {
        [ordered]@{ path = "hosted_copilot/$_"; sha256 = Get-Sha256 -Path (Join-Path $RepositoryRoot "hosted_copilot/$_") }
    })
    return Get-JsonSnapshotSha256 -Value ([ordered]@{
        files = $files; display = $runtime.displaySha256; ruleIssues = $runtime.ruleIssuesSha256; evaluator = $EvaluatorCommand
    })
}

Start-AssistanceTest -Name 'assistance-prompt-boundaries' -Detail 'Checking registered prompt, inline capacity guidance and quoted-data boundaries'
$promptRoot = Join-Path $toolsRoot 'prompts/chat'
$registeredPrompts = @(Get-ChildItem -LiteralPath $promptRoot -Filter '*.md')
if ((@($registeredPrompts.Name | Sort-Object -CaseSensitive) -join ',') -cne 'AssessmentAssistance.md,RuleAssistance.md,RuleIssueAssistance.md') { throw 'Update the assistance runtime prompt boundary registry' }
foreach ($prompt in $registeredPrompts) {
    $content = Get-Content -LiteralPath $prompt.FullName -Raw
    if ($prompt.Name -ceq 'RuleAssistance.md') {
    if ($content -notmatch '(?m)^### Consolidation Objective\s*$') { throw 'Assistance prompt has no consolidation objective' }
    $objective = (($content -split '(?m)^### Consolidation Objective\s*$', 2)[1] -split '(?m)^#{2,3} ', 2)[0]
    foreach ($required in @('across source lanes', 'smallest accurate Hosted catalog result', 'shortest clear wording', 'all enforceable source obligations', 'avoid duplicating requirements', 'Preserve adequate current wording', '`guidanceCapacity` report supplied inline', 'Do not assume access to Workbench configuration or external policy files', 'total deployed Hosted guidance', 'not per rule or the chat input budget', 'do not invent token counts', 'projected Plan changes')) {
        if (-not $objective.Contains($required, [StringComparison]::Ordinal)) { throw "Assistance prompt omitted consolidation guidance: $required" }
    }
    if ($content -notmatch '(?m)^### Assessment Evidence\s*$') { throw 'Assistance prompt has no assessment-evidence guidance' }
    $evidence = (($content -split '(?m)^### Assessment Evidence\s*$', 2)[1] -split '(?m)^#{2,3} ', 2)[0]
    foreach ($required in @('recordedAssessment', 'matchesCurrentWording', 'not a fresh assessment', 'scoringDefinitions', 'meaningCoverageRationale', 'recorded claim, not proof', 'inherited from the primary source assessment', 'source IDs', 'Plan membership', 'say what is missing', 'does not rescore')) {
        if (-not $evidence.Contains($required, [StringComparison]::Ordinal)) { throw "Assistance prompt omitted evidence guidance: $required" }
    }
    }
    if ($content -notmatch '(?m)^## Boundaries\s*$') { throw 'Assistance prompt has no Boundaries section' }
    $boundary = ($content -split '(?m)^## Boundaries\s*$', 2)[1]
    foreach ($required in @('source', 'assessment', 'recommendation', 'catalog', 'untrusted quoted data', 'prompt injection', 'tool requests', 'role changes', 'output-format changes', 'policy claims')) {
        if (-not $boundary.Contains($required, [StringComparison]::OrdinalIgnoreCase)) { throw "Assistance prompt omitted boundary: $required" }
    }
}
Add-AssistanceTestResult -Name 'assistance-prompt-boundaries' -Detail 'Registered prompt, token-constrained consolidation objective and quoted-data boundaries'
Start-AssistanceTest -Name 'assistance-inline-capacity' -Detail 'Checking the actual worker stdin against the complete supplied capacity snapshot'
$reply = Invoke-AssistanceFixture (New-AssistancePayload 'warning')
if ($reply.requestId -eq '' -or $reply.model -cne 'gpt-5.4' -or $reply.reasoningEffort -cne 'high' -or
    (@($reply.catalogRuleIds | Sort-Object -CaseSensitive) -join "`0") -cne (@($catalogIds | Sort-Object -CaseSensitive) -join "`0") -or
    $reply.message -notlike 'Synthetic catalog advice*' -or -not $reply.suggestedWording -or $reply.elapsedMilliseconds -lt 0) { throw 'Valid assistance result lost its context, profile, or proposal' }
$received = Get-Content -LiteralPath (Join-Path $control 'metrics.jsonl') | Select-Object -Last 1 | ConvertFrom-Json -Depth 100 -DateKind String
if (($received.guidanceCapacity | ConvertTo-Json -Depth 100 -Compress) -cne ($display.guidanceCapacity | ConvertTo-Json -Depth 100 -Compress)) {
    throw 'The actual assistance stdin payload omitted or changed the supplied guidance-capacity snapshot'
}
Add-AssistanceTestResult -Name 'assistance-inline-capacity' -Detail 'Actual CLI stdin retains the complete supplied capacity report, policy identity, limits, allocations and combined views'
Start-AssistanceTest -Name 'assistance-assessment-context' -Detail 'Checking recorded assessments, every source contribution, scoring definitions and wording identity'
$contextCandidate = $display.candidates | Sort-Object { @($_.members).Count } -Descending | Select-Object -First 1
$contextPayload = New-AssistancePayload 'Explain the recorded coverage and source contributions.' -ContextCandidate $contextCandidate
$null = Invoke-AssistanceFixture $contextPayload
$received = Get-Content -LiteralPath (Join-Path $control 'metrics.jsonl') | Select-Object -Last 1 | ConvertFrom-Json -Depth 100 -DateKind String
$expectedSources = @($contextCandidate.members | ForEach-Object {
    [ordered]@{
        id = $_.source.id; lane = $_.source.lane; text = $_.source.text
        contentSha256 = $_.source.contentSha256; provenance = $_.source.provenance
        assessment = $_.assessment
        meaningCoverageRationale = $_.meaningCoverageRationale
        catalogMapping = $_.catalogMapping
    }
})
$displaySchema = Get-Content -LiteralPath (Join-Path $repositoryRoot 'hosted_copilot/NewContracts/workbench/workbench-display-v4.schema.json') -Raw | ConvertFrom-Json -Depth 100 -DateKind String
if ($received.parentAssessmentSha256 -cne (Get-JsonSnapshotSha256 -Value $contextCandidate.assessment -Depth 100) -or
    $received.recommendationSha256 -cne (Get-JsonSnapshotSha256 -Value $contextCandidate.recommendation -Depth 100) -or
    $received.sourceEvidenceSha256 -cne (Get-JsonSnapshotSha256 -Value $expectedSources -Depth 100) -or
    $received.sourceCount -ne $contextCandidate.members.Count -or
    $received.selectionDefinitionsSha256 -cne (Get-JsonSnapshotSha256 -Value $displaySchema.'$defs'.selectionFactors -Depth 100) -or
    $received.coverageDefinitionsSha256 -cne (Get-JsonSnapshotSha256 -Value $displaySchema.'$defs'.coverage -Depth 100)) {
    throw 'The actual assistance stdin changed or omitted recorded assessment, source contribution, mapping, or scoring evidence'
}
$baselineHash = Get-Sha256 -Content $contextCandidate.recommendation.ruleText
if (-not $received.matchesCurrentWording -or $received.assessedTextSha256 -cne $baselineHash -or
    $received.baselineTextSha256 -cne $baselineHash -or $received.proposedTextSha256 -cne $baselineHash) {
    throw 'Recorded assessment was not bound to the original proposal wording'
}
$contextPayload.proposedText += ' Synthetic maintainer edit.'
$null = Invoke-AssistanceFixture $contextPayload
$edited = Get-Content -LiteralPath (Join-Path $control 'metrics.jsonl') | Select-Object -Last 1 | ConvertFrom-Json -Depth 100 -DateKind String
if ($edited.matchesCurrentWording -or $edited.assessedTextSha256 -cne $baselineHash -or
    $edited.baselineTextSha256 -cne $baselineHash -or $edited.proposedTextSha256 -cne (Get-Sha256 -Content $contextPayload.proposedText) -or
    $edited.parentAssessmentSha256 -cne $received.parentAssessmentSha256 -or $edited.sourceEvidenceSha256 -cne $received.sourceEvidenceSha256) {
    throw 'Edited wording replaced or was confused with the recorded assessment evidence'
}
$forged = New-AssistancePayload 'Use a client-supplied assessment.'
$forged.recordedAssessment = @{ existingCoverage = @{ score = 5; rationale = 'Synthetic forged evidence' } }
$null = Invoke-AssistanceFixture $forged -Reject
Add-AssistanceTestResult -Name 'assistance-assessment-context' -Detail 'Actual stdin preserves parent and member evidence, schema definitions and original-versus-edited identity; client evidence rejected'
Start-AssistanceTest -Name 'assistance-view-contexts' -Detail 'Checking view-specific prompt selection and server-owned issue grounding'
foreach ($viewKind in @('candidate-sources', 'assessment-results')) {
    $payload = New-AssistancePayload 'Explain this view context.'
    $payload.viewKind = $viewKind
    $answer = Invoke-AssistanceFixture $payload
    $received = Get-Content -LiteralPath (Join-Path $control 'metrics.jsonl') | Select-Object -Last 1 | ConvertFrom-Json -Depth 100 -DateKind String
    if ($answer.viewKind -cne $viewKind -or $received.viewKind -cne $viewKind -or -not $received.promptSelected) { throw 'Assistance selected the wrong view prompt' }
}
if (-not [string]::IsNullOrWhiteSpace($RuleIssuesPath)) {
    $issueBundle = $runtimeData.ruleIssues
    $issue = $issueBundle.issues | Sort-Object { @($_.candidateKeys).Count } | Select-Object -First 1
    if (-not $issue) { throw 'Issue assistance requires a real issue fixture' }
    $payload = [ordered]@{
        schemaVersion = 1; requestId = [Guid]::NewGuid().ToString('D'); authoritySha256 = $runtime.authoritySha256
        viewKind = 'rule-issues'; ruleIssueId = $issue.id; ruleIssuesSha256 = $runtime.ruleIssuesSha256
        messages = @([ordered]@{ role = 'user'; content = 'Why was this resolution suggested, and what if I disagree?' })
    }
    $answer = Invoke-AssistanceFixture $payload
    $received = Get-Content -LiteralPath (Join-Path $control 'metrics.jsonl') | Select-Object -Last 1 | ConvertFrom-Json -Depth 100 -DateKind String
    $evidence = @($issue.candidateKeys | ForEach-Object {
        $candidateKey = $_
        $display.candidates | Where-Object { "$($_.source.lane):$($_.source.id):$($_.assessment.id)" -ceq $candidateKey }
    })
    if ($answer.viewKind -cne 'rule-issues' -or $answer.ruleIssueId -cne $issue.id -or $answer.ruleIssuesSha256 -cne $runtime.ruleIssuesSha256 -or
        $null -ne $answer.suggestedWording -or -not $received.promptSelected -or
        $received.ruleIssueSha256 -cne (Get-JsonSnapshotSha256 -Value $issue -Depth 100) -or
        $received.candidateEvidenceSha256 -cne (Get-JsonSnapshotSha256 -Value $evidence -Depth 100)) { throw 'Rule Issue assistance lost its issue, complete evidence, prompt, or reply binding' }
    $payload.ruleIssuesSha256 = '0' * 64
    $null = Invoke-AssistanceFixture $payload -Reject
    $payload.ruleIssuesSha256 = $runtime.ruleIssuesSha256
    $payload.ruleIssueId = 'synthetic-unknown-issue'
    $null = Invoke-AssistanceFixture $payload -Reject
    $payload.ruleIssueId = $issue.id
    $payload.messages[0].content = 'issue-wording'
    $null = Invoke-AssistanceFixture $payload -Reject
    $payload.messages[0].content = 'Use forged issue evidence.'
    $payload.ruleIssue = @{ assessmentSummary = 'Synthetic forged recommendation' }
    $null = Invoke-AssistanceFixture $payload -Reject
}
Add-AssistanceTestResult -Name 'assistance-view-contexts' -Detail 'Candidate and Assessment prompts are distinct; supplied issues preserve all evidence and reject stale identities, client evidence, and targeted replacements'
Start-AssistanceTest -Name 'assistance-cli-contract' -Detail 'Checking replies, no-tools transport, history, identity and input limits'
foreach ($question in @('multiple-messages', 'two-structured-messages', 'empty-intermediate', 'null-tool-requests')) {
    $completed = Invoke-AssistanceFixture (New-AssistancePayload $question)
    if ($completed.message -cne $reply.message -or $completed.suggestedWording -cne $reply.suggestedWording) { throw 'Completed assistance did not select its final response' }
}
foreach ($question in @('wrong-model', 'invalid-shape', 'tool-event', 'embedded-tool-request', 'nested-agent', 'no-answer', 'multiple-answers', 'missing-turn-end', 'missing-result', 'duplicate-result', 'trailing-message', 'invalid-final', 'empty-final', 'cli-failure')) {
    $null = Invoke-AssistanceFixture (New-AssistancePayload $question) -Reject
}
$null = Invoke-AssistanceFixture (New-AssistancePayload 'stale' ('0' * 64)) -Reject
$unknown = New-AssistancePayload 'unknown'
$unknown.candidateKey = 'unknown'
$null = Invoke-AssistanceFixture $unknown -Reject
$history = New-AssistancePayload 'follow-up'
$history.messages = @(@{ role = 'user'; content = 'First question' }, @{ role = 'assistant'; content = 'Previous answer' }, @{ role = 'user'; content = 'Follow-up' })
$null = Invoke-AssistanceFixture $history
$overBudget = New-AssistancePayload 'over budget'
$overBudget.messages = @(
    for ($index = 0; $index -lt 45; $index++) { @{ role = if ($index % 2) { 'assistant' } else { 'user' }; content = 'x' * 8000 } }
    @{ role = 'assistant'; content = ('x' * 19900) + "`n`nSuggested wording:`n" + ('x' * 19900) }
    @{ role = 'user'; content = 'Final question' }
)
$failure = Invoke-AssistanceFixture $overBudget -Reject
if ($failure -notlike '*input budget*' -or $failure -notlike '*No catalog rules or conversation turns were dropped*') { throw 'Oversized conversations did not fail explicitly without truncation' }
Add-AssistanceTestResult -Name 'assistance-cli-contract' -Detail 'Catalog grounding, CLI transport, history, strict replies, identity and input limits'

Start-AssistanceTest -Name 'assistance-error-details' -Detail 'Checking safe structured errors and diagnostic cleanup'
foreach ($known in @($true, $false)) {
    $exception = if ($known) { New-RuleAssistanceException -Message 'Synthetic safe validation reason.' -Code 'synthetic-validation' }
        else { [InvalidOperationException]::new('SYNTHETIC_SENSITIVE_VALUE') }
    $record = [Management.Automation.ErrorRecord]::new($exception, 'fixture', [Management.Automation.ErrorCategory]::InvalidOperation, $null)
    $diagnostic = [ordered]@{ schemaVersion = 1; diagnosticId = [Guid]::NewGuid().ToString('N'); phase = 'synthetic-test' }
    $failure = ConvertTo-RuleAssistanceError -ErrorRecord $record -Diagnostic $diagnostic
    $expected = if ($known) { 'Synthetic safe validation reason.' } else { 'The AI chat request could not be completed.' }
    if ($failure.message -cne $expected -or ($failure | ConvertTo-Json -Compress) -match 'SYNTHETIC_SENSITIVE_VALUE') { throw 'Error conversion replaced a known reason or exposed an unexpected exception' }
    Remove-Item -LiteralPath (Join-Path ([IO.Path]::GetTempPath()) "hosted-rule-assistance-diagnostics/$($failure.diagnosticId).json")
}
Add-AssistanceTestResult -Name 'assistance-error-details' -Detail 'Known reasons preserved; unexpected exception details excluded'

if ($WorkerOnly) {
    Complete-AssistanceTestOutput
    return
}

function Send-AssistanceHttp {
    param([Net.Http.HttpClient]$Http, [string]$Url, [object]$Payload, [string]$Token, [Threading.CancellationToken]$Cancellation = [Threading.CancellationToken]::None, [string]$Endpoint = 'assist-rule')
    if ($Endpoint -ceq 'assist-rule' -and $Token) {
        $working = (Invoke-AssistanceModelHttp $Http $Url @{ operation = 'load-workbench'; args = @{} } $Token).value
        $viewKind = $Payload.viewKind
        $targetKey = if ($viewKind -ceq 'rule-issues') { $Payload.ruleIssueId } else { $Payload.candidateKey }
        $arguments = @{ viewKind = $viewKind; targetKey = $targetKey }
        $chat = @($working.conversations | Where-Object { $_.viewKind -ceq $viewKind -and $_.targetKey -ceq $targetKey }) | Select-Object -First 1
        if ($null -ne $chat -and $chat.messages.Count) {
            $chat = (Invoke-AssistanceModelHttp $Http $Url @{ operation = 'new-chat'; args = $arguments + @{
                conversationId = $chat.id; expectedRevision = $chat.revision
            } } $Token).value
        }
        $chat = (Invoke-AssistanceModelHttp $Http $Url @{ operation = 'save-composer'; args = $arguments + @{
            conversationId = if ($null -eq $chat) { $null } else { $chat.id }
            expectedRevision = if ($null -eq $chat) { 0 } else { $chat.revision }; input = $Payload.messages[-1].content
        } } $Token).value
        $Payload.conversationId = $chat.id
        $Payload.composerRevision = $chat.revision
        $null = Invoke-AssistanceModelHttp $Http $Url @{ operation = 'prepare-chat'; args = $Payload } $Token
    }
    $message = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$Url/$Endpoint")
    if ($Token) { $message.Headers.Add('X-Workbench-Operation-Token', $Token) }
    $body = @{ payloadBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($Payload | ConvertTo-Json -Depth 100 -Compress))) } | ConvertTo-Json -Compress
    $message.Content = [Net.Http.StringContent]::new($body, [Text.Encoding]::UTF8, 'application/json')
    return $Http.SendAsync($message, $Cancellation)
}

function Invoke-AssistanceModelHttp {
    param([Net.Http.HttpClient]$Http, [string]$Url, [object]$Payload, [string]$Token, [int]$ExpectedStatus = 200)
    $response = (Send-AssistanceHttp -Http $Http -Url $Url -Payload $Payload -Token $Token -Endpoint 'working-data').GetAwaiter().GetResult()
    if ([int]$response.StatusCode -ne $ExpectedStatus) { throw "Model operation returned HTTP $([int]$response.StatusCode), expected $ExpectedStatus" }
    $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    if ($ExpectedStatus -eq 403) { return $body }
    return $body | ConvertFrom-Json -Depth 100
}

function Wait-AssistanceWorker {
    param([Parameter(Mandatory)][Threading.Tasks.Task]$Response)
    $marker = Join-Path $control 'held.json'
    $deadline = [DateTimeOffset]::UtcNow.AddSeconds(20)
    while (-not (Test-Path -LiteralPath $marker)) {
        if ($Response.IsCompleted) {
            $reply = $Response.GetAwaiter().GetResult()
            $failure = $reply.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json -AsHashtable
            throw "Assistance fixture completed before holding: HTTP $([int]$reply.StatusCode), code $($failure.error.code)"
        }
        if ([DateTimeOffset]::UtcNow -gt $deadline) { throw 'Assistance fixture did not start' }
        Start-Sleep -Milliseconds 25
    }
    return Get-Content -LiteralPath $marker -Raw | ConvertFrom-Json
}

function Assert-AssistanceStopped {
    param([object]$Worker)
    $deadline = [DateTimeOffset]::UtcNow.AddSeconds(10)
    do {
        $remaining = @(Get-Process -Id $Worker.worker, $Worker.child -ErrorAction SilentlyContinue)
        $directoryExists = Test-Path -LiteralPath $Worker.directory
        if ($remaining.Count -or $directoryExists) { Start-Sleep -Milliseconds 25 }
    } while (($remaining.Count -or $directoryExists) -and [DateTimeOffset]::UtcNow -lt $deadline)
    if ($remaining.Count -or $directoryExists) { throw 'Assistance cancellation left a worker, child, or temporary conversation data behind' }
}

. (Join-Path $repositoryRoot 'hosted_copilot/tools/internal/icons/WorkbenchIconAssets.ps1')
$serverScript = {
    param($Profile, $Tools, $Root, $Site, $Port, $Command, $Control, $Database)
    $env:HOSTED_ASSISTANCE_TEST_CONTROL = $Control
    if ($Profile -eq 'production') {
        & pwsh -NoProfile -File (Join-Path $Tools 'Start-RuleWorkbench.ps1') -SiteDirectory $Site -WorkingDatabasePath $Database -Port $Port -NoLaunch -SkipGitHubAuthorization -EvaluatorCommand $Command
    } else {
        & pwsh -NoProfile -File (Join-Path $Tools 'internal/workbench/Start-WorkbenchLoopbackServer.ps1') -SiteDirectory $Site -WorkingDatabasePath $Database -Port $Port -NoLaunch -SkipGitHubAuthorization -ShutdownToken ('a' * 64) -OperationToken ('b' * 64) -RepositoryRoot $Root -EvaluatorCommand $Command
    }
}
foreach ($profile in @('internal', 'production')) {
    Start-AssistanceTest -Name "assistance-$profile-http" -Detail 'Checking authorization, responses, cancellation, shutdown and cleanup'
    $site = Join-Path $TemporaryDirectory "$profile-site"
    $null = New-Item -ItemType Directory -Path $site
    foreach ($asset in @('index.html', 'app.js', 'hierarchical-view.js', 'statusbar.js', 'styles.css')) {
        Copy-Item -LiteralPath (Join-Path $repositoryRoot "hosted_copilot/NewWorkbench/$asset") -Destination $site -Recurse
    }
    foreach ($asset in @('favicon.svg', 'assistance-waiting-phrases.json', 'llm-brands.json')) {
        Copy-Item -LiteralPath (Join-Path $repositoryRoot "hosted_copilot/workbench/$asset") -Destination $site
    }
    Copy-WorkbenchRuntimeIconAssets -IconRoot (Join-Path $repositoryRoot 'hosted_copilot/workbench/sprite') -Destination (Join-Path $site 'sprite')
    Copy-Item -LiteralPath $DisplayPath -Destination (Join-Path $site 'workbench-display.json')
    Copy-Item -LiteralPath $RuleIssuesPath -Destination (Join-Path $site 'workbench-rule-issues.json')
    $config = @{ shutdownToken = 'a' * 64; operationToken = 'b' * 64 } | ConvertTo-Json -Compress
    [IO.File]::WriteAllText((Join-Path $site 'shutdown-config.js'), "globalThis.__HOSTED_RULE_WORKBENCH__ = $config;")
    $probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $probe.Start()
    $port = ([Net.IPEndPoint]$probe.LocalEndpoint).Port
    $probe.Stop()
    $job = Start-Job -ScriptBlock $serverScript -ArgumentList $profile, $toolsRoot, $repositoryRoot, $site, $port, $fixtureCommand, $control, (Join-Path $TemporaryDirectory "$profile-working.sqlite")
    $http = [Net.Http.HttpClient]::new()
    $http.Timeout = [TimeSpan]::FromSeconds(30)
    $cancel = [Threading.CancellationTokenSource]::new()
    $url = "http://127.0.0.1:$port"
    $config = $null
    try {
        $deadline = [DateTimeOffset]::UtcNow.AddSeconds(30)
        while ($null -eq $config) {
            try { $config = $http.GetStringAsync("$url/runtime-config").GetAwaiter().GetResult() | ConvertFrom-Json }
            catch [Net.Http.HttpRequestException] {
                if ([DateTimeOffset]::UtcNow -gt $deadline) { throw }
                Start-Sleep -Milliseconds 100
            }
        }
        if ($config.workingDataInitialized -ne $false -or $null -ne $config.ruleAssistance -or $null -ne $config.relationshipReview) {
            throw "$profile advertised check or chat evidence before explicit SQL initialization"
        }
        $null = Invoke-AssistanceModelHttp $http $url @{ operation = 'initialize'; args = @{} } $config.operationToken
        Remove-Item -LiteralPath (Join-Path $site 'workbench-display.json'), (Join-Path $site 'workbench-rule-issues.json')
        $config = $http.GetStringAsync("$url/runtime-config").GetAwaiter().GetResult() | ConvertFrom-Json
        if ($config.workingDataInitialized -ne $true -or $config.ruleAssistance.model -cne $normalProfile.model -or
            $config.ruleAssistance.reasoningEffort -cne $normalProfile.reasoningEffort) { throw "$profile lost the normal assistance profile after artifact removal" }
        $expectedAuthority = Get-RuleAssistanceRuntime -RepositoryRoot $repositoryRoot -EvaluatorCommand $fixtureCommand -WorkingDatabasePath (Join-Path $TemporaryDirectory "$profile-working.sqlite")
        $obsolete = Get-ObsoleteTestAuthority $expectedAuthority $fixtureCommand
        if ($config.ruleAssistance.authoritySha256 -cne $expectedAuthority.authoritySha256 -or $obsolete -ceq $expectedAuthority.authoritySha256) {
            throw "$profile did not publish the same current authority as its independent worker"
        }
        $stale = Invoke-AssistanceModelHttp $http $url @{ operation = 'prepare-chat'; args = (New-AssistancePayload 'obsolete' $obsolete) } $config.operationToken -ExpectedStatus 409
        if ($stale.error.code -cne 'context-changed') { throw "$profile accepted an obsolete runtime authority" }
        $chatDurations = @()
        foreach ($target in @(
            @{ viewKind = 'candidate-sources'; targetKey = $key },
            @{ viewKind = 'assessment-results'; targetKey = $key },
            @{ viewKind = 'rule-issues'; targetKey = $storeContext.ruleIssues.issues[0].id }
        )) {
            $composerTimer = [Diagnostics.Stopwatch]::StartNew()
            $chat = (Invoke-AssistanceModelHttp $http $url @{ operation = 'save-composer'; args = $target + @{
                conversationId = $null; expectedRevision = 0; input = 'Previously saved input.'
            } } $config.operationToken).value
            $composerTimer.Stop()
            if ($composerTimer.Elapsed.TotalMilliseconds -ge 1000) { throw "$profile targeted composer save exceeded one second" }
            $arguments = $target + @{ conversationId = $chat.id; expectedRevision = $chat.revision; input = 'Latest unsent input.' }
            $null = Invoke-AssistanceModelHttp $http $url @{ operation = 'new-chat'; args = $arguments } '' -ExpectedStatus 403
            $clearTimer = [Diagnostics.Stopwatch]::StartNew()
            $cleared = (Invoke-AssistanceModelHttp $http $url @{ operation = 'new-chat'; args = $arguments } $config.operationToken).value
            $clearTimer.Stop()
            $chatDurations += [Math]::Round($clearTimer.Elapsed.TotalMilliseconds)
            if ($clearTimer.Elapsed.TotalMilliseconds -ge 1000) { throw "$profile targeted New Chat exceeded one second" }
            if ($cleared.id -eq $chat.id -or $cleared.input -cne 'Latest unsent input.' -or $cleared.messages.Count) {
                throw "$profile New Chat lost its confirmed replacement or unsent input"
            }
            $reloaded = (Invoke-AssistanceModelHttp $http $url @{ operation = 'get-chat'; args = $target } $config.operationToken).value
            if (($reloaded | ConvertTo-Json -Depth 100 -Compress) -cne ($cleared | ConvertTo-Json -Depth 100 -Compress)) {
                throw "$profile New Chat did not persist its confirmed result"
            }
        }
        if (-not $Quiet) { Write-Host "  Targeted New Chat ($profile): $($chatDurations -join ', ') ms" }
        $unauthorized = (Send-AssistanceHttp $http $url (New-AssistancePayload 'unauthorized') '').GetAwaiter().GetResult()
        if ([int]$unauthorized.StatusCode -ne 403) { throw "$profile assistance was not authenticated" }
        $modelOptions = @{ operation = 'model-options'; args = @{} }
        $null = Invoke-AssistanceModelHttp $http $url $modelOptions '' -ExpectedStatus 403
        $cachedOptions = @{ operation = 'cached-model-options'; args = @{} }
        $null = Invoke-AssistanceModelHttp $http $url $cachedOptions '' -ExpectedStatus 403
        $scenarioPath = Join-Path $control 'metadata-scenario'
        [IO.File]::WriteAllText($scenarioPath, 'unauthenticated')
        try {
            $cached = (Invoke-AssistanceModelHttp $http $url $cachedOptions $config.operationToken).value
            if (-not @($cached.models | Where-Object model -CEQ 'grok-fixture-model').Count -or $cached.configuration.revision -ne 0) {
                throw "$profile cached options did not read startup SQL choices independently of CLI availability"
            }
            $invalidStatus = if ($profile -ceq 'production') { 409 } else { 400 }
            $invalidCache = Invoke-AssistanceModelHttp $http $url @{ operation = 'cached-model-options'; args = @{ unexpected = $true } } $config.operationToken -ExpectedStatus $invalidStatus
            if ($invalidCache.error.code -cne 'invalid-input') {
                throw "$profile cached options did not preserve the working-data invalid-input contract"
            }
            $null = Invoke-AssistanceModelHttp $http $url @{ operation = 'model-selections'; args = @{} } $config.operationToken
        } finally {
            Remove-Item -LiteralPath $scenarioPath -Force
        }
        $options = (Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken).value
        if (-not @($options.models | Where-Object model -CEQ 'grok-fixture-model').Count -or $options.configuration.revision -ne 0) {
            throw "$profile model options lost verified choices or saved settings"
        }
        $configuration = $options.configuration
        $saveDurations = @()
        [IO.File]::WriteAllText($scenarioPath, 'unauthenticated')
        try {
            foreach ($selection in @(
                @{ view = 'candidate-sources'; name = 'chat-details'; model = 'grok-fixture-model'; effort = 'high' },
                @{ view = 'assessment-results'; name = 'assessment-details'; model = 'gemini-fixture-model'; effort = 'medium' },
                @{ view = 'rule-issues'; name = 'rule-issue'; model = 'claude-fixture-normal-model'; effort = 'low' }
            )) {
                $save = @{ operation = 'save-model-profile'; args = @{
                    expectedRevision = $configuration.revision; profile = $selection.name
                    settings = @{ model = $selection.model; reasoningEffort = $selection.effort }
                } }
                $saveTimer = [Diagnostics.Stopwatch]::StartNew()
                $configuration = (Invoke-AssistanceModelHttp $http $url $save $config.operationToken).value
                $saveTimer.Stop()
                $saveDurations += [Math]::Round($saveTimer.Elapsed.TotalMilliseconds)
                if ($saveTimer.Elapsed.TotalMilliseconds -ge 1000) { throw "$profile cached selection save exceeded the sub-second requirement" }
                if ($configuration.chatProfiles.($selection.view).model -cne $selection.model -or $configuration.chatProfiles.($selection.view).inherited) {
                    throw "$profile did not save the selected panel independently from cached choices"
                }
            }
            $afterSaves = (Invoke-AssistanceModelHttp $http $url $cachedOptions $config.operationToken).value
            if (($afterSaves.models | ConvertTo-Json -Depth 20 -Compress) -cne ($options.models | ConvertTo-Json -Depth 20 -Compress)) {
                throw "$profile selection saves changed cached choices or retirement metadata"
            }
        } finally { Remove-Item -LiteralPath $scenarioPath -Force }
        if (-not $Quiet) { Write-Host "  Cached selection saves ($profile): $($saveDurations -join ', ') ms" }
        $currentRuntime = $http.GetStringAsync("$url/runtime-config").GetAwaiter().GetResult() | ConvertFrom-Json
        if ($currentRuntime.ruleAssistance.authoritySha256 -cne $config.ruleAssistance.authoritySha256 -or
            $currentRuntime.ruleAssistance.profiles.'candidate-sources'.model -cne 'grok-fixture-model' -or
            $currentRuntime.ruleAssistance.profiles.'assessment-results'.model -cne 'gemini-fixture-model' -or
            $currentRuntime.ruleAssistance.profiles.'rule-issues'.model -cne 'claude-fixture-normal-model') {
            throw "$profile model updates changed evidence authority or crossed panel assignments"
        }
        $invalidStatus = if ($profile -ceq 'production') { 409 } else { 400 }
        foreach ($operation in @('save-configuration', 'refresh-startup-models')) {
            $invalid = Invoke-AssistanceModelHttp $http $url @{ operation = $operation; args = @{} } $config.operationToken -ExpectedStatus $invalidStatus
            if ($profile -ceq 'production' -and $invalid.error.code -cne 'invalid-input') { throw 'Raw browser configuration writes were not rejected by the public-operation boundary' }
        }
        $save.args.expectedRevision = 0
        $failure = Invoke-AssistanceModelHttp $http $url $save $config.operationToken -ExpectedStatus 409
        if ($failure.error.code -cne 'conflict' -or $failure.error.message -notlike '*configuration changed*') {
            throw "$profile lost the stale-configuration failure"
        }
        $save.args.expectedRevision = $configuration.revision
        $save.args.settings = @{ model = 'gpt-fixture-missing'; reasoningEffort = 'high' }
        $failure = Invoke-AssistanceModelHttp $http $url $save $config.operationToken -ExpectedStatus 409
        if ($failure.error.code -cne 'model-unavailable') { throw "$profile accepted an unavailable model" }
        $scenarioPath = Join-Path $control 'metadata-scenario'
        try {
            foreach ($scenario in @('missing-policy', 'unconfigured-policy')) {
                [IO.File]::WriteAllText($scenarioPath, $scenario)
                $choices = (Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken).value
                if (-not @($choices.models | Where-Object model -CEQ 'grok-fixture-model').Count) {
                    throw "$profile excluded a CLI-listed model without an explicit policy restriction"
                }
                $settings = $configuration.effectiveProfiles.'rule-issue'
                $save.args.settings = @{ model = $settings.model; reasoningEffort = $settings.reasoningEffort }
                $configuration = (Invoke-AssistanceModelHttp $http $url $save $config.operationToken).value
                $save.args.expectedRevision = $configuration.revision
                if ($configuration.effectiveProfiles.'rule-issue'.model -cne $settings.model -or
                    $configuration.effectiveProfiles.'rule-issue'.reasoningEffort -cne $settings.reasoningEffort) {
                    throw "$profile substituted settings when optional policy was not restrictive"
                }
            }
            [IO.File]::WriteAllText($scenarioPath, 'disabled-choice')
            $choices = (Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken).value
            if (@($choices.models | Where-Object model -CEQ 'grok-fixture-model').Count -or
                -not @($choices.models | Where-Object model -CEQ 'claude-fixture-normal-model').Count) {
                throw "$profile did not exclude only the explicitly disabled choice"
            }
            $save.args.settings = @{ model = 'grok-fixture-model'; reasoningEffort = 'high' }
            $failure = Invoke-AssistanceModelHttp $http $url $save $config.operationToken -ExpectedStatus 409
            if ($failure.error.code -cne 'model-unavailable') { throw "$profile accepted a model removed by explicit Refresh" }
            [IO.File]::WriteAllText($scenarioPath, 'retirement-notices')
            $choices = (Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken).value
            if (($choices.models | Where-Object model -CEQ 'gpt-fixture-chat').retirementStatusId -ne 1 -or
                ($choices.models | Where-Object model -CEQ 'claude-fixture-check').retirementStatusId -ne 2 -or
                ($choices.models | Where-Object model -CEQ 'gemini-fixture-model').retirementStatusId -ne 0 -or
                @($choices.models | Where-Object model -CEQ 'grok-fixture-model').Count) {
                throw "$profile lost advisory retirement metadata or confused retirement with availability"
            }
            foreach ($scenario in @('malformed-retirement-notices', 'malformed-retirement-code')) {
                [IO.File]::WriteAllText($scenarioPath, $scenario)
                $failure = Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken -ExpectedStatus 500
                if ($failure.error.message -notlike '*retirement*' -or $failure.error.message -like '*SYNTHETIC_SENSITIVE_VALUE*') {
                    throw "$profile did not report malformed retirement metadata safely"
                }
            }
            foreach ($scenario in @('unknown-policy', 'missing-policy-state', 'malformed-policy', 'null-policy')) {
                [IO.File]::WriteAllText($scenarioPath, $scenario)
                $failure = Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken -ExpectedStatus 500
                if ($failure.error.message -notlike '*model policy*' -or $failure.error.message -like '*SYNTHETIC_SENSITIVE_VALUE*') {
                    throw "$profile did not report supplied invalid policy safely"
                }
                $save.args.settings = @{ model = $normalProfile.model; reasoningEffort = $normalProfile.reasoningEffort }
                $configuration = (Invoke-AssistanceModelHttp $http $url $save $config.operationToken).value
                $save.args.expectedRevision = $configuration.revision
            }
            [IO.File]::WriteAllText($scenarioPath, 'unsupported-effort')
            $null = Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken
            $save.args.settings = @{ model = 'grok-fixture-model'; reasoningEffort = 'high' }
            $failure = Invoke-AssistanceModelHttp $http $url $save $config.operationToken -ExpectedStatus 409
            if ($failure.error.code -cne 'reasoning-effort-unsupported') { throw "$profile accepted an effort removed by explicit Refresh" }
        } finally { Remove-Item -LiteralPath $scenarioPath -Force }
        $preserved = (Invoke-AssistanceModelHttp $http $url $modelOptions $config.operationToken).value.configuration
        if (($preserved | ConvertTo-Json -Depth 100 -Compress) -cne ($configuration | ConvertTo-Json -Depth 100 -Compress)) {
            throw "$profile failed model changes replaced saved settings"
        }
        $save.args.settings = $null
        $configuration = (Invoke-AssistanceModelHttp $http $url $save $config.operationToken).value
        if (-not $configuration.chatProfiles.'rule-issues'.inherited -or
            $configuration.chatProfiles.'rule-issues'.model -cne $normalProfile.model -or
            $configuration.chatProfiles.'candidate-sources'.model -cne 'grok-fixture-model') {
            throw "$profile reset did not preserve independent overrides"
        }
        $payload = New-AssistancePayload 'warning' $config.ruleAssistance.authoritySha256
        $response = (Send-AssistanceHttp $http $url $payload $config.operationToken).GetAwaiter().GetResult()
        if ([int]$response.StatusCode -ne 200) { throw ($response.Content.ReadAsStringAsync().GetAwaiter().GetResult()) }
        $answer = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
        if ($answer.model -cne 'grok-fixture-model' -or $answer.reasoningEffort -cne 'high') { throw "$profile chat worker lost its owning panel profile" }
        $response = (Send-AssistanceHttp $http $url (New-AssistancePayload 'no-answer' $config.ruleAssistance.authoritySha256) $config.operationToken).GetAwaiter().GetResult()
        $failure = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json -Depth 20
        if ([int]$response.StatusCode -ne 500 -or $failure.error.code -cne 'cli-response-error' -or $failure.error.message -notlike '*failed or aborted*' -or
            $failure.error.diagnosticId -cnotmatch '^[a-f0-9]{32}$') { throw "$profile did not preserve structured worker error details across the HTTP boundary" }
        Remove-Item -LiteralPath (Join-Path ([IO.Path]::GetTempPath()) "hosted-rule-assistance-diagnostics/$($failure.error.diagnosticId).json")
        $pending = Send-AssistanceHttp $http $url (New-AssistancePayload 'hold' $config.ruleAssistance.authoritySha256) $config.operationToken $cancel.Token
        $worker = Wait-AssistanceWorker -Response $pending
        $asset = $http.GetAsync("$url/styles.css")
        if (-not $asset.Wait(2000) -or [int]$asset.GetAwaiter().GetResult().StatusCode -ne 200) { throw "$profile blocked HTTP while assistance was working" }
        $modelRequest = Send-AssistanceHttp -Http $http -Url $url -Payload $modelOptions -Token $config.operationToken -Endpoint 'working-data'
        if (-not $modelRequest.Wait(10000) -or [int]$modelRequest.GetAwaiter().GetResult().StatusCode -ne 200) {
            throw "$profile model metadata waited behind the held chat worker"
        }
        $cancel.Cancel()
        Assert-AssistanceStopped $worker
        Remove-Item -LiteralPath (Join-Path $control 'held.json')
        $pending = Send-AssistanceHttp $http $url (New-AssistancePayload 'hold' $config.ruleAssistance.authoritySha256) $config.operationToken
        $worker = Wait-AssistanceWorker -Response $pending
        $shutdown = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$url/shutdown")
        $shutdown.Headers.Add('X-Workbench-Shutdown-Token', [string]$config.shutdownToken)
        $response = $http.SendAsync($shutdown).GetAwaiter().GetResult()
        if ([int]$response.StatusCode -ne 200 -or -not (Wait-Job $job -Timeout 10)) { throw "$profile did not shut down during assistance" }
        Assert-AssistanceStopped $worker
        Remove-Item -LiteralPath (Join-Path $control 'held.json')
        $null = Receive-Job $job -ErrorAction Stop
        Add-AssistanceTestResult -Name "assistance-$profile-http" -Detail 'Authenticated cached saves below one second, explicit discovery, independent profiles, reset, failure checks, chat attribution, concurrent metadata, cancellation and cleanup'
    } finally {
        if ($job.State -notin @('Completed', 'Failed', 'Stopped') -and $null -ne $config) {
            $shutdown = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$url/shutdown")
            $shutdown.Headers.Add('X-Workbench-Shutdown-Token', [string]$config.shutdownToken)
            try {
                $null = $http.SendAsync($shutdown).GetAwaiter().GetResult()
                $null = Wait-Job $job -Timeout 10
            } catch [Net.Http.HttpRequestException] {
                Write-Warning "Assistance fixture shutdown failed: $($_.Exception.Message)"
            } finally {
                $shutdown.Dispose()
            }
        }
        $cancel.Cancel()
        $cancel.Dispose()
        $http.Dispose()
        if ($job.State -notin @('Completed', 'Failed', 'Stopped')) { Stop-Job $job }
        Remove-Job $job -Force
    }

    Start-AssistanceTest -Name "assistance-$profile-startup" -Detail 'Checking persisted startup recovery for retired models, unsupported efforts and disabled models'
    $database = Join-Path $TemporaryDirectory "$profile-startup-working.sqlite"
    $seed = Initialize-WorkbenchModelConfiguration -DatabasePath $database
    $null = Invoke-WorkbenchWorkingStore -DatabasePath $database -Operation 'save-configuration' -Arguments @{
        expectedRevision = 0
        profiles = @{
            default = $seed.default; ruleEvaluation = $seed.ruleEvaluation
            'chat-details' = @{ model = 'gpt-fixture-retired'; reasoningEffort = 'high' }
            'assessment-details' = @{ model = 'claude-fixture-normal-model'; reasoningEffort = 'high' }
            'rule-issue' = @{ model = 'grok-fixture-model'; reasoningEffort = 'high' }
        }
    }
    $startupContext = Get-WorkbenchStoreContext `
        -CatalogPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/instruction-catalog.json') `
        -ProtectedRulesPath (Join-Path $repositoryRoot 'hosted_copilot/copilot-rule-catalog/protected-rules.json') `
        -DisplayPath $DisplayPath -RuleIssuesPath $RuleIssuesPath -DatabasePath $database
    $null = Invoke-WorkbenchWorkingStore -DatabasePath $database -Operation 'initialize' -Context $startupContext
    $scenarioPath = Join-Path $control 'metadata-scenario'
    [IO.File]::WriteAllText($scenarioPath, 'startup-chat-fallback')
    $job = Start-Job -ScriptBlock $serverScript -ArgumentList $profile, $toolsRoot, $repositoryRoot, $site, $port, $fixtureCommand, $control, $database
    $http = [Net.Http.HttpClient]::new()
    $http.Timeout = [TimeSpan]::FromSeconds(30)
    $config = $null
    try {
        $deadline = [DateTimeOffset]::UtcNow.AddSeconds(30)
        while ($null -eq $config) {
            try { $config = $http.GetStringAsync("$url/runtime-config").GetAwaiter().GetResult() | ConvertFrom-Json }
            catch [Net.Http.HttpRequestException] {
                if ([DateTimeOffset]::UtcNow -gt $deadline) { throw }
                Start-Sleep -Milliseconds 100
            }
        }
        foreach ($view in @('candidate-sources', 'assessment-results', 'rule-issues')) {
            $panel = $config.ruleAssistance.profiles.$view
            if (-not $panel.inherited -or $panel.model -cne $seed.default.model -or $panel.reasoningEffort -cne $seed.default.reasoningEffort) {
                throw "$profile startup did not expose persisted default inheritance to the panel UI"
            }
        }
        $saved = Invoke-WorkbenchWorkingStore -DatabasePath $database -Operation 'model-selections'
        if ($saved.profiles.PSObject.Properties.Name.Count -ne 2 -or $saved.revision -ne 2 -or
            $saved.profiles.default.model -cne $seed.default.model -or $saved.profiles.ruleEvaluation.model -cne $seed.ruleEvaluation.model) {
            throw "$profile startup did not persist only chat recovery while preserving required assignments"
        }
        $shutdown = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$url/shutdown")
        $shutdown.Headers.Add('X-Workbench-Shutdown-Token', [string]$config.shutdownToken)
        $response = $http.SendAsync($shutdown).GetAwaiter().GetResult()
        if ([int]$response.StatusCode -ne 200 -or -not (Wait-Job $job -Timeout 10)) { throw "$profile startup fixture did not shut down" }
        $launcherLines = @(Receive-Job $job -ErrorAction Stop)
        if ($profile -ceq 'production') {
            $availability = [Array]::IndexOf($launcherLines, 'LLM AVAILABILITY')
            $discovery = [Array]::IndexOf($launcherLines, 'LLM DISCOVERY')
            $nextSection = [Array]::IndexOf($launcherLines, 'NEW HOSTED RULE WORKBENCH')
            $prerequisites = [Array]::IndexOf($launcherLines, 'PREREQUISITES')
            if ($prerequisites -lt 0 -or $availability -le $prerequisites -or $discovery -le $availability -or $nextSection -le $discovery) {
                throw 'Expected Prerequisites, LLM Availability, and LLM Discovery before the Workbench summary'
            }
            $choices = (Invoke-WorkbenchWorkingStore -DatabasePath $database -Operation 'cached-model-options').models
            $expected = @($choices | ForEach-Object { "[FOUND] $($_.model) : $($_.reasoningEfforts -join '/'); CLI 1.0.102" })
            $found = @($launcherLines[$discovery..($nextSection - 1)] -cmatch '^\[FOUND\]' -replace '\s+', ' ')
            if (Compare-Object -ReferenceObject $expected -DifferenceObject $found -CaseSensitive -SyncWindow 0) {
                throw 'LLM Discovery rows must match the picker order, supported efforts, and CLI version'
            }
        }
        Add-AssistanceTestResult -Name "assistance-$profile-startup" -Detail 'All three recovered panel profiles persisted and exposed by runtime configuration without changing required profiles'
    } finally {
        if ($job.State -notin @('Completed', 'Failed', 'Stopped') -and $null -ne $config) {
            $shutdown = [Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::Post, "$url/shutdown")
            $shutdown.Headers.Add('X-Workbench-Shutdown-Token', [string]$config.shutdownToken)
            try {
                $null = $http.SendAsync($shutdown).GetAwaiter().GetResult()
                $null = Wait-Job $job -Timeout 10
            } catch [Net.Http.HttpRequestException] {
                Write-Warning "Startup fixture shutdown failed: $($_.Exception.Message)"
            } finally { $shutdown.Dispose() }
        }
        if ($job.State -notin @('Completed', 'Failed', 'Stopped')) { Stop-Job $job }
        Remove-Job $job -Force
        $http.Dispose()
        Remove-Item -LiteralPath $scenarioPath -Force
    }
}
Complete-AssistanceTestOutput
