@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if exist "Portable" (
  echo Portable folder already exists. Open it or move it before retrying.
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $zip=Join-Path $env:TEMP ([guid]::NewGuid().ToString()+'.zip'); try { $stream=[IO.File]::Create($zip); try { 1..10 | ForEach-Object { $part=[IO.File]::OpenRead((Resolve-Path ('Windows.zip.{0:D3}' -f $_)).Path); try { $part.CopyTo($stream) } finally { $part.Dispose() } } } finally { $stream.Dispose() }; if ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($zip))).Replace('-','') -ne 'BC29A8FF72E1DC1B9843ED4D383788D327FD90715D299EE6A8AAC541809929B1') { throw 'Checksum failed. Download again.' }; [void][Reflection.Assembly]::LoadWithPartialName('System.IO.Compression.FileSystem'); [IO.Compression.ZipFile]::ExtractToDirectory($zip,(Join-Path $PWD 'Portable')) } finally { if(Test-Path -LiteralPath $zip){Remove-Item -LiteralPath $zip} }"
if errorlevel 1 (
  pause
  exit /b 1
)
echo Verified and extracted. Open the folder and double-click start.cmd.
for /d %%D in ("Portable\*") do start "" explorer.exe "%%~fD"
