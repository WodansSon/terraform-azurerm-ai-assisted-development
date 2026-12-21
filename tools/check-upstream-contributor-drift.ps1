param(
    [string] $ManifestPath = "tools/config/upstream-contributor.json",
    [ValidateSet("Text", "Json")]
    [string] $OutputFormat = "Text",
    [switch] $FailOnDrift,
    [Alias('show-upstream-changes')]
    [switch] $ShowUpstreamChanges,
    [string] $ProviderPath = (Join-Path $PSScriptRoot '../../terraform-provider-azurerm'),
    [ValidatePattern('^[0-9a-f]{40}$')]
    [string] $Revision
)

$ErrorActionPreference = "Stop"
if (!$ShowUpstreamChanges -and ($Revision -or $PSBoundParameters.ContainsKey('ProviderPath'))) {
    throw 'Use -ShowUpstreamChanges with -Revision or -ProviderPath.'
}
$comparisonMode = "deterministic-source-drift-and-explicit-reference-discovery"
$resolvedManifestPath = if ([System.IO.Path]::IsPathRooted($ManifestPath)) {
    $ManifestPath
}
else {
    Join-Path (Get-Location).Path $ManifestPath
}

if (-not (Test-Path -LiteralPath $resolvedManifestPath)) {
    throw "manifest file not found: $ManifestPath"
}

$manifest = Get-Content -LiteralPath $resolvedManifestPath -Raw | ConvertFrom-Json

$repoRoot = Split-Path -Parent $PSScriptRoot
$workingDirectoryRoot = (Get-Location).Path

if (-not $manifest.sources -or $manifest.sources.Count -eq 0) {
    throw "manifest does not contain any sources"
}

if (-not $manifest.catalog) {
    throw "manifest does not contain a catalog section"
}

if (-not $manifest.catalog.contributorTreeUrl) {
    throw "manifest catalog does not contain contributorTreeUrl"
}

if (-not $manifest.catalog.topicContentsApiUrl) {
    throw "manifest catalog does not contain topicContentsApiUrl"
}

function Format-DriftStatusLine {
    param(
        [Parameter(Mandatory = $true)]
        [string] $Status,

        [Parameter(Mandatory = $true)]
        [string] $Name,

        [Parameter(Mandatory = $true)]
        [string] $Detail
    )

    $statusLabel = "[{0}]" -f $Status.ToUpperInvariant()

    return ("{0,-11}{1,-52}: {2}" -f $statusLabel, $Name, $Detail)
}

function Start-DriftStage {
    param(
        [Parameter(Mandatory = $true)]
        [string] $Name
    )

    if ($OutputFormat -eq "Text") {
        Write-Host (Format-DriftStatusLine -Status "running" -Name ("upstream-drift/{0}" -f $Name) -Detail "IN PROGRESS")
    }

    return (Get-Date)
}

function Complete-DriftStage {
    param(
        [Parameter(Mandatory = $true)]
        [string] $Name,

        [Parameter(Mandatory = $true)]
        [datetime] $Started
    )

    if ($OutputFormat -eq "Text") {
        $durationSeconds = [Math]::Round(((Get-Date) - $Started).TotalSeconds, 2)
        Write-Host (Format-DriftStatusLine -Status "passed" -Name ("upstream-drift/{0}" -f $Name) -Detail ("{0}s" -f $durationSeconds))
    }
}

$githubMarkdownRoot = Join-Path $repoRoot ".github"
$docsMarkdownRoot = Join-Path $repoRoot "docs"
$markdownRoots = @($githubMarkdownRoot, $docsMarkdownRoot)

$contributorTreeUrl = $manifest.catalog.contributorTreeUrl.TrimEnd('/')

if (-not (Test-Path -LiteralPath $githubMarkdownRoot) -and -not (Test-Path -LiteralPath $docsMarkdownRoot)) {
    $repoRoot = $workingDirectoryRoot
    $githubMarkdownRoot = Join-Path $repoRoot ".github"
    $docsMarkdownRoot = Join-Path $repoRoot "docs"
    $markdownRoots = @($githubMarkdownRoot, $docsMarkdownRoot)
}

function Convert-ToRepoRelativePath {
    param(
        [Parameter(Mandatory = $true)]
        [string] $FullPath
    )

    $relative = Resolve-Path -LiteralPath $FullPath | ForEach-Object {
        $_.Path.Substring($repoRoot.Length).TrimStart([char[]]@([char]'\', [char]'/' ))
    }

    return ($relative -replace "\\", "/")
}

function Convert-ToCanonicalUpstreamTopicUrl {
    param(
        [Parameter(Mandatory = $true)]
        [string] $Reference
    )

    $trimmed = $Reference.Trim()

    if ([string]::IsNullOrWhiteSpace($trimmed)) {
        return $null
    }

    if ($trimmed.Contains('*') -or $trimmed.Contains('?')) {
        return $null
    }

    if ($trimmed -match '^(https://github\.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/[^)\s]+\.md)$') {
        return $matches[1]
    }

    if ($trimmed -match '^https://raw\.githubusercontent\.com/hashicorp/terraform-provider-azurerm/main/contributing/topics/([^)\s]+\.md)$') {
        return "$contributorTreeUrl/topics/$($matches[1])"
    }

    if ($trimmed -match '^hashicorp/terraform-provider-azurerm/contributing/topics/([^)\s]+\.md)$') {
        return "$contributorTreeUrl/topics/$($matches[1])"
    }

    if ($trimmed -match '^contributing/topics/([^)\s]+\.md)$') {
        return "$contributorTreeUrl/topics/$($matches[1])"
    }

    if ($trimmed -match '^topics/([^)\s]+\.md)$') {
        return "$contributorTreeUrl/topics/$($matches[1])"
    }

    return $null
}

function Get-GitHubHeaders {
    $headers = @{ Accept = "application/vnd.github+json"; "User-Agent" = "terraform-azurerm-ai-toolkit-drift-checker" }
    $token = if (-not [string]::IsNullOrWhiteSpace($env:GITHUB_TOKEN)) {
        $env:GITHUB_TOKEN
    }
    elseif (-not [string]::IsNullOrWhiteSpace($env:GH_TOKEN)) {
        $env:GH_TOKEN
    }

    if (-not [string]::IsNullOrWhiteSpace($token)) {
        $headers.Authorization = "Bearer $token"
    }
    return $headers
}

function Format-ContributorSummary {
    param([object[]]$Windows, [object[]]$History, [int]$IncompleteCount)

    '### Upstream Comparison Windows:'
    ''
    $extraHeader = if ($IncompleteCount) { ' Incomplete |' }
    $extraRule = if ($IncompleteCount) { ' ---: |' }
    "| Recorded Baseline | Revision | Documents | Changed | Unchanged |$extraHeader"
    "| --- | --- | ---: | ---: | ---: |$extraRule"
    $total = 0
    $totalChanged = 0
    $totalUnchanged = 0
    foreach ($window in $Windows) {
        $baseline = if ($window.Group[0].baselineSha256) { $window.Group[0].baseline }
        $date = if ($baseline) { ([DateTimeOffset]$baseline.recordedAt).UtcDateTime.ToString('yyyy-MM-dd') } else { 'No baseline' }
        $revision = if ($baseline) { '`{0}`' -f $baseline.revision.Substring(0, 10) } else { '-' }
        $failed = @($window.Group | Where-Object error).Count
        $unchanged = @($window.Group | Where-Object { !$_.error -and $_.status -eq 'unchanged' }).Count
        $changed = $window.Count - $unchanged - $failed
        $extra = if ($IncompleteCount) { " $failed |" }
        "| $date | $revision | $($window.Count) | $changed | $unchanged |$extra"
        $total += $window.Count
        $totalChanged += $changed
        $totalUnchanged += $unchanged
    }
    $extra = if ($IncompleteCount) { " **$IncompleteCount** |" }
    "| **Total** | | **$total** | **$totalChanged** | **$totalUnchanged** |$extra"
    ''
    '### Upstream Activity:'
    ''
    '| Commits | Modifications | Added | Renamed | Removed | Incomplete |'
    '| ---: | ---: | ---: | ---: | ---: | ---: |'
    $commits = @($History | Select-Object -ExpandProperty revision -Unique).Count
    $modified = @($History | Where-Object status -eq 'modified').Count
    $added = @($History | Where-Object status -eq 'added').Count
    $renamed = @($History | Where-Object status -eq 'renamed').Count
    $removed = @($History | Where-Object status -eq 'removed').Count
    "| $commits | $modified | $added | $renamed | $removed | $IncompleteCount |"
}

function Get-ContributorHistory {
    param([object[]]$Documents, [object]$CatalogBaseline)

    $api = 'https://api.github.com/repos/hashicorp/terraform-provider-azurerm/commits'
    $headers = Get-GitHubHeaders
    $starts = @{}
    $paths = [hashtable]::new([StringComparer]::Ordinal)
    foreach ($doc in $Documents) { $paths[$doc.path] = $doc.baseline.revision }

    # A reviewed main commit need not itself touch contributing. Locate the last
    # contributor commit included in each snapshot, not a date-based approximation.
    foreach ($baseline in @($CatalogBaseline) + @($Documents.baseline)) {
        $sha = $baseline.revision
        if (!$sha -or $sha -cnotmatch '^[0-9a-f]{40}$' -or !$baseline.recordedAt) {
            throw 'Each comparison baseline requires a full upstream revision and recordedAt timestamp.'
        }
        if ($baseline.reviewedAt -and [DateTimeOffset]$baseline.reviewedAt -gt [DateTimeOffset]$baseline.recordedAt) {
            throw "Review date is later than the recorded baseline for $sha"
        }
        if ($starts.ContainsKey($sha)) { continue }
        $tip = Invoke-RestMethod -Headers $headers -Uri "${api}?sha=$sha&path=contributing&per_page=1"
        if (!$tip -or !$tip[0].sha) { throw "Cannot find contributor history at baseline $sha" }
        $starts[$sha] = $tip[0].sha
    }

    $page = 1
    while ($starts.Count) {
        $commits = Invoke-RestMethod -Headers $headers -Uri "${api}?sha=$Revision&path=contributing&per_page=100&page=$page"
        if (!$commits.Count) {
            throw "Cannot establish contributor history from $($starts.Keys -join ', ') to $Revision. Check baseline ancestry."
        }
        foreach ($item in $commits) {
            $sha = $item.sha
            foreach ($start in @($starts.Keys)) {
                if ($starts[$start] -eq $sha) { $starts.Remove($start) }
            }
            if (!$starts.Count) { break }

            $files = @(Get-ContributorCommitFiles $item $api $headers)
            foreach ($file in $files) {
                $path = $file.filename
                $old = $file.previous_filename
                if ($path -notmatch '^contributing/(README|topics/.+)\.md$' -and
                    $old -notmatch '^contributing/(README|topics/.+)\.md$') { continue }
                $start = $paths[$old ?? $path] ?? $paths[$path] ?? $CatalogBaseline.revision
                $inDocumentWindow = $starts.ContainsKey($start)
                $inCatalogWindow = $starts.ContainsKey($CatalogBaseline.revision) -and $file.status -in 'added','removed','renamed'
                if (!$inDocumentWindow -and !$inCatalogWindow) { continue }
                [pscustomobject]@{
                    revision = $sha
                    committedAt = $item.commit.committer.date
                    path = $path
                    previousPath = $old
                    status = $file.status
                    baselineRevision = if ($inDocumentWindow) { $start } else { $CatalogBaseline.revision }
                    catalogOnly = !$inDocumentWindow
                }
            }
        }
        $page++
    }
}

function Get-ContributorCommitFiles {
    param($Item, [string]$Api, [hashtable]$Headers)

    $sha = $Item.sha
    $parent = $Item.parents[0].sha
    if (Test-Path -LiteralPath $ProviderPath -PathType Container) {
        git --no-pager --no-lazy-fetch -C $ProviderPath cat-file -e "$sha^{commit}" 2>$null
        if ($LASTEXITCODE -eq 0) {
            $rows = git --no-pager --no-lazy-fetch -C $ProviderPath -c core.quotePath=false diff-tree -r --name-status --find-renames $parent $sha -- contributing
            if ($LASTEXITCODE) { throw "Cannot inspect contributor changes at $sha" }
            foreach ($row in $rows) {
                $parts = $row -split "`t"
                $status = switch ($parts[0][0]) {
                    'A' { 'added' }
                    'D' { 'removed' }
                    'R' { 'renamed' }
                    'M' { 'modified' }
                    default { throw "Unexpected contributor change at ${sha}: $row" }
                }
                [pscustomobject]@{
                    filename = $parts[-1]
                    previous_filename = if ($status -eq 'renamed') { $parts[1] }
                    status = $status
                }
            }
            return
        }
    }

    # A local clone may predate the pinned upstream tip. Never fetch into it.
    $page = 1
    do {
        $detail = Invoke-RestMethod -Headers $Headers -Uri "$Api/${sha}?per_page=100&page=$page" -ResponseHeadersVariable response
        if ($detail.sha -ne $sha -or !$detail.files) { throw "Incomplete upstream file list at $sha" }
        $detail.files
        $page++
    } while ($response.Link -match 'rel="next"')
}

function Get-UpstreamTopicPaths {
    param(
        [Parameter(Mandatory = $true)]
        [string] $ContentsApiUrl
    )

    $pendingUrls = [System.Collections.Generic.Queue[string]]::new()
    $pendingUrls.Enqueue($ContentsApiUrl)
    $topicPaths = @()
    $headers = Get-GitHubHeaders
    while ($pendingUrls.Count -gt 0) {
        $response = Invoke-RestMethod -Uri $pendingUrls.Dequeue() -Headers $headers
        $entries = @($response)

        foreach ($entry in $entries) {
            if ($entry.type -eq "dir") {
                $pendingUrls.Enqueue($entry.url)
                continue
            }

            if ($entry.type -eq "file" -and $entry.path -match '^contributing/topics/(.+\.md)$') {
                $topicPath = Convert-ToCanonicalUpstreamTopicUrl -Reference $entry.path
                if ($null -ne $topicPath) {
                    $topicPaths += $topicPath
                }
            }
        }
    }

    $topicPaths | Sort-Object -Unique -CaseSensitive:$ShowUpstreamChanges
}

function Get-TrackedTopicMetadata {
    param(
        [Parameter(Mandatory = $true)]
        [object[]] $Sources,
        [Parameter(Mandatory = $true)]
        [string] $TopicBaseRawUrlPrefix
    )

    $Sources |
        Where-Object { $_.rawUrl -like "$TopicBaseRawUrlPrefix*" -and $_.rawUrl -match '/contributing/topics/.+\.md$' } |
        ForEach-Object {
            $path = $null
            if ($_.rawUrl -match '/contributing/topics/(.+\.md)$') {
                $path = Convert-ToCanonicalUpstreamTopicUrl -Reference ("contributing/topics/{0}" -f $matches[1])
            }

            [pscustomobject]@{
                id = $_.id
                title = $_.title
                domain = $_.domain
                rawUrl = $_.rawUrl
                path = $path
            }
        }
}

function Get-TopicMatchesFromText {
    param(
        [Parameter(Mandatory = $true)]
        [AllowEmptyString()]
        [string] $Text
    )

    $pattern = 'https://github\.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/[^)\s]+\.md|https://raw\.githubusercontent\.com/hashicorp/terraform-provider-azurerm/main/contributing/topics/[^)\s]+\.md|hashicorp/terraform-provider-azurerm/contributing/topics/[^)\s]+\.md|contributing/topics/[^)\s]+\.md|topics/[^)\s]+\.md'

    [regex]::Matches($Text, $pattern) |
        ForEach-Object { Convert-ToCanonicalUpstreamTopicUrl -Reference $_.Value } |
        Where-Object { $null -ne $_ }
}

function Get-CitationText {
    param([string] $Content)

    if (-not $Content.Contains(']:')) {
        return $Content
    }

    # Count destinations at their Markdown uses, never at the definition table.
    # Preserve line numbers for reporting, including multi-line definitions.
    $document = (ConvertFrom-Markdown -InputObject $Content).Tokens
    $lines = $Content -split '\r?\n'
    foreach ($node in [Markdig.Syntax.MarkdownObjectExtensions]::Descendants($document)) {
        if ($node -is [Markdig.Syntax.LinkReferenceDefinition] -and $node.Label) {
            $definition = $Content.Substring($node.Span.Start, $node.Span.Length)
            $last = $node.Line + [regex]::Matches($definition, '\n').Count
            for ($i = $node.Line; $i -le $last; $i++) {
                $lines[$i] = ''
            }
        }
        elseif ($node -is [Markdig.Syntax.Inlines.LinkInline] -and $node.Reference) {
            $lines[$node.Line] += " ($($node.Url))"
        }
    }
    return $lines -join "`n"
}

function Get-RuleInventory {
    param([object[]] $Files)

    $Files | ForEach-Object {
        $lines = $_.text -split '\r?\n'
        $repoRelativePath = $_.file
        $startIndexes = @()

        for ($i = 0; $i -lt $lines.Count; $i++) {
            if ($lines[$i] -match '^###\s+([A-Z]+-[A-Z]+-\d+[A-Z]*):') {
                $startIndexes += [pscustomobject]@{
                    lineIndex = $i
                    ruleId = $matches[1]
                }
            }
        }

        foreach ($start in $startIndexes) {
            $endIndex = $lines.Count
            foreach ($candidate in $startIndexes) {
                if ($candidate.lineIndex -gt $start.lineIndex) {
                    $endIndex = $candidate.lineIndex
                    break
                }
            }

            $section = @($lines[$start.lineIndex..($endIndex - 1)])
            $provenance = $null
            $evidenceLines = @()
            $evidenceIndex = -1

            foreach ($line in $section) {
                if ($line -match '^- \*\*Provenance\*\*:\s*(.+?)\.?\s*$') {
                    $provenance = $matches[1].Trim()
                    break
                }
            }

            for ($i = 0; $i -lt $section.Count; $i++) {
                if ($section[$i] -match '^- \*\*Evidence\*\*:') {
                    $evidenceIndex = $i
                    break
                }
            }

            if ($evidenceIndex -ge 0) {
                for ($i = $evidenceIndex + 1; $i -lt $section.Count; $i++) {
                    $line = $section[$i]

                    if ($line -match '^\s+-\s+' -or ($evidenceLines.Count -gt 0 -and $line -match '^\s{4,}\S')) {
                        $evidenceLines += $line.Trim()
                        continue
                    }

                    if ($line.Trim() -eq '') {
                        continue
                    }

                    break
                }
            }

            $evidenceTopicPaths = @($evidenceLines | ForEach-Object { Get-TopicMatchesFromText -Text $_ } | Sort-Object -Unique)

            [pscustomobject]@{
                file = $repoRelativePath
                ruleId = $start.ruleId
                startLine = $start.lineIndex + 1
                provenance = $provenance
                evidenceLines = @($evidenceLines)
                evidenceTopicPaths = @($evidenceTopicPaths)
            }
        }
    }
}

function Get-SourceDriftResults {
    param(
        [Parameter(Mandatory = $true)]
        [object[]] $Sources
    )

    $results = @()

    foreach ($source in $Sources) {
        if ($ShowUpstreamChanges -and $source.removed) {
            $source
            continue
        }
        try {
            $content = (Invoke-WebRequest -UseBasicParsing -Uri $source.rawUrl).Content
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($content)
            $currentHash = [System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::HashData($bytes)).Replace('-', '').ToLowerInvariant()
            if ($ShowUpstreamChanges -and $currentHash -ne $source.baselineSha256) {
                $currentDocuments[$source.rawUrl] = $content
            }

            $results += [pscustomobject]@{
                id = $source.id
                title = $source.title
                domain = $source.domain
                rawUrl = $source.rawUrl
                referenceUrl = $source.referenceUrl
                baselineSha256 = $source.baselineSha256
                currentSha256 = $currentHash
                status = if ($currentHash -eq $source.baselineSha256) { "unchanged" } else { "changed" }
                reviewNotes = @($source.reviewNotes)
            }
        }
        catch {
            $results += [pscustomobject]@{
                id = $source.id
                title = $source.title
                domain = $source.domain
                rawUrl = $source.rawUrl
                referenceUrl = $source.referenceUrl
                baselineSha256 = $source.baselineSha256
                currentSha256 = $null
                status = "fetch-failed"
                reviewNotes = @($source.reviewNotes)
                error = $_.Exception.Message
            }
        }
    }

    $results
}

$stageStarted = Start-DriftStage -Name "discover-upstream-topics"
$catalogUrl = $manifest.catalog.topicContentsApiUrl
if ($ShowUpstreamChanges) {
    $checkedAt = [DateTimeOffset]::UtcNow.ToString('o')
    $ref = if ($Revision) { $Revision } else { 'main' }
    $commit = Invoke-RestMethod -Uri "https://api.github.com/repos/hashicorp/terraform-provider-azurerm/commits/$ref" -Headers (Get-GitHubHeaders)
    if ($commit.sha -notmatch '^[0-9a-f]{40}$' -or ($Revision -and $Revision -ne $commit.sha) -or
        !$commit.commit.committer.date -or $catalogUrl -notmatch '\?ref=main$' -or $manifest.catalog.topicBaseRawUrlPrefix -notmatch '/main/contributing/$') {
        throw 'Cannot pin the upstream contributor catalog and source URLs to one revision.'
    }
    $Revision = $commit.sha
    $committedAt = ([DateTimeOffset]$commit.commit.committer.date).ToUniversalTime().ToString('o')
    $catalogUrl = $catalogUrl.Replace('?ref=main', "?ref=$Revision")
}
$upstreamTopicPaths = @(Get-UpstreamTopicPaths -ContentsApiUrl $catalogUrl)
Complete-DriftStage -Name "discover-upstream-topics" -Started $stageStarted

$stageStarted = Start-DriftStage -Name "scan-local-guidance"
$trackedTopicMetadata = Get-TrackedTopicMetadata -Sources @($manifest.sources) -TopicBaseRawUrlPrefix $manifest.catalog.topicBaseRawUrlPrefix
$trackedTopicPaths = @($trackedTopicMetadata.path | Sort-Object -Unique)
$markdownFiles = @(& {
    foreach ($root in $markdownRoots) {
        if (Test-Path -LiteralPath $root) {
            Get-ChildItem -LiteralPath $root -Recurse -File -Filter *.md
        }
    }
} | Sort-Object FullName -Unique | ForEach-Object {
    [pscustomobject]@{
        file = Convert-ToRepoRelativePath -FullPath $_.FullName
        text = Get-CitationText -Content (Get-Content -LiteralPath $_.FullName -Raw)
    }
})
$localTopicFileReferences = @($markdownFiles | ForEach-Object {
    $file = $_.file
    foreach ($topicPath in Get-TopicMatchesFromText -Text $_.text) {
        [pscustomobject]@{
            file = $file
            topicPath = $topicPath
        }
    }
})
$ruleInventory = @(Get-RuleInventory -Files $markdownFiles)
$dynamicRuleTopicReferences = @($ruleInventory | Where-Object { $_.evidenceTopicPaths.Count -gt 0 })
$localTopicFileReferencesByPath = @()
if ($localTopicFileReferences.Count -gt 0) {
    $localTopicFileReferencesByPath = @($localTopicFileReferences | Group-Object topicPath | Sort-Object Name | ForEach-Object {
        [pscustomobject]@{
            topicPath = $_.Name
            files = @($_.Group.file | Sort-Object -Unique)
        }
    })
}
$allLocalTopicReferencePaths = @(($localTopicFileReferencesByPath.topicPath + $dynamicRuleTopicReferences.evidenceTopicPaths) | Sort-Object -Unique)
$ruleReferencesByTopicPath = @($dynamicRuleTopicReferences | ForEach-Object {
    foreach ($topicPath in $_.evidenceTopicPaths) {
        [pscustomobject]@{
            topicPath = $topicPath
            file = $_.file
            ruleId = $_.ruleId
            startLine = $_.startLine
        }
    }
} | Group-Object topicPath | Sort-Object Name | ForEach-Object {
    [pscustomobject]@{
        topicPath = $_.Name
        rules = @($_.Group | Sort-Object file, ruleId)
    }
})
Complete-DriftStage -Name "scan-local-guidance" -Started $stageStarted

$stageStarted = Start-DriftStage -Name "evaluate-catalog-and-rules"
$untrackedUpstreamTopicPaths = @($upstreamTopicPaths | Where-Object { $trackedTopicPaths -notcontains $_ } | Sort-Object -Unique)
$dynamicallyReferencedTrackedTopicPaths = @($trackedTopicPaths | Where-Object { $allLocalTopicReferencePaths -contains $_ } | Sort-Object -Unique)
$trackedTopicPathsWithoutExplicitLocalReferences = @($trackedTopicPaths | Where-Object { $allLocalTopicReferencePaths -notcontains $_ } | Sort-Object -Unique)
$dynamicallyMappedUntrackedTopicPaths = @($untrackedUpstreamTopicPaths | Where-Object { $allLocalTopicReferencePaths -contains $_ } | Sort-Object -Unique)
$uncoveredUpstreamTopicPaths = @($untrackedUpstreamTopicPaths | Where-Object { $allLocalTopicReferencePaths -notcontains $_ } | Sort-Object -Unique)
$staleTrackedTopicPaths = @($trackedTopicPaths | Where-Object { $upstreamTopicPaths -notcontains $_ } | Sort-Object -Unique)
$staleLocalTopicReferencePaths = @($allLocalTopicReferencePaths | Where-Object { $upstreamTopicPaths -notcontains $_ } | Sort-Object -Unique)

$ruleIssues = @($ruleInventory | ForEach-Object {
    $status = "ok"
    $recommendedAction = $null

    if ($_.provenance -eq "Published upstream standard") {
        if ($_.evidenceTopicPaths.Count -eq 0) {
            $status = "missing-upstream-topic-reference"
            $recommendedAction = 'add at least one exact upstream `https://github.com/hashicorp/terraform-provider-azurerm/tree/main/contributing/topics/*.md` reference, or another supported canonicalizable upstream topic reference, in the rule evidence block; otherwise downgrade the provenance label if the rule is not directly upstream-backed'
        }
        elseif (@($_.evidenceTopicPaths | Where-Object { $upstreamTopicPaths -notcontains $_ }).Count -gt 0) {
            $status = "stale-upstream-topic-reference"
            $recommendedAction = 'update the evidence block to point to a current upstream contributor topic before keeping this rule as `Published upstream standard`'
        }
    }

    if ($status -ne "ok") {
        [pscustomobject]@{
            file = $_.file
            ruleId = $_.ruleId
            startLine = $_.startLine
            provenance = $_.provenance
            evidenceTopicPaths = @($_.evidenceTopicPaths)
            status = $status
            recommendedAction = $recommendedAction
        }
    }
})

$ruleIssueCountsByFile = @($ruleIssues | Group-Object file | ForEach-Object {
    [pscustomobject]@{
        file = $_.Name
        issueCount = $_.Count
    }
})
$rulesByFile = @($ruleInventory | Group-Object file | Sort-Object Name | ForEach-Object {
    $fileName = $_.Name
    $issueCountEntry = $ruleIssueCountsByFile | Where-Object { $_.file -eq $fileName } | Select-Object -First 1
    $issueCount = if ($issueCountEntry) { $issueCountEntry.issueCount } else { 0 }

    [pscustomobject]@{
        file = $fileName
        ruleCount = $_.Count
        issueCount = $issueCount
        rules = @($_.Group | Sort-Object ruleId)
    }
})
$ruleIssuesByFile = @($ruleIssues | Group-Object file | Sort-Object Name | ForEach-Object {
    [pscustomobject]@{
        file = $_.Name
        issueCount = $_.Count
        rules = @($_.Group | Sort-Object ruleId)
    }
})
Complete-DriftStage -Name "evaluate-catalog-and-rules" -Started $stageStarted

$stageStarted = Start-DriftStage -Name "fetch-and-map-tracked-sources"
$sources = @($manifest.sources)
if ($ShowUpstreamChanges) {
    $currentDocuments = [hashtable]::new([StringComparer]::Ordinal)
    $baselines = [hashtable]::new([StringComparer]::Ordinal)
    $rawRoot = $manifest.catalog.topicBaseRawUrlPrefix
    $pinnedRoot = $rawRoot.Replace('/main/', "/$Revision/")
    $sources = @(
        foreach ($source in $manifest.sources) {
            if (!$source.rawUrl.StartsWith($rawRoot, [StringComparison]::Ordinal)) { continue }
            $relative = $source.rawUrl.Substring($rawRoot.Length)
            $baselines["$pinnedRoot$relative"] = $source.baseline ?? $manifest.catalog.baseline
            $removed = $relative.StartsWith('topics/') -and $upstreamTopicPaths -cnotcontains "$contributorTreeUrl/$relative"
            [pscustomobject]@{
                id = $source.id
                rawUrl = "$pinnedRoot$relative"
                baselineSha256 = $source.baselineSha256
                removed = $removed
                status = if ($removed) { 'removed' }
            }
        }
        foreach ($topic in $upstreamTopicPaths) {
            if ($trackedTopicPaths -ccontains $topic) { continue }
            $relative = $topic.Substring($contributorTreeUrl.Length + 1)
            [pscustomobject]@{ rawUrl = "$pinnedRoot$relative"; removed = $false }
        }
    )
}
$sourceResults = Get-SourceDriftResults -Sources $sources | ForEach-Object {
    $source = $_
    $topicPath = $null
    if ($source.rawUrl -match '/contributing/topics/(.+\.md)$') {
        $topicPath = Convert-ToCanonicalUpstreamTopicUrl -Reference ("contributing/topics/{0}" -f $matches[1])
    }

    $fileReferenceEntry = $null
    $ruleReferenceEntry = $null

    if ($topicPath) {
        $fileReferenceEntry = $localTopicFileReferencesByPath | Where-Object { $_.topicPath -eq $topicPath } | Select-Object -First 1
        $ruleReferenceEntry = $ruleReferencesByTopicPath | Where-Object { $_.topicPath -eq $topicPath } | Select-Object -First 1
    }
    elseif (-not [string]::IsNullOrWhiteSpace($source.referenceUrl)) {
        $referenceUrls = @($source.referenceUrl, $source.rawUrl) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Sort-Object -Unique
        $referencedFiles = @($markdownFiles | Where-Object {
            $text = $_.text
            @($referenceUrls | Where-Object { $text.Contains($_) }).Count -gt 0
        } | ForEach-Object { $_.file } | Sort-Object -Unique)
        $referencedRules = @($ruleInventory | Where-Object {
            $evidenceText = $_.evidenceLines -join "`n"
            @($referenceUrls | Where-Object { $evidenceText.Contains($_) }).Count -gt 0
        } | ForEach-Object {
            [pscustomobject]@{
                file = $_.file
                ruleId = $_.ruleId
                startLine = $_.startLine
            }
        } | Sort-Object file, ruleId)

        if ($referencedFiles.Count -gt 0) {
            $fileReferenceEntry = [pscustomobject]@{ files = $referencedFiles }
        }
        if ($referencedRules.Count -gt 0) {
            $ruleReferenceEntry = [pscustomobject]@{ rules = $referencedRules }
        }
    }

    [pscustomobject]@{
        id = $source.id
        title = $source.title
        domain = $source.domain
        rawUrl = $source.rawUrl
        referenceUrl = $source.referenceUrl
        topicPath = $topicPath
        baselineSha256 = $source.baselineSha256
        currentSha256 = $source.currentSha256
        status = $source.status
        reviewNotes = @($source.reviewNotes)
        dynamicReferencedFiles = if ($fileReferenceEntry) { @($fileReferenceEntry.files) } else { @() }
        dynamicReferencedRules = if ($ruleReferenceEntry) { @($ruleReferenceEntry.rules) } else { @() }
        error = $source.error
    }
}
Complete-DriftStage -Name "fetch-and-map-tracked-sources" -Started $stageStarted

if ($ShowUpstreamChanges) {
    $documents = @(foreach ($source in $sourceResults) {
        [pscustomobject]@{
            path = 'contributing/' + $source.rawUrl.Substring($pinnedRoot.Length)
            status = $source.status
            baseline = $baselines[$source.rawUrl] ?? $manifest.catalog.baseline
            baselineSha256 = $source.baselineSha256
            currentSha256 = $source.currentSha256
            content = $currentDocuments[$source.rawUrl]
            files = @($source.dynamicReferencedFiles | Where-Object { $_ })
            rules = @($source.dynamicReferencedRules | Where-Object { $_ })
            error = $source.error
        }
    })
    $changes = @(& (Join-Path $PSScriptRoot 'Get-UpstreamDocumentChanges.ps1') -Documents $documents -ProviderPath $ProviderPath)
    $history = @(Get-ContributorHistory -Documents $documents -CatalogBaseline $manifest.catalog.baseline)
    $incomplete = @($changes | Where-Object error)
    # Net changes already pair exact moves and include failed baseline checks, even for matching hashes.
    $unchanged = @($documents | Where-Object { $_.status -eq 'unchanged' -and $_.path -cnotin $incomplete.path })
    $windows = @(($unchanged + $changes) | Group-Object `
        { if ($_.baselineSha256) { $_.baseline.recordedAt } },
        { if ($_.baselineSha256) { $_.baseline.revision } },
        { if ($_.baselineSha256) { $_.baseline.reviewedAt } })
    $summary = @(Format-ContributorSummary $windows $history $incomplete.Count)
    if ($OutputFormat -eq 'Json') {
        [pscustomobject]@{
            revision = $Revision
            committedAt = $committedAt
            checkedAt = $checkedAt
            summaryMarkdown = $summary -join "`n"
            catalogBaseline = $manifest.catalog.baseline
            documentBaselines = @($documents | Where-Object baselineSha256 | Select-Object path, baseline, baselineSha256)
            history = $history
            checkedCount = $sources.Count
            unchangedCount = $unchanged.Count
            incompleteCount = $incomplete.Count
            changes = $changes
        } | ConvertTo-Json -Depth 8
    }
    else {
        Write-Output "Contributor documents at $Revision (compared with toolkit baselines)"
        Write-Output "Checked: $checkedAt; upstream commit: $committedAt"
        Write-Output ''
        Write-Output $summary
        Write-Output ''
        Write-Output "Catalog baseline: $($manifest.catalog.baseline.revision)"
        foreach ($group in $windows) {
            $baseline = $group.Group[0].baseline
            if ($group.Group[0].baselineSha256) {
                Write-Output "Baseline $($baseline.revision); recorded: $($baseline.recordedAt); reviewed: $($baseline.reviewedAt ?? 'unknown')"
            }
            else { Write-Output 'No recorded baseline:' }
            Write-Output "  $($group.Group.path -join ', ')"
        }
        Write-Output "Checked: $($sources.Count); unchanged: $($unchanged.Count); incomplete: $($incomplete.Count)"
        Write-Output 'Contributor history (newest first):'
        foreach ($event in $history) {
            $from = if ($event.previousPath) { "$($event.previousPath) -> " }
            $scope = if ($event.catalogOnly) { '; catalog only' }
            Write-Output "  $($event.committedAt) $($event.revision) [$($event.status)$scope] $from$($event.path)"
        }
        Write-Output 'Net document changes:'
        foreach ($change in $changes) {
            Write-Output "`n[$($change.status)] $($change.path)"
            if ($change.previousPath) { Write-Output "  From: $($change.previousPath)" }
            if ($change.error) { Write-Output "  Incomplete: $($change.error)" }
            if ($change.files) { Write-Output "  Files: $($change.files -join ', ')" }
            if ($change.rules) { Write-Output "  Rules: $($change.rules.ruleId -join ', ')" }
            foreach ($hunk in $change.hunks) {
                Write-Output "  $($hunk.sections -join ' / ')"
                Write-Output $hunk.diff
            }
        }
    }
    if ($incomplete.Count) { exit 1 }
    if ($FailOnDrift -and $changes.Count) { exit 2 }
    exit 0
}

$changed = @($sourceResults | Where-Object { $_.status -eq "changed" })
$failed = @($sourceResults | Where-Object { $_.status -eq "fetch-failed" })
$unmappedReferenceSources = @($sourceResults | Where-Object {
    -not [string]::IsNullOrWhiteSpace($_.referenceUrl) -and
    $_.dynamicReferencedFiles.Count -eq 0 -and
    $_.dynamicReferencedRules.Count -eq 0
})
$sourceReferenceIssueCount = $unmappedReferenceSources.Count
$catalogIssueCount = $uncoveredUpstreamTopicPaths.Count + $staleTrackedTopicPaths.Count + $staleLocalTopicReferencePaths.Count + $trackedTopicPathsWithoutExplicitLocalReferences.Count
$semanticReviewRequired = ($changed.Count -gt 0 -or $failed.Count -gt 0 -or $ruleIssues.Count -gt 0 -or $sourceReferenceIssueCount -gt 0 -or $catalogIssueCount -gt 0 -or $dynamicallyMappedUntrackedTopicPaths.Count -gt 0)

if ($OutputFormat -eq "Json") {
    [pscustomobject]@{
        manifest = $ManifestPath
        comparisonMode = $comparisonMode
        performsSemanticComparison = $false
        usesHeuristics = $false
        semanticReviewRequired = $semanticReviewRequired
        semanticReviewGuidance = 'This script uses pure logic only: upstream topic discovery, tracked-source hash comparison, explicit local reference discovery, and rule evidence validation. It canonicalizes contributor-topic references against the remote contributor-doc root and maps non-catalog sources through exact manifest-declared reference URLs. It does not use heuristics or AI to infer semantic mappings inside the detector. Exact-reference aggregation only proves links that are already explicitly present in repo content. If `changedCount`, `sourceReferenceIssueCount`, `catalogIssueCount`, `ruleIssueCount`, `trackedTopicPathsWithoutExplicitLocalReferences`, or `dynamicallyMappedUntrackedTopicPaths` is non-zero, follow up with an AI-assisted semantic maintainer review to decide whether uncovered or changed upstream sources should change local guidance, whether new tracked sources are needed, and whether provenance or evidence updates are required.'
        diagnostics = [pscustomobject]@{
            markdownFileCount = $markdownFiles.Count
            markdownFilePathCount = $markdownFiles.Count
            localTopicReferenceCount = $localTopicFileReferences.Count
            localTopicReferenceGroupCount = $localTopicFileReferencesByPath.Count
            ruleInventoryCount = $ruleInventory.Count
            dynamicRuleTopicReferenceCount = $dynamicRuleTopicReferences.Count
            ruleReferenceGroupCount = $ruleReferencesByTopicPath.Count
        }
        totalSources = $sourceResults.Count
        changedCount = $changed.Count
        failedCount = $failed.Count
        ruleIssueCount = $ruleIssues.Count
        sourceReferenceIssueCount = $sourceReferenceIssueCount
        catalogIssueCount = $catalogIssueCount
        catalog = [pscustomobject]@{
            contributorTreeUrl = $contributorTreeUrl
            readmeRawUrl = $manifest.catalog.readmeRawUrl
            topicContentsApiUrl = $manifest.catalog.topicContentsApiUrl
            discoveryMode = "github-contents-api"
            upstreamTopicPaths = $upstreamTopicPaths
            trackedTopicPaths = $trackedTopicPaths
            dynamicallyReferencedTrackedTopicPaths = $dynamicallyReferencedTrackedTopicPaths
            trackedTopicPathsWithoutExplicitLocalReferences = $trackedTopicPathsWithoutExplicitLocalReferences
            dynamicallyMappedUntrackedTopicPaths = $dynamicallyMappedUntrackedTopicPaths
            uncoveredUpstreamTopicPaths = $uncoveredUpstreamTopicPaths
            staleTrackedTopicPaths = $staleTrackedTopicPaths
            staleLocalTopicReferencePaths = $staleLocalTopicReferencePaths
            localTopicFileReferencesByPath = $localTopicFileReferencesByPath
            ruleReferencesByTopicPath = $ruleReferencesByTopicPath
        }
        rulesByFile = $rulesByFile
        ruleIssuesByFile = $ruleIssuesByFile
        ruleIssues = $ruleIssues
        unmappedReferenceSources = $unmappedReferenceSources
        sources = $sourceResults
    } | ConvertTo-Json -Depth 7
}
else {
    Write-Host "Upstream Contributor Drift Report"
    Write-Host "Manifest: $ManifestPath"
    Write-Host "Comparison Mode: $comparisonMode"
    Write-Host "Performs Semantic Comparison: false"
    Write-Host "Uses Heuristics: false"
    Write-Host "Sources Checked: $($sourceResults.Count)"
    Write-Host "Changed: $($changed.Count)"
    Write-Host "Fetch Failed: $($failed.Count)"
    Write-Host "Rule Issues: $($ruleIssues.Count)"
    Write-Host "Source Reference Issues: $sourceReferenceIssueCount"
    Write-Host "Catalog Issues: $catalogIssueCount"
    Write-Host "Semantic Review Required: $semanticReviewRequired"
    Write-Host ("Diagnostics: markdown files={0}, markdown paths={1}, local topic refs={2}, local topic groups={3}, rule inventory={4}, dynamic rule refs={5}, rule topic groups={6}" -f $markdownFiles.Count, $markdownFilePaths.Count, $localTopicFileReferences.Count, $localTopicFileReferencesByPath.Count, $ruleInventory.Count, $dynamicRuleTopicReferences.Count, $ruleReferencesByTopicPath.Count)
    Write-Host ("Canonical Contributor Root: {0}" -f $contributorTreeUrl)
    Write-Host "Note: This script uses pure logic only. It compares tracked source hashes, discovers current upstream topics, canonicalizes contributor-topic references, and maps non-catalog sources through exact manifest-declared reference URLs. Exact-reference aggregation proves existing explicit links only; AI semantic review is still required for uncovered, changed, merged, renamed, or structurally revised upstream sources."
    Write-Host ""

    Write-Host "Catalog Coverage Summary"
    Write-Host ("  upstream topics                         : {0}" -f $upstreamTopicPaths.Count)
    Write-Host ("  tracked upstream topics                 : {0}" -f $trackedTopicPaths.Count)
    Write-Host ("  dynamically referenced tracked topics   : {0}" -f $dynamicallyReferencedTrackedTopicPaths.Count)
    Write-Host ("  dynamically mapped untracked topics     : {0}" -f $dynamicallyMappedUntrackedTopicPaths.Count)
    Write-Host ("  uncovered upstream topics               : {0}" -f $uncoveredUpstreamTopicPaths.Count)
    Write-Host ("  stale tracked topics                    : {0}" -f $staleTrackedTopicPaths.Count)
    Write-Host ("  stale local topic references            : {0}" -f $staleLocalTopicReferencePaths.Count)

    foreach ($path in $trackedTopicPathsWithoutExplicitLocalReferences) {
        Write-Host ("  tracked-without-explicit-local-reference: {0}" -f $path)
    }

    foreach ($path in $dynamicallyMappedUntrackedTopicPaths) {
        Write-Host ("  dynamically-mapped-untracked-topic      : {0}" -f $path)
    }

    foreach ($path in $uncoveredUpstreamTopicPaths) {
        Write-Host ("  uncovered-upstream-topic                : {0}" -f $path)
    }

    foreach ($path in $staleTrackedTopicPaths) {
        Write-Host ("  stale-tracked-topic                     : {0}" -f $path)
    }

    foreach ($path in $staleLocalTopicReferencePaths) {
        Write-Host ("  stale-local-topic-reference             : {0}" -f $path)
    }

    foreach ($source in $unmappedReferenceSources) {
        Write-Host ("  unmapped-source-reference               : {0} ({1})" -f $source.id, $source.referenceUrl)
    }

    Write-Host ""

    foreach ($result in $sourceResults) {
        Write-Host ("[{0}] {1}" -f $result.status.ToUpperInvariant(), $result.title)
        Write-Host ("  domain: {0}" -f $result.domain)
        Write-Host ("  source: {0}" -f $result.rawUrl)

        if ($result.referenceUrl) {
            Write-Host ("  reference: {0}" -f $result.referenceUrl)
        }

        if ($result.topicPath) {
            Write-Host ("  topic : {0}" -f $result.topicPath)
        }

        if ($result.status -eq "changed") {
            Write-Host ("  baseline: {0}" -f $result.baselineSha256)
            Write-Host ("  current : {0}" -f $result.currentSha256)
        }

        if ($result.status -eq "fetch-failed") {
            Write-Host ("  error   : {0}" -f $result.error)
        }

        foreach ($note in @($result.reviewNotes)) {
            Write-Host ("  review  : {0}" -f $note)
        }

        foreach ($file in @($result.dynamicReferencedFiles)) {
            Write-Host ("  local-file: {0}" -f $file)
        }

        foreach ($rule in @($result.dynamicReferencedRules)) {
            Write-Host ("  local-rule: {0} ({1}:{2})" -f $rule.ruleId, $rule.file, $rule.startLine)
        }

        Write-Host ""
    }

    if ($ruleIssuesByFile.Count -gt 0) {
        Write-Host "Rule Issue Summary"
        foreach ($fileGroup in $ruleIssuesByFile) {
            Write-Host ("  {0}: {1} issue(s)" -f $fileGroup.file, $fileGroup.issueCount)
            foreach ($rule in @($fileGroup.rules)) {
                Write-Host ("    {0} ({1})" -f $rule.ruleId, $rule.status)
            }
        }
        Write-Host ""
    }

    if ($rulesByFile.Count -gt 0) {
        Write-Host "Local Rule File Summary"
        foreach ($fileGroup in $rulesByFile) {
            Write-Host ("  {0}: {1} rule(s), {2} issue(s)" -f $fileGroup.file, $fileGroup.ruleCount, $fileGroup.issueCount)
        }
        Write-Host ""
    }

    if ($semanticReviewRequired) {
        Write-Host "Recommended Next Step"
        Write-Host "  Run an AI-assisted semantic maintainer review to decide whether changed tracked sources, non-catalog sources without exact local references, newly uncovered upstream topics, tracked topics without explicit local references, dynamically mapped untracked topics, stale tracked topics, or stale local references require updates to local guidance, evidence, or tracked-source baselines."
        Write-Host ""
    }
}

if ($failed.Count -gt 0) {
    exit 1
}

if ($FailOnDrift -and ($changed.Count -gt 0 -or $catalogIssueCount -gt 0 -or $ruleIssues.Count -gt 0 -or $sourceReferenceIssueCount -gt 0 -or $dynamicallyMappedUntrackedTopicPaths.Count -gt 0)) {
    exit 2
}

exit 0
