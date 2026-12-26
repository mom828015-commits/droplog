# PowerShell 7, Windows x64, interactive desktop. No Steam or EA sign-in required.
param([ValidateSet('requeue','sprint','inline','continuity','clarity','rankdraft','replayrank','accounts','guards','memory','combat','roundtrip','blindrp','rankgrid','rankplus','stroke','split','split-live','experience','touch','quiet','trial','netcards','signfield','studio','showcase','gestures','pinmarks')][string]$Suite='accounts',
 [string]$FfmpegPath='',[string]$SamplePath='')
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
if($Suite -eq 'quiet'){[IO.File]::WriteAllText("$run/check/testprofile/motion-v1.txt",'z9')}
if($Suite -in 'studio','pinmarks','showcase','replayrank'){
 if(!$FfmpegPath){throw 'Use -FfmpegPath with a trusted FFmpeg build supporting libx264.'}
 $encoder=(Get-Item -LiteralPath $FfmpegPath)
 if($encoder.Name -ine 'ffmpeg.exe' -or $encoder.PSIsContainer){throw 'Use an explicit ffmpeg.exe path.'}
 Copy-Item -LiteralPath $encoder.FullName -Destination "$run/check/ffmpeg.exe"
 if($Suite -eq 'replayrank'){& "$PSScriptRoot/tests/test-badges.ps1" -Data "$run/check" -FfmpegPath "$run/check/ffmpeg.exe"}
 elseif($Suite -ne 'showcase'){& "$PSScriptRoot/tests/studio-fixture.ps1" -Data "$run/check" -FfmpegPath "$run/check/ffmpeg.exe"}
}
if($Suite -in 'showcase','gestures','pinmarks'){
 if(!$SamplePath){$SamplePath=Join-Path $PSScriptRoot 'flight'}
 [void][IO.Directory]::CreateDirectory("$run/check/flight")
 foreach($file in 'flight.jpg','flight.mp4'){
  if(!(Test-Path -LiteralPath "$SamplePath/$file" -PathType Leaf)){throw 'Generate the sample using tools/flight.py, then use -SamplePath.'}
  Copy-Item -LiteralPath "$SamplePath/$file" -Destination "$run/check/flight"
 }
}
if($Suite -eq 'gestures'){
 $fixture=[IO.File]::ReadAllText("$run/src/App.cs").Replace('case "shot":',[IO.File]::ReadAllText("$PSScriptRoot/tests/pointer-section.txt")+'case "shot":')
 [IO.File]::WriteAllText("$run/src/App.cs",$fixture)
}
& "$run/src/build.ps1" -Check
if($LASTEXITCODE){throw 'Profile test build failed.'}
Write-Output "Isolated profile test in $run/check"
$all=@()
$starts=if($Suite -eq 'memory'){2}elseif($Suite -eq 'quiet'){4}else{1}
foreach($stage in 1..$starts){
[IO.File]::WriteAllText("$run/check/trace.txt",'')
$p=Start-Process -FilePath "$run/check/testapp.exe" -WindowStyle Hidden -WorkingDirectory "$run/check" -PassThru
if(!$p.WaitForExit(180000)){throw 'Profile test timed out.'}
if(Test-Path "$run/check/error.txt"){throw (Get-Content -LiteralPath "$run/check/error.txt" -Raw)}
$trace=Get-Content -LiteralPath "$run/check/trace.txt"
$trace|Select-Object -Last 8
if($trace[-1] -cne 'PASS' -or $p.ExitCode -ne 0){throw 'Review the failed check in trace.txt.'}
if($Suite -eq 'quiet' -and !($trace -match "^START $stage ")){throw 'Unexpected preference restart.'}
if($Suite -eq 'memory' -and $trace -notcontains "START $stage"){throw 'Could not confirm the restart stage.'}
$all+=$trace
}
[IO.File]::WriteAllLines("$run/check/trace.txt",[string[]]$all)
"$(@($all|Where-Object {$_ -like 'ok *'}).Count) $Suite checks passed."
