[CmdletBinding()]
param(
    [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Documents,
    [Parameter(Mandatory)][string]$ProviderPath
)

$ErrorActionPreference = 'Stop'

function Get-BaselineDocuments {
    param([object[]]$Sources)

    $found = [hashtable]::new([StringComparer]::Ordinal)
    if (!$Sources.Count -or !(Test-Path -LiteralPath $ProviderPath -PathType Container)) { return $found }

    # Verify the exact path and bytes at the declared revision, even for unchanged documents.
    $start = [Diagnostics.ProcessStartInfo]::new('git')
    $start.WorkingDirectory = (Resolve-Path -LiteralPath $ProviderPath).Path
    $start.Arguments = '--no-pager --no-lazy-fetch cat-file --batch'
    $start.UseShellExecute = $false
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $process = [Diagnostics.Process]::Start($start)
    try {
        $reader = [IO.BinaryReader]::new($process.StandardOutput.BaseStream)
        foreach ($source in $Sources) {
            $object = "$($source.baseline.revision):$($source.path)"
            if ($object -cnotmatch '^[0-9a-f]{40}:contributing/[^\r\n]+\.md$') { throw "Invalid baseline object: $object" }
            $process.StandardInput.Write("$object`n")
            $process.StandardInput.Flush()
            $header = ''
            while (($byte = $reader.ReadByte()) -ne 10) { $header += [char]$byte }
            if ($header.EndsWith(' missing')) { continue }
            if ($header -notmatch '^[0-9a-f]+ blob (\d+)$') { throw "Cannot read contributor blob: $header" }
            $bytes = $reader.ReadBytes([int]$Matches[1])
            if ($reader.ReadByte() -ne 10) { throw "Invalid Git response for $object" }
            $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
            if ($hash -ne $source.baselineSha256) { throw "Baseline hash mismatch for $object" }
            $found[$source.path] = [Text.Encoding]::UTF8.GetString($bytes)
        }
        $process.StandardInput.Close()
        $process.WaitForExit()
        if ($process.ExitCode) { throw "Git could not read contributor blobs at $ProviderPath" }
    }
    finally {
        $process.StandardInput.Dispose()
        $process.Dispose()
    }
    return $found
}

function Get-Headings {
    param([string]$Content)

    if (!$Content) { return }
    $markdown = (ConvertFrom-Markdown -InputObject $Content).Tokens
    foreach ($node in $markdown) {
        if ($node -is [Markdig.Syntax.HeadingBlock]) {
            $span = $node.Inline.Span
            $title = if ($span.Length -gt 0) { $Content.Substring($span.Start, $span.Length) } else { 'Untitled heading' }
            [pscustomobject]@{ line = $node.Line + 1; title = $title }
        }
    }
}

function Get-ChangedSections {
    param([object[]]$Headings, [int]$Start, [int]$Count)

    if (!$Count) { return }
    $active = 'Document start'
    foreach ($heading in $Headings) {
        if ($heading.line -ge $Start + $Count) { break }
        if ($heading.line -gt $Start) { $active }
        $active = $heading.title
    }
    $active
}

function Get-DocumentHunks {
    param([string]$Before, [string]$After)

    $oldHeadings = @(Get-Headings $Before)
    $newHeadings = @(Get-Headings $After)
    $right = $null
    $left = [IO.Path]::GetTempFileName()
    try {
        $right = [IO.Path]::GetTempFileName()
        [IO.File]::WriteAllText($left, $Before)
        [IO.File]::WriteAllText($right, $After)
        $lines = @(git --no-pager -c core.autocrlf=false diff --no-index --no-color --no-ext-diff --no-textconv --text --unified=0 -- $left $right)
        if ($LASTEXITCODE -notin 0, 1) { throw "Git diff failed with exit code $LASTEXITCODE" }
    }
    finally {
        [IO.File]::Delete($left)
        if ($right) { [IO.File]::Delete($right) }
    }

    foreach ($chunk in (($lines -join "`n") -split '(?m)(?=^@@ -)')) {
        if ($chunk -notmatch '^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@') { continue }
        $sections = @(
            Get-ChangedSections $oldHeadings $Matches[1] ($Matches[2] ?? 1)
            Get-ChangedSections $newHeadings $Matches[3] ($Matches[4] ?? 1)
        )
        [pscustomobject]@{ sections = @($sections | Select-Object -Unique); diff = $chunk.TrimEnd("`n") }
    }
}

$removed = @($Documents | Where-Object status -eq 'removed')
$added = @($Documents | Where-Object { !$_.baselineSha256 -and !$_.error })
$moves = @{}
foreach ($doc in $added) {
    $matchesOld = @($removed | Where-Object baselineSha256 -eq $doc.currentSha256)
    if ($matchesOld.Count -eq 1 -and @($added | Where-Object currentSha256 -eq $doc.currentSha256).Count -eq 1) {
        $moves[$doc.currentSha256] = $matchesOld[0]
    }
}

$baselines = Get-BaselineDocuments @($Documents | Where-Object baselineSha256)
foreach ($doc in $Documents | Sort-Object path -CaseSensitive) {
    if ($doc.status -eq 'removed' -and $moves.ContainsKey($doc.baselineSha256)) { continue }
    $previous = $null
    $problem = $doc.error
    $hunks = @()
    $status = $doc.status
    if (!$problem) {
        if (!$doc.baselineSha256 -and $moves.ContainsKey($doc.currentSha256)) {
            $previous = $moves[$doc.currentSha256]
            $status = 'renamed'
        }
        if (($previous ?? $doc).baselineSha256 -and !$baselines.ContainsKey(($previous ?? $doc).path)) {
            $problem = "Baseline not found in $ProviderPath. Supply -ProviderPath with the recorded AzureRM history."
        }
        elseif ($status -eq 'unchanged') {
            continue
        }
        elseif (!$previous) {
            if (!$doc.baselineSha256) { $status = 'added' }
            $before = $baselines[$doc.path]
            $hunks = @(Get-DocumentHunks $before $doc.content)
        }
    }
    [pscustomobject]@{
        path = $doc.path
        previousPath = $previous.path
        status = $status
        baseline = ($previous ?? $doc).baseline
        baselineSha256 = $doc.baselineSha256 ?? $previous.baselineSha256
        currentSha256 = $doc.currentSha256
        files = @($doc.files + $previous.files | Where-Object { $_ } | Sort-Object -Unique)
        rules = @($doc.rules + $previous.rules | Where-Object { $_ } | Sort-Object file, ruleId -Unique)
        hunks = $hunks
        error = $problem
    }
}
