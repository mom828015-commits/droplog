param([Parameter(Mandatory)][string]$Data,[Parameter(Mandatory)][string]$FfmpegPath)
$ErrorActionPreference='Stop'
$base=(Resolve-Path -LiteralPath $Data).Path
$pubCheck=(Split-Path -Leaf $base) -eq 'check' -and (Split-Path -Leaf (Split-Path -Parent $base)) -match '^profiles-(?:pinmarks|studio)-[0-9a-f]{32}$'
if(!$pubCheck -and (Split-Path -Leaf $base) -notmatch '^(?:studio|pinmarks|edittest|showcase|demo|timeline|motionfilm|pilot|art)-[0-9]+(?:-[0-9]+)?$'){throw 'Expected isolated player test'}
if(Test-Path -LiteralPath "$base/testprofile/Highlights"){throw 'Test needs empty highlights folder'}
$clip=[IO.Directory]::CreateDirectory("$base/testprofile/Highlights/0").FullName
$stem=Join-Path $clip '1797768400000_7_18000_1920_1080_f2bd9ad92b'
& $FfmpegPath -loglevel error -nostdin -n -filter_threads 1 -f lavfi -i "color=c=0x172437:s=1920x1080:r=60:d=18" -f lavfi -i "sine=frequency=524:duration=18:sample_rate=48000" -vf "drawgrid=w=120:h=120:t=1:c=0x283347,drawbox=x=120:y=90:w=1680:h=900:c=0x334058:t=2,drawbox=x=300:y=360:w=360:h=360:c=0xf18757:t=fill:enable='between(t,3.9,5.4)',drawbox=x=780:y=360:w=360:h=360:c=0x50ccb2:t=fill:enable='between(t,7.2,8.7)',drawbox=x=1260:y=360:w=360:h=360:c=0xedb356:t=fill:enable='between(t,15.7,17.2)'" -af 'volume=0.025' -threads 2 -c:v libx264 -preset ultrafast -crf 17 -g 30 -pix_fmt yuv420p -c:a aac -ac 2 -ar 48000 -movflags +faststart "$stem.mp4"
if($LASTEXITCODE){throw 'Generating synthetic MP4 failed'}
[IO.File]::WriteAllLines("$stem.marks",[string[]]@("4,4000","7,7250","8,15800"))
$plain=Join-Path $clip '1797768000000_0_18000_1920_1080_ddeef12255'
Copy-Item -LiteralPath "$stem.mp4" -Destination "$plain.mp4"
[IO.File]::WriteAllText("$base/input.sha256",(Get-FileHash -LiteralPath "$stem.mp4").Hash)
