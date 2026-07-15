$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http

$baseUri = $null
$token = if ($env:ADMIN_TOKEN) { $env:ADMIN_TOKEN } else { 'acceptance-token' }
$testPrefix = [string]::Concat([char]0x9A8C, [char]0x6536, [char]0x6D4B, [char]0x8BD5, '-Phase5-', [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(), '-')

$client = [System.Net.Http.HttpClient]::new()
$client.Timeout = [TimeSpan]::FromSeconds(20)
$serverProcess = $null
$tempDirectory = $null
$dbPath = $null
$port = $null
$customerId = $null
$opportunityId = $null
$todoIds = @()
$weeklyRestore = $null

function Get-AvailableLocalPort {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  try {
    $listener.Start()
    return ([System.Net.IPEndPoint] $listener.LocalEndpoint).Port
  }
  finally {
    $listener.Stop()
  }
}

function Remove-VerifiedTempDirectory {
  param([string] $TempDirectory)

  if ([string]::IsNullOrWhiteSpace($TempDirectory)) { return }
  $resolvedTempDirectory = [System.IO.Path]::GetFullPath($TempDirectory)
  $tempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
  $separator = [System.IO.Path]::DirectorySeparatorChar
  $expectedPrefix = $tempRoot.TrimEnd($separator) + $separator + 'crm-acceptance-phase5-'
  $leaf = Split-Path -Leaf $resolvedTempDirectory

  if (!$resolvedTempDirectory.StartsWith($expectedPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or
      $leaf -notmatch '^crm-acceptance-phase5-[0-9a-f]{32}$') {
    throw "Refusing to remove unverified acceptance directory: $resolvedTempDirectory"
  }
  if (Test-Path -LiteralPath $resolvedTempDirectory) {
    Remove-Item -LiteralPath $resolvedTempDirectory -Recurse -Force
  }
}

function Send-CrmJson {
  param(
    [Parameter(Mandatory)] [string] $Method,
    [Parameter(Mandatory)] [string] $Path,
    [object] $Body,
    [switch] $AllowFailure
  )

  $request = [System.Net.Http.HttpRequestMessage]::new(
    [System.Net.Http.HttpMethod]::new($Method),
    "$baseUri$Path"
  )
  $request.Headers.Add('X-Admin-Token', $token)
  if ($null -ne $Body) {
    $json = $Body | ConvertTo-Json -Depth 12 -Compress
    $request.Content = [System.Net.Http.StringContent]::new(
      $json,
      [System.Text.Encoding]::UTF8,
      'application/json'
    )
  }

  $response = $client.SendAsync($request).GetAwaiter().GetResult()
  $text = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  $result = [pscustomobject]@{
    Status = [int] $response.StatusCode
    Success = [bool] $response.IsSuccessStatusCode
    Data = if ($text) { $text | ConvertFrom-Json } else { $null }
  }
  $request.Dispose()

  if (!$result.Success -and !$AllowFailure) {
    throw "HTTP $($result.Status): $text"
  }
  return $result
}

function Wait-CrmServer {
  param(
    [Parameter(Mandatory)] [System.Diagnostics.Process] $serverProcess,
    [Parameter(Mandatory)] [int] $Port
  )

  $deadline = [DateTime]::UtcNow.AddSeconds(30)
  while ([DateTime]::UtcNow -lt $deadline) {
    if ($serverProcess.HasExited) {
      $stdout = $serverProcess.StandardOutput.ReadToEnd()
      $stderr = $serverProcess.StandardError.ReadToEnd()
      throw "Acceptance server exited before health check. stdout: $stdout stderr: $stderr"
    }

    $ownedListener = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
      Where-Object { $_.OwningProcess -eq $serverProcess.Id })
    if ($ownedListener.Count -gt 0) {
      try {
        $health = Send-CrmJson -Method GET -Path '/api/health' -AllowFailure
        $stillOwned = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
          Where-Object { $_.OwningProcess -eq $serverProcess.Id })
        if (!$serverProcess.HasExited -and $stillOwned.Count -gt 0 -and
            $health.Success -and $health.Data.status -eq 'ok') {
          return $health
        }
      }
      catch {}
    }
    Start-Sleep -Milliseconds 100
  }
  throw "Acceptance server process $($serverProcess.Id) did not become healthy on localhost port $Port."
}

try {
  $tempName = "crm-acceptance-phase5-$([guid]::NewGuid().ToString('N'))"
  $tempDirectory = [System.IO.Path]::GetFullPath((Join-Path ([System.IO.Path]::GetTempPath()) $tempName))
  [System.IO.Directory]::CreateDirectory($tempDirectory) | Out-Null
  $dbPath = Join-Path $tempDirectory 'crm.db'
  $port = Get-AvailableLocalPort
  $baseUri = "http://127.0.0.1:$port"
  if ($baseUri -notmatch '^http://127\.0\.0\.1:\d+$') {
    throw 'This smoke script only permits the local backend.'
  }

  $psi = [System.Diagnostics.ProcessStartInfo]::new()
  $psi.FileName = 'C:\Program Files\nodejs\node.exe'
  $psi.Arguments = 'index.js'
  $psi.WorkingDirectory = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.EnvironmentVariables['REQUIRE_ADMIN_TOKEN'] = 'true'
  $psi.EnvironmentVariables['ADMIN_TOKEN'] = $token
  $psi.EnvironmentVariables['CORS_ORIGIN'] = 'http://localhost:5173'
  $psi.EnvironmentVariables['PORT'] = [string] $port
  $psi.EnvironmentVariables['DB_PATH'] = $dbPath
  $serverProcess = [System.Diagnostics.Process]::Start($psi)

  $health = Wait-CrmServer -serverProcess $serverProcess -Port $port
  if ($health.Data.schemaVersion -ne 27) {
    throw "Expected schema version 27, got $($health.Data.schemaVersion)."
  }

  $customer = Send-CrmJson -Method POST -Path '/api/customers' -Body @{
    name = "${testPrefix}Customer"
    color = 'gray'
  }
  $customerId = $customer.Data.data.id

  $opportunity = Send-CrmJson -Method POST -Path '/api/opportunities' -Body @{
    customerId = $customerId
    name = "${testPrefix}Opportunity"
    nextAction = "${testPrefix}Followup"
  }
  $opportunityId = $opportunity.Data.data.id

  $categories = @('customer_followup', 'internal', 'personal_review')
  $createdTodos = @()
  foreach ($category in $categories) {
    $body = @{
      text = "${testPrefix}$category"
      category = $category
    }
    if ($category -eq 'customer_followup') {
      $body.customerId = $customerId
      $body.opportunityId = $opportunityId
    }
    $todo = Send-CrmJson -Method POST -Path '/api/todos' -Body $body
    $todoIds += [int] $todo.Data.data.id
    $createdTodos += $todo.Data.data

    $filtered = Send-CrmJson -Method GET -Path "/api/todos?category=$category"
    $match = @($filtered.Data.data | Where-Object { $_.id -eq $todo.Data.data.id })
    if ($match.Count -ne 1) { throw "Category filter failed for $category." }
  }

  $followup = @($createdTodos | Where-Object { $_.category -eq 'customer_followup' })[0]
  if ($followup.opportunityId -ne $opportunityId) { throw 'Opportunity association was not retained.' }
  Send-CrmJson -Method PUT -Path "/api/todos/$($followup.id)" -Body @{ completed = $true } | Out-Null

  $invalidFilter = Send-CrmJson -Method GET -Path '/api/todos?category=unsupported' -AllowFailure
  $invalidCreate = Send-CrmJson -Method POST -Path '/api/todos' -Body @{
    text = "${testPrefix}Invalid"
    category = 'unsupported'
  } -AllowFailure
  if ($invalidFilter.Status -ne 400 -or $invalidCreate.Status -ne 400) {
    throw 'Invalid todo categories must return 400.'
  }

  $weekly = Send-CrmJson -Method GET -Path '/api/weekly'
  $week = @($weekly.Data.data | Where-Object { @($_.dailyNotes).Count -gt 0 })[0]
  if (!$week) { throw 'No weekly report with an existing daily note is available for reversible smoke.' }
  $dayNote = @($week.dailyNotes)[0]
  $weeklyRestore = [pscustomobject]@{
    WeekId = $week.weekId
    DayKey = $dayNote.dayKey
    Content = [string] $dayNote.content
  }
  $testDailyContent = "${testPrefix}Weekly daily note"
  Send-CrmJson -Method PUT -Path "/api/weekly/$($week.weekId)/daily-notes" -Body @{
    dayKey = $dayNote.dayKey
    content = $testDailyContent
  } | Out-Null
  $weeklyAfter = Send-CrmJson -Method GET -Path '/api/weekly'
  $weekAfter = @($weeklyAfter.Data.data | Where-Object { $_.weekId -eq $week.weekId })[0]
  $noteAfter = @($weekAfter.dailyNotes | Where-Object { $_.dayKey -eq $dayNote.dayKey })[0]
  if ($noteAfter.content -ne $testDailyContent) { throw 'Weekly daily note write/read smoke failed.' }

  [pscustomobject]@{
    health = $health.Data.status
    version = $health.Data.version
    schemaVersion = $health.Data.schemaVersion
    categoryCount = $categories.Count
    opportunityTodoId = $followup.opportunityId
    invalidFilterStatus = $invalidFilter.Status
    invalidCreateStatus = $invalidCreate.Status
    weeklyWeekId = $week.weekId
    weeklyDayKey = $dayNote.dayKey
  } | ConvertTo-Json -Compress
}
finally {
  if ($weeklyRestore) {
    try {
      Send-CrmJson -Method PUT -Path "/api/weekly/$($weeklyRestore.WeekId)/daily-notes" -Body @{
        dayKey = $weeklyRestore.DayKey
        content = $weeklyRestore.Content
      } | Out-Null
    } catch {}
  }
  foreach ($todoId in $todoIds) {
    try { Send-CrmJson -Method DELETE -Path "/api/todos/$todoId" | Out-Null } catch {}
  }
  if ($opportunityId) { try { Send-CrmJson -Method DELETE -Path "/api/opportunities/$opportunityId" | Out-Null } catch {} }
  if ($customerId) { try { Send-CrmJson -Method DELETE -Path "/api/customers/$customerId" | Out-Null } catch {} }

  try {
    $encodedPrefix = [System.Uri]::EscapeDataString($testPrefix)
    $memories = Send-CrmJson -Method GET -Path "/api/memories?keyword=$encodedPrefix&limit=50"
    foreach ($memory in @($memories.Data.data)) {
      try {
        Send-CrmJson -Method PUT -Path "/api/memories/$($memory.id)/archive" -Body @{
          reason = 'Phase 5 acceptance cleanup'
        } | Out-Null
      } catch {}
    }
  } catch {}

  if ($serverProcess -and !$serverProcess.HasExited) {
    $serverProcess.Kill()
    $serverProcess.WaitForExit(5000) | Out-Null
  }
  if ($serverProcess) { $serverProcess.Dispose() }
  $client.Dispose()
  Remove-VerifiedTempDirectory -TempDirectory $tempDirectory
}
