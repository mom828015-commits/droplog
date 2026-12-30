# Windows x64, .NET Framework compiler. Runtime assets are embedded.
param([string]$Output,[switch]$Check,[string]$WebSdk)
$ErrorActionPreference='Stop'
if($Output){$Output=[IO.Path]::GetFullPath($Output,(Get-Location).Path)}
if($WebSdk){$WebSdk=[IO.Path]::GetFullPath($WebSdk,(Get-Location).Path)}
Push-Location $PSScriptRoot
try{
 if(!$Output){$Output=Join-Path $PSScriptRoot 'bin'}
 if(!$WebSdk){$WebSdk=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../wv'))}
 [void][IO.Directory]::CreateDirectory($Output)
 $Output=(Resolve-Path -LiteralPath $Output).Path
 if(!(Test-Path -LiteralPath "$WebSdk/lib/net462/Microsoft.Web.WebView2.Core.dll")){
  $sdkfile="$Output/webview2.nupkg.zip"
  Invoke-WebRequest -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4370.26/microsoft.web.webview2.1.0.4370.26.nupkg' -OutFile $sdkfile
  if((Get-FileHash -LiteralPath $sdkfile).Hash -ne '1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4'){throw 'SDK checksum failed'}
  Expand-Archive -LiteralPath $sdkfile -DestinationPath $WebSdk
 }
 $lib="$WebSdk/lib/net462"
 $loader="$WebSdk/runtimes/win-x64/native/WebView2Loader.dll"
 $core="$lib/Microsoft.Web.WebView2.Core.dll"
 $forms="$lib/Microsoft.Web.WebView2.WinForms.dll"
 $hashes=@{
   $loader='37996D81F0F3A13E93549F74F722FCE25D70B00E93E4A470C34B75D7231BFD1D'
   $core='43319ABB99F77A74CC7E05C987E8E3DC9029BFD95BB2BBB9EEF61C4976998313'
   $forms='AD7FA76950F997368C17E8CC83CBAA2E75F8F9B4E66AD793CED7DB82CB66CAEC'
   'three.core.min.js'='61BA0DF005B05991361D040D8FF670E1AADFD0CE7AEEBD1FDB0725957A8957DE'
   'three.module.min.js'='E2B5EE6BCCD38FD6D8A2428546B83C5F2426D84B152EF82BE8055556E3B40EB6'
 }
 foreach($name in $hashes.Keys){if((Get-FileHash -LiteralPath $name).Hash -ne $hashes[$name]){throw "Checksum failed $name"}}
 Add-Type -AssemblyName System.Drawing
 $b=[Drawing.Bitmap]::new(128,128);$g=[Drawing.Graphics]::FromImage($b)
 $g.SmoothingMode='AntiAlias';$g.Clear([Drawing.Color]::FromArgb(19,26,30))
 $orange=[Drawing.Color]::FromArgb(255,105,62)
 $pen=[Drawing.Pen]::new($orange,10)
 $g.DrawArc($pen,21,21,86,86,19,142);$g.DrawArc($pen,21,21,86,86,199,142)
 $g.FillEllipse([Drawing.SolidBrush]::new($orange),55,55,18,18)
 $pen.Color=[Drawing.Color]::FromArgb(217,245,234)
 $g.DrawLine($pen,9,64,41,64);$g.DrawLine($pen,87,64,119,64)
 $icon=[Drawing.Icon]::FromHandle($b.GetHicon());$tmp=Join-Path $Output 'range.ico'
 $icons=[IO.File]::Create($tmp)
 try{$icon.Save($icons)}finally{$icons.Dispose();$icon.Dispose();$pen.Dispose();$g.Dispose();$b.Dispose()}
 $embed=@("/r:$core","/r:$forms","/resource:$loader,loader","/resource:$core,Microsoft.Web.WebView2.Core.dll","/resource:$forms,Microsoft.Web.WebView2.WinForms.dll","/resource:$WebSdk/LICENSE.txt,LICENSE-WebView.txt","/resource:$WebSdk/NOTICE.txt,NOTICE-WebView.txt")
 foreach($asset in 'index.html','range.css','anatomy.js','art.js','surface.js','foundry.js','hardware.js','contact.js','mastery.js','debrief.js','sound.js','foley.js','armory.js','catalog.js','handling.js','dynamics.js','actions.js','exhibit.js','proof.js','sights.js','rig.js','controls.js','simulation.js','settings.js','calibration.js','scoreboard.js','native.js','loadout.js','workshop.js','hud.js','arena.js','app.js','three.module.min.js','three.core.min.js','THREE-LICENSE.txt'){
  $embed+="/resource:$asset,$asset"
 }
 $name='PulseRange.exe'
 if($Check){$name='rangelab.exe';$embed+='/define:CHECK';$embed+='/resource:qa.js,qa.js'}
 $compiler="$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe"
 & $compiler /nologo /codepage:65001 /utf8output /target:winexe /platform:x64 /optimize+ "/out:$Output/$name" "/win32icon:$tmp" /win32manifest:app.manifest /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll /r:System.Drawing.dll @embed Input.cs Host.cs
 if($LASTEXITCODE){throw 'Compile failed'}
 Get-Item -LiteralPath "$Output/$name" | Select-Object FullName,Length
}finally{Pop-Location}
