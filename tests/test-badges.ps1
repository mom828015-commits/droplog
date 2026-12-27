# Deterministic offline synthetic tests. Only writes in a new isolated directory.
param([string]$Data='',[string]$FfmpegPath='',[switch]$Extended)
$ErrorActionPreference='Stop'
$src=if(Test-Path "$PSScriptRoot\src\RankHud.cs"){"$PSScriptRoot\src"}else{"$PSScriptRoot\..\src"}
$run=Join-Path $PSScriptRoot ('check\panel-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($run)
Copy-Item -LiteralPath "$src\RankHud.cs","$PSScriptRoot\PanelGrid.cs" -Destination $run
if($FfmpegPath){$FfmpegPath=(Resolve-Path -LiteralPath $FfmpegPath).Path}
if($Data){
 $Data=(Resolve-Path -LiteralPath $Data).Path
 if(!(Test-Path "$Data\testprofile") -or (Test-Path -LiteralPath "$Data\testprofile\Highlights") -or
    ((Split-Path -Leaf $Data) -notmatch '^replayrank-\d+(?:-\d+)?$' -and $Data -notmatch '\\profiles-replayrank-[0-9a-f]{32}\\check$')){throw 'Expected an isolated empty test profile.'}
 if(!$FfmpegPath -or [IO.Path]::GetFileName($FfmpegPath) -ine 'ffmpeg.exe'){throw 'Specify a trusted FFmpeg binary.'}
}
Push-Location -LiteralPath $run
try{
 & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /utf8output /define:PANEL_TEST /optimize+ /r:System.Drawing.dll /out:panel.exe RankHud.cs PanelGrid.cs
 if($LASTEXITCODE){throw 'Badge test harness compilation failed.'}
 & .\panel.exe
 if($LASTEXITCODE){throw 'Unexpected result in the synthetic panel test.'}
 if(!$Data){
  Copy-Item -LiteralPath "$PSScriptRoot\Stress.cs" -Destination $run
  & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /utf8output /define:PANEL_TEST /optimize+ /r:System.Drawing.dll /main:Stress /out:stress.exe RankHud.cs PanelGrid.cs Stress.cs
  if($LASTEXITCODE){throw 'Extended badge test compilation failed.'}
  $seeds=if($Extended){897161,7327207}else{8411}
  $rounds=if($Extended){7500}else{1000}
  foreach($seed in $seeds){
   & .\stress.exe $seed $rounds
   if($LASTEXITCODE){throw "Badge regression on seed $seed."}
  }
  # Short panels have a separate coverage check. A wrong number, a wrong
  # sign or a false positive fails either suite.
  $smallSeeds=if($Extended){2016027,5359421}else{2016027}
  foreach($seed in $smallSeeds){
   & .\stress.exe $seed $rounds compact
   if($LASTEXITCODE){throw "Compact badge regression on seed $seed."}
  }
 }

 if($Data){
  $folder=[IO.Directory]::CreateDirectory("$Data\testprofile\Highlights\0").FullName
  $video=Join-Path $folder '1797768400000_7_10000_1920_1080_f2bd9ad92b.mp4'
  & .\panel.exe movie
  if($LASTEXITCODE){throw 'Test video frames unavailable.'}
  & $FfmpegPath -loglevel error -nostdin -n -filter_threads 1 -f rawvideo -video_size 160x150 -pixel_format bgra -framerate 4 -i rank-grid.raw -vf "pad=1920:1080:1760:0:0x182330,fps=60" -an -threads 2 -c:v libx264 -preset ultrafast -crf 15 -g 30 -pix_fmt yuv420p -movflags +faststart $video
  if($LASTEXITCODE){throw 'Test video creation failed.'}
  [IO.File]::WriteAllText("$Data\input.sha256",(Get-FileHash -LiteralPath $video).Hash)
 }
}finally{Pop-Location}
