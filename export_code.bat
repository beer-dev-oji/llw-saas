@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist "code_txt" mkdir code_txt

for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "Get-Date -Format 'yyMMdd_HHmm'"`) do set TIMESTAMP=%%i

set OUTFILE=code_txt\%TIMESTAMP%_LLW_all_code.txt

echo 📦 LifeLog Watch プロジェクトのソースコードを収集中... (%OUTFILE%)

powershell -NoProfile -Command ^
  "$root = (Get-Location).Path; " ^
  "$dirExclude = '[\\/](\.git|\.expo|node_modules|code_txt|web-build|dist|\.idea|\.vscode)([\\/]|$)|tools[\\/]poc[\\/](images|\.cache)([\\/]|$)'; " ^
  "$fileExclude = '\.(lock|bk)$|package-lock\.json$|^\.env(\..+)?$|^(export_.*\.bat|README\.md|tsconfig\.json|AGENTS\.md)$'; " ^
  "$files = Get-ChildItem -Recurse -File | Where-Object { " ^
  "  ($_.Extension -match '^\.(ts|tsx|js|jsx|json|md|bat)$') -and " ^
  "  ($_.FullName -notmatch $dirExclude) -and " ^
  "  ($_.Name -notmatch $fileExclude) " ^
  "} | Sort-Object FullName; " ^
  "$utf8BOM = [System.Text.UTF8Encoding]::new($true); " ^
  "$writer = [System.IO.StreamWriter]::new('%OUTFILE%', $false, $utf8BOM); " ^
  "$writer.WriteLine('=================================================='); " ^
  "$writer.WriteLine('LIFE LOG WATCH - PROJECT STRUCTURE (FILTERED)'); " ^
  "$writer.WriteLine('=================================================='); " ^
  "foreach($f in $files) { " ^
  "  $writer.WriteLine('  ' + $f.FullName.Substring($root.Length + 1)); " ^
  "}; " ^
  "$writer.WriteLine(''); " ^
  "$writer.WriteLine('=================================================='); " ^
  "$writer.WriteLine('SOURCE CODES'); " ^
  "$writer.WriteLine('=================================================='); " ^
  "$writer.WriteLine(''); " ^
  "foreach($f in $files) { " ^
  "  $rel = $f.FullName.Substring($root.Length + 1); " ^
  "  $writer.WriteLine('=== FILE: ' + $rel + ' ==='); " ^
  "  $writer.WriteLine([System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)); " ^
  "  $writer.WriteLine(''); " ^
  "}; " ^
  "$writer.Close();"

echo ✨ 完了しました！ 出力先: %OUTFILE%
pause