Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ('--headless' -cin @($args)) {
    & (Join-Path $PSScriptRoot 'copilot-metadata-evaluator.ps1') @args
    return
}

$arguments = @($args)
$modelIndex = [Array]::IndexOf($arguments, '--model')
if ($modelIndex -lt 0) { throw 'Browser evaluator requires an explicit model' }
$prompt = [Console]::In.ReadToEnd()
if (-not $prompt.Contains('## Boundaries', [StringComparison]::Ordinal)) { throw 'Browser evaluator requires prompt boundaries' }
$chatMarker = "`n## Supplied Context`n"
$chatOffset = $prompt.LastIndexOf($chatMarker, [StringComparison]::Ordinal)
if ($chatOffset -ge 0) {
    $context = $prompt.Substring($chatOffset + $chatMarker.Length) | ConvertFrom-Json -Depth 100 -DateKind String
    $answer = @{
        message = 'Catalog advice <img src=x onerror=alert(1)>.'
        suggestedWording = if ($context.viewKind -ceq 'rule-issues') { $null } else { "$($context.currentRule.proposedText) Preserve the reviewed obligations." }
    }
}
else {
    $marker = "## Supplied Quoted Catalog Data`n"
    $offset = $prompt.IndexOf($marker, [StringComparison]::Ordinal)
    if ($offset -lt 0) { throw 'Browser evaluator requires framed relationship data' }
    $context = $prompt.Substring($offset + $marker.Length) | ConvertFrom-Json -Depth 100 -DateKind String
    $control = [Environment]::GetEnvironmentVariable('HOSTED_BROWSER_TEST_CONTROL')
    if ([string]::IsNullOrWhiteSpace($control)) { throw 'Browser evaluator requires an isolated control directory' }
    $modePath = Join-Path $control 'relationship-mode'
    $mode = if (Test-Path -LiteralPath $modePath) { [IO.File]::ReadAllText($modePath) } else { 'success' }
    $findings = @()
    if ($mode -cin @('conflict', 'grouped-conflict', 'partial-overlap')) {
        $subject = @($context.effectiveCatalog | Where-Object id -CEQ $context.changedRuleIds[0])[0]
        $relatedIds = @('IMPL-PATCH-001')
        if ($mode -ceq 'grouped-conflict') { $relatedIds += [IO.File]::ReadAllText((Join-Path $control 'relationship-third-rule')) }
        $findings = @($relatedIds | ForEach-Object {
            $relatedId = $_
            $related = @($context.effectiveCatalog | Where-Object { $_.id -ceq $relatedId -and $_.status -ceq 'active' })[0]
            @{
                ruleId = $subject.id; relatedRuleId = $related.id
                relationship = if ($mode -ceq 'partial-overlap') { 'partial-overlap' } else { 'conflicts' }
                ruleQuote = if ($mode -ceq 'partial-overlap') { $subject.text.Split('. ')[0] } else { $subject.text }
                relatedQuote = if ($mode -ceq 'partial-overlap') { $related.text.Split('. ')[0] } else { $related.text }
                relatedText = $related.text
                rationale = if ($mode -ceq 'partial-overlap') { 'Both passages require explicit clearing when an update would otherwise preserve omitted properties.' } else { 'Synthetic relationship finding for readiness coverage.' }
            }
        })
    }
    elseif ($mode -cne 'success') { throw 'Unsupported browser relationship fixture mode' }
    $answer = @{ findings = $findings }
    '{"type":"model.call_start","data":{}}'
}

@{ type = 'assistant.message'; data = @{ model = $arguments[$modelIndex + 1]; content = ($answer | ConvertTo-Json -Depth 20 -Compress) } } | ConvertTo-Json -Depth 30 -Compress
'{"type":"assistant.turn_end","data":{}}'
'{"type":"result","data":{}}'
