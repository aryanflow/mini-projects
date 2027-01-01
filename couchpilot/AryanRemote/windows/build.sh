#!/usr/bin/env bash
# Builds windows/dist/TvRemote.exe. Run from Git Bash: ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
bash ../ui/build.sh
rm -rf dist && mkdir -p dist/ui
cp ../ui/dist/* dist/ui/
cp web.js dist/ui/
sed -i 's|<script src="app.js">|<script src="web.js"></script><script src="app.js">|' dist/ui/index.html
cp lib/*.dll lib/LICENSE.txt dist/
# Window icon, drawn here so no image files are needed
powershell.exe -NoProfile -Command '
Add-Type -AssemblyName System.Drawing
$b = New-Object Drawing.Bitmap 64,64; $g = [Drawing.Graphics]::FromImage($b); $g.SmoothingMode = "AntiAlias"
$g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(110,91,255))),2,2,60,60)
$g.FillEllipse([Drawing.Brushes]::White,20,20,24,24)
$s = [IO.File]::Create("$PWD\dist\app.ico"); [Drawing.Icon]::FromHandle($b.GetHicon()).Save($s); $s.Close()'
MSYS_NO_PATHCONV=1 /c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe /nologo /target:winexe /platform:x64 /out:dist\\TvRemote.exe /win32icon:dist\\app.ico \
  /r:dist\\Microsoft.Web.WebView2.Core.dll /r:dist\\Microsoft.Web.WebView2.WinForms.dll /r:System.Web.Extensions.dll Program.cs
rm dist/app.ico
echo "Built $(pwd)/dist/TvRemote.exe"
