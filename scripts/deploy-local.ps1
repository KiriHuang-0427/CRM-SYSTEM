param(
  [string]$EnvFile = '',
  [string]$ExpectedVersion = 'V26.07.04',
  [switch]$ValidateOnly,
  [switch]$SkipPreflight,
  [switch]$SkipSmoke
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$DefaultEnvFiles = @(
  (Join-Path $ProjectRoot '.env.deploy.local'),
  'C:\Users\tt\.crm-deploy.env'
)

$RequiredVars = @(
  'CRM_ALLOW_PRODUCTION_DEPLOY',
  'CRM_SERVER_HOST',
  'CRM_SERVER_USER',
  'CRM_SERVER_PASS',
  'CRM_SSH_KNOWN_HOSTS',
  'CRM_PUBLIC_HOST',
  'CRM_CERTBOT_EMAIL',
  'CRM_ADMIN_TOKEN',
  'CRM_BASIC_AUTH_USER',
  'CRM_BASIC_AUTH_HASH',
  'CRM_CORS_ORIGIN'
)

function Write-Info {
  param([string]$Message)
  Write-Host "[deploy-local] $Message"
}

function Resolve-DeployEnvFile {
  if ($EnvFile) {
    if (-not (Test-Path -LiteralPath $EnvFile)) {
      throw "Env file not found: $EnvFile"
    }
    return (Resolve-Path -LiteralPath $EnvFile).Path
  }

  foreach ($Candidate in $DefaultEnvFiles) {
    if (Test-Path -LiteralPath $Candidate) {
      return (Resolve-Path -LiteralPath $Candidate).Path
    }
  }

  throw "No deploy env file found. Create $($DefaultEnvFiles -join ' or ') with the required CRM_* variables."
}

function Import-DeployEnvFile {
  param([string]$Path)

  Write-Info "Loading deploy env file: $Path"
  $Loaded = New-Object System.Collections.Generic.List[string]

  foreach ($Line in Get-Content -LiteralPath $Path) {
    $Trimmed = $Line.Trim()
    if (-not $Trimmed -or $Trimmed.StartsWith('#')) {
      continue
    }

    $Match = [regex]::Match($Trimmed, '^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$')
    if (-not $Match.Success) {
      continue
    }

    $Name = $Match.Groups[1].Value
    $Value = $Match.Groups[2].Value.Trim()
    if (($Value.StartsWith('"') -and $Value.EndsWith('"')) -or ($Value.StartsWith("'") -and $Value.EndsWith("'"))) {
      $Value = $Value.Substring(1, $Value.Length - 2)
    }

    [Environment]::SetEnvironmentVariable($Name, $Value, 'Process')
    Set-Item -Path "Env:$Name" -Value $Value
    $Loaded.Add($Name) | Out-Null
  }

  $LoadedNames = $Loaded | Sort-Object -Unique
  Write-Info "Loaded variable names: $($LoadedNames -join ', ')"
}

function Assert-DeployEnv {
  $Missing = @()
  foreach ($Name in $RequiredVars) {
    $Value = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if ([string]::IsNullOrWhiteSpace($Value)) {
      $Missing += $Name
    }
  }

  if ($Missing.Count -gt 0) {
    throw "Missing required deploy variables: $($Missing -join ', ')"
  }

  if ($env:CRM_ALLOW_PRODUCTION_DEPLOY.ToLowerInvariant() -ne 'true') {
    throw 'CRM_ALLOW_PRODUCTION_DEPLOY must be true for production deployment.'
  }

  if (-not (Test-Path -LiteralPath $env:CRM_SSH_KNOWN_HOSTS)) {
    throw 'CRM_SSH_KNOWN_HOSTS must point to an existing known_hosts file.'
  }

  Write-Info 'Required deploy variables are present. Values are intentionally hidden.'
}

function Run-Step {
  param(
    [string]$Label,
    [string[]]$Command
  )

  Write-Info $Label
  & $Command[0] @($Command | Select-Object -Skip 1)
  if ($LASTEXITCODE -ne 0) {
    throw "Command failed: $Label"
  }
}

function Run-Preflight {
  if ($SkipPreflight) {
    Write-Info 'Skipping preflight by request.'
    return
  }

  Push-Location $ProjectRoot
  try {
    Run-Step 'npm.cmd run test' @('npm.cmd', 'run', 'test')
    Run-Step 'npm.cmd run build' @('npm.cmd', 'run', 'build')
    Run-Step 'npm.cmd run lint' @('npm.cmd', 'run', 'lint')
    Run-Step 'py -3 -m py_compile deploy_server.py import_to_server.py' @('py', '-3', '-m', 'py_compile', 'deploy_server.py', 'import_to_server.py')
  } finally {
    Pop-Location
  }
}

function Invoke-Deploy {
  Push-Location $ProjectRoot
  try {
    Run-Step 'py -3 deploy_server.py' @('py', '-3', 'deploy_server.py')
  } finally {
    Pop-Location
  }
}

function Get-HttpStatus {
  param([string]$Uri)

  try {
    $Response = Invoke-WebRequest -Uri $Uri -Method Get -TimeoutSec 30
    return [int]$Response.StatusCode
  } catch {
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      return [int]$_.Exception.Response.StatusCode
    }
    throw
  }
}

function Invoke-PostDeploySmoke {
  if ($SkipSmoke) {
    Write-Info 'Skipping post-deploy smoke by request.'
    return
  }

  $BaseUrl = "https://$($env:CRM_PUBLIC_HOST)"
  Write-Info "Checking unauthenticated Basic Auth boundary for $BaseUrl"
  $Status = Get-HttpStatus -Uri "$BaseUrl/"
  if ($Status -ne 401) {
    throw "Expected unauthenticated / to return 401, got $Status."
  }
  Write-Info 'Unauthenticated / returned 401.'

  if ([string]::IsNullOrWhiteSpace($env:CRM_BASIC_AUTH_PASS)) {
    Write-Info 'CRM_BASIC_AUTH_PASS is not set; skipping authenticated /api/health version smoke.'
    Write-Info "Expected deployed version remains $ExpectedVersion; deploy_server.py already checks remote loopback /api/health."
    return
  }

  $Pair = "$($env:CRM_BASIC_AUTH_USER):$($env:CRM_BASIC_AUTH_PASS)"
  $Token = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($Pair))
  $Headers = @{ Authorization = "Basic $Token" }
  $Health = Invoke-RestMethod -Uri "$BaseUrl/api/health" -Headers $Headers -TimeoutSec 30
  if ($Health.status -ne 'ok') {
    throw "Expected /api/health status ok, got $($Health.status)."
  }
  if ($Health.version -ne $ExpectedVersion) {
    throw "Expected /api/health version $ExpectedVersion, got $($Health.version)."
  }
  Write-Info "/api/health returned status ok and version $ExpectedVersion."
}

$ResolvedEnvFile = Resolve-DeployEnvFile
Import-DeployEnvFile -Path $ResolvedEnvFile
Assert-DeployEnv
if ($ValidateOnly) {
  Write-Info 'ValidateOnly requested; deployment was not executed.'
  exit 0
}
Run-Preflight
Invoke-Deploy
Invoke-PostDeploySmoke
Write-Info 'Deployment flow completed.'
