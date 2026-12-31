param([switch]$Check,[string]$Repository="",[switch]$WithTrainer)
$ErrorActionPreference='Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
$publicMode=!(Test-Path -LiteralPath "$PSScriptRoot\atlasData.js")
if($publicMode){& "$PSScriptRoot\..\PreparePublic.ps1"}
if($Repository -ne '' -and ($Repository -cnotmatch '\A[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?/[a-zA-Z0-9_][a-zA-Z0-9._-]{0,99}\z' -or $Repository -match '\.\.|\.$|\.git$')){throw 'Invalid GitHub repository. Use owner/repository.'}
[IO.File]::WriteAllText((Join-Path $PSScriptRoot '..\repository.txt'),$Repository,[Text.UTF8Encoding]::new($false))
$wv='..\wv'
if (!(Test-Path "$wv\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
    Invoke-WebRequest -UseBasicParsing -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4370.26/microsoft.web.webview2.1.0.4370.26.nupkg' -OutFile '..\webview.zip'
    if((Get-FileHash '..\webview.zip' -Algorithm SHA256).Hash -ne '1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4'){throw 'WebView2 package checksum failed.'}
    Expand-Archive -LiteralPath '..\webview.zip' -DestinationPath $wv
}
$loader="$wv\runtimes\win-x64\native\WebView2Loader.dll"
if((Get-FileHash $loader -Algorithm SHA256).Hash -ne '37996D81F0F3A13E93549F74F722FCE25D70B00E93E4A470C34B75D7231BFD1D'){throw 'WebView2Loader checksum failed.'}
$lib="$wv\lib\net462"
if((Get-FileHash "$lib\Microsoft.Web.WebView2.Core.dll").Hash -ne '43319ABB99F77A74CC7E05C987E8E3DC9029BFD95BB2BBB9EEF61C4976998313'){throw 'Core library checksum failed.'}
if((Get-FileHash "$lib\Microsoft.Web.WebView2.WinForms.dll").Hash -ne 'AD7FA76950F997368C17E8CC83CBAA2E75F8F9B4E66AD793CED7DB82CB66CAEC'){throw 'WinForms library checksum failed.'}
$parts=@('model','app','layout','pages','analysis','forms','scan','player','online','fusion','rankhud','recorder','dashboard','ladder','roster','season','calendar','atlasData','atlas','ringData','ringChecks','rings','ringPlot','ringVision','visionJobs','ringPlan','esports','clips','hud','performance','packs','packTrack','packTools','dropData','drop','dropScan','beta','paper','navigator','duet','fairplay','center','community','desk','session','intake','review','accounts','memory','motion','flight','ledger','studio','events') | ForEach-Object {if($publicMode -and (Test-Path -LiteralPath ".public\$_.js")){Get-Content -Raw -Encoding UTF8 ".public\$_.js"}else{Get-Content -Raw -Encoding UTF8 "$_.js"}}
$styles=@('style','shell','home','features','esports','calendar','red','hud','performance','packs','packTools','drop','beta','replay','dawn','paper','center','community','desk','intake','review','accounts','memory','motion','flight','ledger','rankhud','studio') | ForEach-Object {Get-Content -Raw -Encoding UTF8 "$_.css"}
$source=(Get-Content -Raw -Encoding UTF8 'index.html').Replace('/*STYLE*/',($styles -join [Environment]::NewLine)).Replace('/*SCRIPT*/',($parts -join [Environment]::NewLine))
[IO.File]::WriteAllText((Join-Path $PSScriptRoot '..\page.html'),$source,[Text.UTF8Encoding]::new($false))
Add-Type -AssemblyName System.Drawing
$b=[Drawing.Bitmap]::new(128,128)
$g=[Drawing.Graphics]::FromImage($b)
$g.SmoothingMode='AntiAlias'
$g.Clear([Drawing.Color]::FromArgb(21,35,34))
$g.ScaleTransform(2.35,2.35)
$g.TranslateTransform(1.2,4)
$brush=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(238,102,54))
foreach($poly in ('12 5,39 5,49 16,35 40,8 40,13 31,29 31,38 16,36 14,7 14','5 19,24 19,19 27,0 27')){
 [Drawing.Point[]]$pts=$poly.Split(',') | ForEach-Object { $pt=$_.Split(' ');[Drawing.Point]::new([int]$pt[0],[int]$pt[1]) }
 $g.FillPolygon($brush,$pts)
}
$ico=[Drawing.Icon]::FromHandle($b.GetHicon())
$s=[IO.File]::Create((Join-Path $PSScriptRoot '..\app.ico'))
$ico.Save($s)
$s.Dispose()
$g.Dispose()
$b.Dispose()
$ico.Dispose()
$f="$env:windir\Microsoft.NET\Framework64\v4.0.30319"
$m="$env:windir\System32\WinMetadata"
$extra=@('/out:..\Droplog.exe')
if($Check){
 $extra=@('/define:CHECK','/out:..\check\testapp.exe','/resource:tests.js,tests')
 if(!(Test-Path '..\check')){New-Item -ItemType Directory -Path '..\check' | Out-Null}
}
$extra+='/resource:..\repository.txt,repository'
if($WithTrainer -and !$Check){
 $practice=Get-Item -LiteralPath '..\PulseRange.exe'
 if(($practice.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $practice.Length -gt 10485760 -or [Reflection.AssemblyName]::GetAssemblyName($practice.FullName).Name -cne 'PulseRange' -or $practice.VersionInfo.ProductVersion -cne '2.12.0'){throw 'Build the matching PulseRange first.'}
 [IO.File]::WriteAllText((Join-Path $PSScriptRoot '..\practice.sha256'),(Get-FileHash -LiteralPath $practice.FullName -Algorithm SHA256).Hash,[Text.Encoding]::ASCII)
 $extra+='/resource:..\practice.sha256,practiceDigest'
}
$extra+='/resource:dawn.webp,dawn.webp'
$extra+='/resource:wing.webp,wing.webp'
$extra+='/resource:finish.webp,finish.webp'
$extra+='/resource:arena0.webp,arena0.webp'
$extra+='/resource:arena1.webp,arena1.webp'
$extra+='/resource:arena2.webp,arena2.webp'
$extra+='/resource:arena3.webp,arena3.webp'
$extra+='/resource:arena4.webp,arena4.webp'
foreach($n in 0..5){
 $extra+="/resource:scene$n.jpg,scene$n.jpg"
 foreach($prefix in @('atlas','thumb')){
  $name="$prefix$n.webp"
  if(!(Test-Path -LiteralPath $name)){throw "Missing map: $name"}
  $extra+="/resource:$name,$name"
 }
}
if(Test-Path -LiteralPath "boards.json"){$extra+="/resource:boards.json,boards"}
& "$f\csc.exe" /nologo /utf8output /codepage:65001 /target:winexe /platform:x64 /optimize+ /win32icon:..\app.ico /win32manifest:app.manifest @extra /r:System.Web.Extensions.dll /r:Microsoft.VisualBasic.dll /r:System.Security.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Runtime.WindowsRuntime.dll /r:System.Runtime.dll /r:System.Threading.Tasks.dll /r:System.Runtime.InteropServices.WindowsRuntime.dll /r:"$m\Windows.Foundation.winmd" /r:"$m\Windows.Media.winmd" /r:"$m\Windows.Graphics.winmd" /r:"$m\Windows.Storage.winmd" /r:"$m\Windows.Globalization.winmd" /r:"$lib\Microsoft.Web.WebView2.Core.dll" /r:"$lib\Microsoft.Web.WebView2.WinForms.dll" "/resource:$lib\Microsoft.Web.WebView2.Core.dll,Microsoft.Web.WebView2.Core.dll" "/resource:$lib\Microsoft.Web.WebView2.WinForms.dll,Microsoft.Web.WebView2.WinForms.dll" "/resource:$loader,loader" "/resource:$wv\LICENSE.txt,license" "/resource:$wv\NOTICE.txt,notice" /resource:..\page.html,page App.cs PublicData.cs Watch.cs Store.cs Scanner.cs Player.cs Capture.cs QuickCorner.cs Clips.cs ReplayAudio.cs Encoders.cs Overlay.cs Performance.cs Ladder.cs Center.cs Inbox.cs Accounts.cs GameClients.cs FrameProbe.cs ScoreCards.cs RankHud.cs RankLobby.cs RankReplay.cs ReplayProbe.cs Memory.cs Experience.cs Slice.cs
$rc=$LASTEXITCODE
} finally {
    Pop-Location
}
exit $rc
