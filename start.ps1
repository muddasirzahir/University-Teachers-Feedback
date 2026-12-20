# University Teachers Feedback - one-command dev startup
# Usage:  powershell -ExecutionPolicy Bypass -File .\start.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

# 1. Prerequisites: Node.js + pnpm must be installed
foreach ($cmd in 'node', 'pnpm') {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Error "$cmd is not installed.`nInstall Node.js from https://nodejs.org then run: npm install -g pnpm"
    }
}
Write-Host "Node $(node -v) | pnpm $(pnpm -v)" -ForegroundColor Cyan

# 2. Create backend\.env on first run (fresh random JWT secrets each machine)
$envFile = Join-Path $root 'backend\.env'
if (-not (Test-Path $envFile)) {
    function New-HexSecret([int]$bytes) {
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $buf = New-Object byte[] $bytes
        $rng.GetBytes($buf)
        ($buf | ForEach-Object { $_.ToString('x2') }) -join ''
    }
    $content = @"
PORT=5000
USE_MEMORY_MONGO=true
MONGO_URI=mongodb://127.0.0.1:27017/feedback_system
JWT_SECRET=$(New-HexSecret 48)
JWT_REFRESH_SECRET=$(New-HexSecret 48)
GEMINI_API_KEY=
"@
    Set-Content -Path $envFile -Value $content -NoNewline
    Write-Host 'Created backend\.env with generated secrets' -ForegroundColor Green
} else {
    Write-Host 'backend\.env already exists, keeping it' -ForegroundColor DarkGray
}

# 3. Install dependencies (skipped quickly if already installed)
Write-Host 'Installing backend dependencies...' -ForegroundColor Cyan
Push-Location (Join-Path $root 'backend'); pnpm install; Pop-Location
Write-Host 'Installing frontend dependencies...' -ForegroundColor Cyan
Push-Location (Join-Path $root 'frontend'); pnpm install; Pop-Location

# 4. Launch backend + frontend in separate windows
$backendCmd  = "Set-Location '$root\backend'; pnpm dev"
$frontendCmd = "Set-Location '$root\frontend'; pnpm dev"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$Host.UI.RawUI.WindowTitle='TeachersFeedback - Backend'; $backendCmd"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$Host.UI.RawUI.WindowTitle='TeachersFeedback - Frontend'; $frontendCmd"

Write-Host ''
Write-Host 'Done! Servers starting in two new windows:' -ForegroundColor Green
Write-Host '  Backend:  http://localhost:5000'
Write-Host '  Frontend: http://localhost:5173'
Write-Host ''
Write-Host 'Demo logins (auto-seeded, resets on backend restart):' -ForegroundColor Yellow
Write-Host '  admin / admin123'
Write-Host '  teacher1 / teacher123'
Write-Host '  student1 / student123'
Write-Host ''
Write-Host 'Tip: add GEMINI_API_KEY=... to backend\.env to enable AI report features.'
