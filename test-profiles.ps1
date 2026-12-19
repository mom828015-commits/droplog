# PowerShell 7, Windows x64, interactive desktop. No Steam or EA sign-in required.
param([ValidateSet('accounts','guards','memory','combat','roundtrip','blindrp','rankgrid','rankplus','stroke','split','split-live')][string]$Suite='accounts')
$ErrorActionPreference='Stop'
$run=Join-Path $PSScriptRoot ('check/profiles-'+$Suite+'-'+[Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory("$run/src")
[void][IO.Directory]::CreateDirectory("$run/check/testprofile")
Get-ChildItem "$PSScriptRoot/src" -File | Where-Object {
 $_.Extension -in '.cs','.js','.css','.manifest' -or $_.Name -in 'index.html','build.ps1'
} | ForEach-Object {Copy-Item -LiteralPath $_.FullName -Destination "$run/src"}
Copy-Item -LiteralPath "$PSScriptRoot/PreparePublic.ps1" -Destination $run
if(Test-Path -LiteralPath "$PSScriptRoot/wv"){Copy-Item -LiteralPath "$PSScriptRoot/wv" -Destination $run -Recurse}
Copy-Item -LiteralPath "$PSScriptRoot/tests/$Suite.js" -Destination "$run/src/tests.js" -Force
[IO.File]::WriteAllText("$run/check/testprofile/hud-v1.ini","1,2,45,0")
& "$run/src/build.ps1" -Check
if($LASTEXITCODE){throw 'Profile test build failed.'}
Write-Output "Isolated profile test in $run/check"
$all=@()
$starts=if($Suite -eq 'memory'){2}else{1}
foreach($stage in 1..$starts){
[IO.File]::WriteAllText("$run/check/trace.txt",'')
$p=Start-Process -FilePath "$run/check/testapp.exe" -WindowStyle Hidden -WorkingDirectory "$run/check" -PassThru
if(!$p.WaitForExit(180000)){throw 'Profile test timed out.'}
if(Test-Path "$run/check/error.txt"){throw (Get-Content -LiteralPath "$run/check/error.txt" -Raw)}
$trace=Get-Content -LiteralPath "$run/check/trace.txt"
$trace|Select-Object -Last 8
if($trace[-1] -cne 'PASS' -or $p.ExitCode -ne 0){throw 'Review the failed check in trace.txt.'}
if($Suite -eq 'memory' -and $trace -notcontains "START $stage"){throw 'Could not confirm the restart stage.'}
$all+=$trace
}
[IO.File]::WriteAllLines("$run/check/trace.txt",[string[]]$all)
"$(@($all|Where-Object {$_ -like 'ok *'}).Count) $Suite checks passed."
