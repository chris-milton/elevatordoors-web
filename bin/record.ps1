# Records the Windows app's motion again as tests\recorded.js, for the port to
# be checked against. Needs the app's source beside this folder and MSYS2's g++.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$app = if ($env:ELEVATORDOORS) { $env:ELEVATORDOORS } else { Join-Path (Split-Path $root -Parent) 'elevatordoors' }
$msys = @($env:MSYS2_ROOT, 'C:\msys64', 'D:\msys64') | Where-Object { $_ -and (Test-Path "$_\ucrt64\bin\g++.exe") } | Select-Object -First 1
if (-not $msys) { throw 'MSYS2 with g++ (UCRT64) was not found. Set MSYS2_ROOT.' }
if (-not (Test-Path "$app\src\simulation.cpp")) { throw "The Windows app's source was not found at $app. Set ELEVATORDOORS." }
$env:PATH = "$msys\ucrt64\bin;$env:PATH"
$exe = Join-Path ([IO.Path]::GetTempPath()) 'elevatordoors-record.exe'
g++ -std=c++20 -O2 -static -I "$app\src" "$root\tests\record.cpp" "$app\src\mechanism.cpp" "$app\src\control.cpp" "$app\src\simulation.cpp" -o $exe
if ($LASTEXITCODE) { throw 'The recorder did not build.' }
$text = & $exe
if ($LASTEXITCODE) { throw 'The recorder failed.' }
[IO.File]::WriteAllText("$root\tests\recorded.js", ($text -join "`n") + "`n")
Remove-Item $exe
"tests\recorded.js  $([math]::Round((Get-Item "$root\tests\recorded.js").Length / 1KB)) KB"
