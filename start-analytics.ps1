<#
.SYNOPSIS
    Starts the Analytics API and the dashboard locally, each in its own window.

.DESCRIPTION
    - Uses the first free ports from -ApiPort / -WebPort upwards.
    - Settings come from the root .env. If it has no DASHBOARD_PASSWORD or
      SESSION_SECRET, a one-off local password and secret are made for this run
      and the password is printed.
    - Python gets a certificate bundle with certifi's and Windows' trusted roots,
      so HTTPS calls to Supabase and Discord also work behind antivirus or proxy
      inspection.
    Close the two windows to stop.

.EXAMPLE
    .\start-analytics.ps1
    .\start-analytics.ps1 -ApiPort 8012 -WebPort 5182 -NoBrowser
#>
[CmdletBinding()]
param(
    [int]$ApiPort = 8000,
    [int]$WebPort = 5173,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$ApiPath = Join-Path $Root 'apps\api'
$WebPath = Join-Path $Root 'apps\web'
$EnvFile = Join-Path $Root '.env'
$VenvPython = Join-Path $Root '.venv\Scripts\python.exe'
$Python = if (Test-Path $VenvPython) { $VenvPython } else { 'python' }

if (-not (Test-Path $ApiPath)) { throw "API directory not found: $ApiPath" }
if (-not (Test-Path $WebPath)) { throw "Web directory not found: $WebPath" }
if (-not (Test-Path (Join-Path $WebPath 'node_modules'))) {
    Write-Host 'Installing web dependencies (npm ci)...'
    Push-Location $WebPath
    try { npm ci } finally { Pop-Location }
}

function Test-PortFree([int]$Port) {
    # Taken on any address (e.g. 0.0.0.0) counts as taken.
    if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) { return $false }
    $listener = $null
    try {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
        $listener.Start()
        return $true
    } catch {
        return $false
    } finally {
        if ($listener) { $listener.Stop() }
    }
}

function Get-FreePort([int]$Start) {
    for ($port = $Start; $port -lt $Start + 50; $port++) {
        if (Test-PortFree $port) { return $port }
    }
    throw "No free port found from $Start to $($Start + 49)."
}

# Names of the settings in .env (values are not read here, only whether they are set).
function Test-EnvSetting([string]$Name) {
    if ([Environment]::GetEnvironmentVariable($Name)) { return $true }
    if (-not (Test-Path $EnvFile)) { return $false }
    return [bool](Select-String -Path $EnvFile -Pattern "^\s*$Name\s*=\s*\S" -Quiet)
}

function New-RandomText([int]$Bytes) {
    $buffer = New-Object byte[] $Bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buffer)
    return ([Convert]::ToBase64String($buffer) -replace '[+/=]', '')
}

$ApiPort = Get-FreePort $ApiPort
$WebPort = Get-FreePort $WebPort
$ApiUrl = "http://127.0.0.1:$ApiPort"
$WebUrl = "http://127.0.0.1:$WebPort"

# Certifi's roots plus the Windows trusted roots, for Python's HTTPS calls.
$CaDir = Join-Path $env:LOCALAPPDATA 'TranslatorDashboard'
$CaBundle = Join-Path $CaDir 'ca-bundle.pem'
New-Item -ItemType Directory -Force -Path $CaDir | Out-Null
$BuildCa = @'
import ssl, sys, certifi
pem = [open(certifi.where(), encoding="ascii").read()]
for store in ("ROOT", "CA"):
    for cert, encoding, trust in ssl.enum_certificates(store):
        if encoding == "x509_asn":
            pem.append(ssl.DER_cert_to_PEM_cert(cert))
open(sys.argv[1], "w", encoding="ascii").write("\n".join(pem))
'@
# Through a file: Windows PowerShell 5.1 drops the quotes in a -c argument.
$BuildCaFile = Join-Path $CaDir 'build_ca_bundle.py'
Set-Content -Path $BuildCaFile -Value $BuildCa -Encoding ascii
& $Python $BuildCaFile $CaBundle
if ($LASTEXITCODE -ne 0) { throw 'Could not build the certificate bundle (is certifi installed in .venv?).' }

# Environment for both windows (they inherit it).
$env:SSL_CERT_FILE = $CaBundle
$env:CORS_ORIGINS = "$WebUrl,http://localhost:$WebPort"
$env:VITE_API_BASE_URL = $ApiUrl
$Password = $null
if (-not (Test-EnvSetting 'DASHBOARD_PASSWORD')) {
    $Password = 'local-' + (New-RandomText 9)
    $env:DASHBOARD_PASSWORD = $Password
}
if (-not (Test-EnvSetting 'SESSION_SECRET')) {
    $env:SESSION_SECRET = New-RandomText 32
}

Start-Process powershell.exe -WorkingDirectory $ApiPath -ArgumentList @(
    '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command',
    "`$Host.UI.RawUI.WindowTitle = 'Analytics API :$ApiPort'; & '$Python' -m uvicorn app.main:app --reload --host 127.0.0.1 --port $ApiPort"
)
Start-Process powershell.exe -WorkingDirectory $WebPath -ArgumentList @(
    '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command',
    "`$Host.UI.RawUI.WindowTitle = 'Dashboard :$WebPort'; npx vite --host 127.0.0.1 --port $WebPort --strictPort"
)

Write-Host ''
Write-Host "Analytics API: $ApiUrl"
Write-Host "Dashboard:     $WebUrl"
if ($Password) {
    Write-Host "Password:      $Password   (made for this run; .env has no DASHBOARD_PASSWORD)" -ForegroundColor Cyan
} else {
    Write-Host 'Password:      DASHBOARD_PASSWORD from .env'
}
if ((Test-Path $EnvFile) -and (Select-String -Path $EnvFile -Pattern '^\s*SUPABASE_URL\s*=\s*\S' -Quiet)) {
    Write-Host 'Note: the API uses the Supabase project in .env. Blocking or unblocking users here changes that project.' -ForegroundColor Yellow
}
Write-Host 'Two windows were opened. Close them to stop.'

if (-not $NoBrowser) {
    # Give Vite a moment to start before opening the page.
    for ($i = 0; $i -lt 30 -and (Test-PortFree $WebPort); $i++) { Start-Sleep -Milliseconds 500 }
    Start-Process $WebUrl
}
