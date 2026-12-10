<#
  Starts ResearchMate on Windows.

    .\run.ps1               Development: API on :8000 + Vite dev server on :5173 (hot reload)
    .\run.ps1 -Production   Builds the React app, then serves everything from :8000
#>
param([switch]$Production)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$python = Join-Path $root '.venv\Scripts\python.exe'
$backendScript = Join-Path $root 'backend\server.py'
$frontendDir = Join-Path $root 'frontend'

if (-not (Test-Path $python)) {
    throw "Python virtual environment not found: $python`nCreate it with:  python -m venv .venv ; .\.venv\Scripts\python.exe -m pip install -r requirements.txt"
}

& $python -c "import google.genai, dotenv, httpx, openpyxl" 2>$null
if ($LASTEXITCODE -ne 0) {
    throw "Backend dependencies are missing. Run '.venv\Scripts\python.exe -m pip install -r requirements.txt' first."
}

if (-not (Test-Path (Join-Path $frontendDir 'node_modules\vite'))) {
    throw "Frontend dependencies are missing. Run 'npm install' in the frontend folder first."
}

if ($Production) {
    Push-Location $frontendDir
    try { npm run build; if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' } } finally { Pop-Location }
}

$backend = Start-Process -FilePath $python -ArgumentList @("`"$backendScript`"") -WorkingDirectory $root -PassThru -NoNewWindow
try {
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        if ($backend.HasExited) {
            throw "Backend exited during startup with code $($backend.ExitCode)."
        }
        try {
            $null = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/health' -TimeoutSec 1
            $ready = $true
            break
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }

    if (-not $ready) {
        throw 'Backend did not become ready at http://127.0.0.1:8000.'
    }

    Write-Host 'ResearchMate backend is ready at http://127.0.0.1:8000'
    if ($Production) {
        Write-Host 'Open http://127.0.0.1:8000 in your browser. Press Ctrl+C to stop.'
        Wait-Process -Id $backend.Id
    } else {
        Write-Host 'Starting the frontend at http://localhost:5173 (press Ctrl+C to stop both).'
        Push-Location $frontendDir
        try { npm run dev } finally { Pop-Location }
    }
} finally {
    if (-not $backend.HasExited) {
        Stop-Process -Id $backend.Id
        Wait-Process -Id $backend.Id -Timeout 5 -ErrorAction SilentlyContinue
    }
}
