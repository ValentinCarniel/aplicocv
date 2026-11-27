# Levanta FastAPI (:8000) y Vite (:5173) en local
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Iniciando AplicoCV en local..." -ForegroundColor Cyan
Write-Host "  Backend API : http://127.0.0.1:8000/api/docs" -ForegroundColor Gray
Write-Host "  Frontend    : http://127.0.0.1:5173" -ForegroundColor Gray

$api = Start-Process -FilePath "$root\.venv\Scripts\uvicorn.exe" `
  -ArgumentList "backend.main:app --reload --host 127.0.0.1 --port 8000" `
  -WorkingDirectory $root -PassThru

try {
  Push-Location "$root\frontend"
  npm run dev
} finally {
  Pop-Location
  if ($api -and -not $api.HasExited) { Stop-Process -Id $api.Id -Force }
}
