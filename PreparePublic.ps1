# Prepare a Windows source-only build. No network, game files or third-party imagery.
# Keep the original modules untouched. The build reads the selected generated
# variants under src/.public/ only in the absence of the private dataset.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$src=Join-Path $PSScriptRoot 'src'
if(!(Test-Path -LiteralPath (Join-Path $src 'model.js') -PathType Leaf)){throw 'Run PreparePublic.ps1 from a checkout with src/.'}
if(Test-Path -LiteralPath (Join-Path $src 'atlasData.js')){throw 'A map dataset is already present. Use a clean public checkout.'}
$generated=Join-Path $src '.public'
[void][IO.Directory]::CreateDirectory($generated)
$utf8=[Text.UTF8Encoding]::new($false)
function Write-PublicModule([string]$name,[string]$text) {
    [IO.File]::WriteAllText((Join-Path $generated ($name+'.js')),($text.TrimEnd()+"`n"),$utf8)
}
function Read-PublicSource([string]$name) {
    [IO.File]::ReadAllText((Join-Path $src ($name+'.js')),$utf8).Replace("`r`n","`n")
}
function Replace-PublicText([string]$text,[string]$needle,[string]$replacement) {
    if(!$text.Contains($needle)){throw "Public build needs review. Source marker not found: $needle"}
    $text.Replace($needle,$replacement)
}
Write-PublicModule 'ringData' 'const ringData=[];'
Write-PublicModule 'ringChecks' 'const ringChecks=[];'
Write-PublicModule 'dropData' 'const dropData=Array.from({length:6},()=>({extra:[],landmarks:[],routes:[],evo:[],zones:[],refs:[],origins:[],borders:[],beacons:[]}));'
Write-PublicModule 'atlasData' @'
const atlasData=Array.from({length:6},()=>({places:[],consoles:[]}));
const publicAssetsMissing=true;
function publicAssetNotice(){
 toast('开源构建未附地图和训练数据，暂时无法使用此工具。');
}
function publicAssetPage(){
 const heading=tab===9?'缺少猜圈题库':'缺少地图和点位资料';
 $('#actions').replaceChildren();
 $('#sub').textContent='开源构建 · 地图资料未安装';
 view.innerHTML=`<section class="panel"><div class="empty" role="status" id="mapDataMissing">
 ${icon('map',34)}<h3>${heading}</h3>
 <p>开源构建未附第三方地图、点位和历史圈型。地图截图识别、地图标记及训练暂不可用。</p>
 <p>已保存的练习记录和路书仍保留在档案中。你可以继续记录对局、查看排位战报或查询地图轮换。</p>
 <div class="row">${btn('go','地图轮换','map','soft',1)}${btn('go','排位战报','bars','primary',14)}</div>
 </div></section>`;
}
'@

# Use the same fair-play checks as the complete build before showing any
# asset-specific state. Gate direct shortcuts and pasted screenshots too.
foreach($name in 'rings','drop','atlas','paper','duet','ringPlot','dropScan','navigator'){
    $js=Read-PublicSource $name
    $guard=switch($name){
        'dropScan' {'if(tab!==13||modal.open||!allowReview())return;'}
        'ringPlot' {'if(tab!==9||!allowReview())return;'}
        default {'if(!allowReview())return;'}
    }
    $js=Replace-PublicText $js $guard ($guard+"`n if(publicAssetsMissing)return publicAssetNotice();")
    if($name -in 'rings','drop'){
        $guard='if(gamePresent!==false)return showReviewPause();'
        $js=Replace-PublicText $js $guard ($guard+"`n if(publicAssetsMissing)return publicAssetPage();")
    }
    if($name -eq 'rings'){
        # Archive prior exercise IDs without looking them up in an absent bank.
        # Keep all field, count, coordinate and time checks in the original parser.
        $js=Replace-PublicText $js 'integer(game,0,ringData.length-1)&&integer(step,0,3)&&hasStep(game,step)' 'integer(game,0,2147483647)&&integer(step,0,3)'
        $js=Replace-PublicText $js 'function ringHistory(){' 'function ringHistory(){if(publicAssetsMissing)return publicAssetNotice();'
    }
    if($name -eq 'navigator'){
        $js=Replace-PublicText $js 'function navMistakes(log=db.cfg.ringLog||[]){' 'function navMistakes(log=db.cfg.ringLog||[]){if(publicAssetsMissing)return [];'
        $js=Replace-PublicText $js 'log=(db.cfg.ringLog||[]).filter(x=>!x.hint)' 'log=[]'
        $js=Replace-PublicText $js 'const g=info.weak;' @"
 if(publicAssetsMissing&&!info.period.length)return ['从第一局开始','记录名次和净分，领航室会按地图整理你的表现。','记录对局','new',''];
 if(publicAssetsMissing)return ['回看最近的排位','查看分图表现，找出最值得复盘的几局。','查看分析','go',3];
 const g=info.weak;
"@
        $a=$js.IndexOf('<section class="panel navTraining">')
        $b=if($a -ge 0){$js.IndexOf('</section>',$a)}else{-1}
        if($b -lt $a -or $a -lt 0){throw 'Review navigator training section for public builds.'}
        $js=$js.Substring(0,$a)+'<section class="panel"><h2>训练资料</h2><p class="hint top">开源构建未附地图、点位和猜圈题库。以前的练习记录保留在本机。</p></section>'+$js.Substring($b+10)
        $js=$js.Replace('data-act="nav-drop" data-v="${maps.indexOf(g.label)}"','data-act="go" data-v="3"')
        $js=$js.Replace('${btn(''paper-open'',''纸鹤路书'',''route'',''soft sm'')}','')
        $js=$js.Replace('五图共 ''+ringData.length+'' 组历史圈型，诸王峡谷仅有底图和手动标圈。进化收割器为候选点。','此构建未附地图、点位和圈型。')
        $js=$js.Replace('''六张地图 · 历史样本'',''本地资料''','''地图与历史样本'',''未安装''')
        $js=$js.Replace('角色插画','背景插画')
        $js=[regex]::Replace($js,'优先处理未核对的记录，[^<]*</p><p class="hint top">错题本[^<]*','先核对未确认的净分，再查看近期战绩。本构建未附地图资料和练习题库。')
    }
    Write-PublicModule $name $js
}
$js=Read-PublicSource 'pages'
$js=[regex]::Replace($js,'(?m)^ const open=x\.id>=0\?.*$'," const open=tab===0?btn('go','地图排期','map','sm atlasOpen',1):'';")
$js=[regex]::Replace($js,'(?m)^  const attr=next\.id>=0\?.*$','  const attr=tab===0?''data-act="go" data-v="1"'':''disabled'';')
Write-PublicModule 'pages' ($js.Replace('3,529 道练习 · 支持截图猜圈','开源构建未附题库'))
$js=Read-PublicSource 'calendar'
$js=$js.Replace('btn(''ring-open'',''查看底图'',''map'',''text'',base)','''''').Replace('btn(''ring-open'',''查看底图'',''map'',''text'',3)','''''')
Write-PublicModule 'calendar' ($js.Replace('混合模式场景图','装饰插图，非游戏画面'))
$js=Read-PublicSource 'app'
$js=$js.Replace('btn(''paper-open'',''纸鹤路书'',''route'',''soft'')+','').Replace('本地分析与练习','本地排位分析')
Write-PublicModule 'app' ($js.Replace('995 组历史圈型  /  3,529 道练习','开源构建未附题库'))


# Draw local assets with GDI+. No fonts, external APIs, random seed or stock art.
# Preserve resource names expected by the stylesheets. The host identifies PNG
# content by its signature, even for a resource bearing the old .webp name.
Add-Type -AssemblyName System.Drawing
function Get-PublicColor([string]$hex,[int]$opacity=255) {
    [Drawing.Color]::FromArgb($opacity,[Drawing.ColorTranslator]::FromHtml('#'+$hex))
}
function Add-PublicFold([string]$color,[string]$vertices,[int]$alpha=255) {
    [Drawing.PointF[]]$points=foreach($pair in $vertices.Split(' ')){
        $x,$y=$pair.Split(',')
        [Drawing.PointF]::new([float]$x,[float]$y)
    }
    $brush=[Drawing.SolidBrush]::new((Get-PublicColor $color $alpha))
    try{$canvas.FillPolygon($brush,$points)}finally{$brush.Dispose()}
}
function Add-PublicDisc([string]$color,[int]$x,[int]$y,[int]$radius,[int]$opacity=255) {
    $brush=[Drawing.SolidBrush]::new((Get-PublicColor $color $opacity))
    try{$canvas.FillEllipse($brush,($x-$radius),($y-$radius),2*$radius,2*$radius)}finally{$brush.Dispose()}
}
function Add-PublicCrane {
    # A folded paper bird, drawn within a 1000 x 500 frame.
    Add-PublicFold '482E2A' '230,340 392,264 636,264 783,323 536,427' 34
    Add-PublicFold '972D27' '428,270 330,70 555,260'
    Add-PublicFold 'F05429' '432,278 330,70 484,240'
    Add-PublicFold 'FBB571' '120,181 246,147 285,170 222,171'
    Add-PublicFold 'CB4028' '220,168 246,147 446,281 362,317'
    Add-PublicFold 'FFE9BB' '247,148 474,237 424,283'
    Add-PublicFold 'A92822' '280,295 467,224 625,268 553,345 402,344'
    Add-PublicFold 'E64724' '354,269 881,54 534,343'
    Add-PublicFold 'FF9352' '355,269 881,54 466,305'
    Add-PublicFold 'FFD091' '354,269 881,54 384,276'
    Add-PublicFold '8E2F29' '535,343 656,242 934,224'
    Add-PublicFold 'EB622F' '535,343 716,250 934,224'
    Add-PublicFold 'D14827' '354,269 407,347 536,343'
    Add-PublicFold 'FFAC69' '407,347 465,307 536,343'
    Add-PublicFold '6F332B' '387,329 407,347 536,343 428,362'
    Add-PublicDisc '482E2A' 243 158 4
}
function New-PublicArtwork([string]$stem,[string]$kind,[int]$index=0) {
    $jpg=($kind -eq 'scene')
    $file=if($jpg){$stem+'.jpg'}else{$stem+'.webp'}
    $target=Join-Path $src $file
    if(Test-Path -LiteralPath $target){return}
    $w,$h=if($kind -eq 'map'){512,512}elseif($kind -eq 'wing'){800,400}else{1000,500}
    $image=[Drawing.Bitmap]::new($w,$h)
    $canvas=[Drawing.Graphics]::FromImage($image)
    try{
        $canvas.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias
        if($kind -eq 'map'){
            # An empty folded-paper icon, never a synthetic training map.
            $canvas.Clear((Get-PublicColor '192627'))
            Add-PublicFold '345558' '52,176 188,119 188,368 52,427'
            Add-PublicFold '527C78' '188,119 321,178 321,426 188,368'
            Add-PublicFold '38605F' '321,178 460,119 460,369 321,426'
            Add-PublicDisc 'EDD6A6' 257 269 81
            Add-PublicDisc '283937' 257 269 70
            Add-PublicFold 'ED6940' '189,329 320,195 335,210 203,344'
        }elseif($kind -eq 'wing'){
            $canvas.Clear([Drawing.Color]::Transparent)
            $canvas.ScaleTransform(0.8,0.8)
            Add-PublicCrane
        }else{
            $hero=$kind -in 'dawn','finish'
            $palettes=@('143D4A,7EC5B6,FBDEA4,377376,163B45','2B224C,CE5662,FFCC83,7C3E56,302442','262C53,8079B6,F4C1A8,514776,292D49','5F293B,DD6047,FFCF78,AF4C33,4D2836','294B68,99D3DF,FFEBCE,4F8997,2C4D66','61393C,DA9460,FBE591,AB633F,542D2C')
            $sky,$haze,$sun,$far,$near=if($hero){'F4E4C5','F8C995','FFF4CD','EBAD6D','C9663C'}else{$palettes[$index%6].Split(',')}
            $brush=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,$w,$h),(Get-PublicColor $sky),(Get-PublicColor $haze),78.0)
            try{$canvas.FillRectangle($brush,0,0,$w,$h)}finally{$brush.Dispose()}
            $cx=if($hero){785}else{690+48*($index%4)}
            $cy=if($hero){209}else{195+20*($index%3)}
            $r=if($hero){160}else{76+$index*4}
            Add-PublicDisc $sun $cx $cy ($r+38) 28
            Add-PublicDisc $sun $cx $cy $r
            $orbit=[Drawing.Pen]::new((Get-PublicColor $sun 170),1.25)
            try{
                $canvas.DrawEllipse($orbit,($cx-$r-16),($cy-$r-16),(2*$r+32),(2*$r+32))
                $canvas.DrawLine($orbit,0,($cy+43),1000,($cy+43))
                $canvas.DrawLine($orbit,($cx+58),0,($cx+58),450)
            }finally{$orbit.Dispose()}
            foreach($k in 1..23){
                Add-PublicDisc $sun (($index*187+$k*173)%992) (12+($k*47)%180) (1+$k%2) 178
            }
            $canvas.TranslateTransform(0,($index%3)*17)
            if($index%2){$canvas.TranslateTransform(1000,0);$canvas.ScaleTransform(-1,1)}
            Add-PublicFold $far '-1,312 83,239 166,310 329,147 411,239 479,200 598,294 730,235 808,300 893,205 1001,267 1001,502 -1,502' 165
            Add-PublicFold $sun '329,147 279,254 327,218 351,239 372,204' 135
            Add-PublicFold $sun '893,205 856,290 889,261 917,287 942,233' 120
            Add-PublicFold $far '-1,421 116,288 202,321 249,281 474,367 705,293 829,375 1001,272 1001,502 -1,502'
            Add-PublicFold $near '-1,366 133,331 288,406 503,445 711,374 759,401 889,367 1001,297 1001,502 -1,502'
            Add-PublicFold $sky '-1,451 305,418 404,472 717,418 806,461 1001,384 1001,502 -1,502' 99
            $canvas.ResetTransform()
            if($hero){
                $shade=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,440,500),(Get-PublicColor '14201F'),(Get-PublicColor '14201F' 0),0.0)
                try{$canvas.FillRectangle($shade,0,0,440,500)}finally{$shade.Dispose()}
                $canvas.TranslateTransform(514,73)
                $canvas.ScaleTransform(0.50,0.59)
                Add-PublicCrane
            }
        }
        $fmt=if($jpg){[Drawing.Imaging.ImageFormat]::Jpeg}else{[Drawing.Imaging.ImageFormat]::Png}
        $image.Save($target,$fmt)
    }finally{
        $canvas.Dispose()
        $image.Dispose()
    }
}
foreach($i in 0..5){
    New-PublicArtwork "scene$i" 'scene' $i
    New-PublicArtwork "atlas$i" 'map'
    New-PublicArtwork "thumb$i" 'map'
    if($i -lt 5){New-PublicArtwork "arena$i" 'arena' (5-$i)}
}
foreach($hero in 'wing','dawn','finish'){New-PublicArtwork $hero $hero}
Write-Host 'Prepared public build with local illustrations and empty training catalogs.'
