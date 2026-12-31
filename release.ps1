# Local packaging only. This script does not create tags, publish or contact GitHub.
# ./release.ps1 -Repository owner/repo -Tag v5.4.17 -ValidateOnly -Version 5.4.17
# ./trainer/build.ps1 -Output .
# ./src/build.ps1 -WithTrainer -Repository owner/repo
# ./release.ps1 -Repository owner/repo -Tag v5.4.17
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Repository,
    [Parameter(Mandatory)][string]$Tag,
    [switch]$ValidateOnly,
    [string]$Version
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ($Repository -cnotmatch '\A[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?/[a-zA-Z0-9_][a-zA-Z0-9._-]{0,99}\z' -or
    $Repository -match '\.\.|\.$|\.git$') {
    throw 'Expected owner/repo without a URL or .git suffix.'
}
if ($Tag -cnotmatch '\Av(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}\z') {
    throw 'Expected a stable release tag such as v5.4.17.'
}
$expected = $Tag.Substring(1)
foreach ($part in $expected.Split('.')) {
    if ([int]$part -gt 65534) { throw 'A version component exceeds the .NET assembly limit.' }
}
if ($ValidateOnly) {
    if ($PSBoundParameters.ContainsKey('Version') -and $Version -cne $expected) {
        throw 'The supplied version does not match the release tag.'
    }
    Write-Host "Valid release parameters for $Repository at $Tag."
    return
}
if ($PSBoundParameters.ContainsKey('Version')) { throw 'A package must use the version embedded in Droplog.exe.' }

$exe = Join-Path $PSScriptRoot 'Droplog.exe'
$info = [Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
$assembly = [Reflection.AssemblyName]::GetAssemblyName($exe)
if ($assembly.Name -cne 'Droplog' -or $assembly.Version.ToString() -cne "$expected.0" -or
    $info.FileVersion -cne "$expected.0" -or $info.ProductVersion -cne $expected) {
    throw "The assembly, file and product versions must all match $Tag."
}
if ([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'repository.txt')) -cne $Repository) {
    throw 'The compiled update channel must match the target repository.'
}
foreach ($source in 'atlasData.js','dropData.js','ringData.js','ringChecks.js','boards.json') {
    if (Test-Path -LiteralPath (Join-Path $PSScriptRoot "src/$source")) {
        throw "Non-public dataset found in src/$source."
    }
}
$marker = Join-Path $PSScriptRoot 'src/.public/atlasData.js'
if (!(Test-Path -LiteralPath $marker -PathType Leaf) -or
    ![IO.File]::ReadAllText($marker).Contains('const publicAssetsMissing=true;')) {
    throw 'The public placeholder build is required.'
}

$practiceExe = Join-Path $PSScriptRoot 'PulseRange.exe'
$practice = [Reflection.AssemblyName]::GetAssemblyName($practiceExe)
if ($practice.Name -cne 'PulseRange' -or $practice.Version.ToString() -cne '2.10.0.0') { throw 'Unexpected trainer assembly.' }
$expectedTrainerHash = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'practice.sha256'))
if ($expectedTrainerHash -cne (Get-FileHash -LiteralPath $practiceExe -Algorithm SHA256).Hash) { throw 'Rebuild the app with the current trainer.' }
$compiled = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($exe))
$reader = [IO.StreamReader]::new($compiled.GetManifestResourceStream('practiceDigest'))
try {
    if ($reader.ReadToEnd() -cne $expectedTrainerHash) { throw 'Embedded trainer hash mismatch.' }
} finally { $reader.Dispose() }

# Allowlist individual files. Never archive a working directory, a WebView profile,
# a private dataset or a recording folder.
$files = @(
    'Droplog.exe', 'PulseRange.exe', 'trainer/README.md', 'trainer/SOURCES.md', 'trainer/THREE-LICENSE.txt', 'LICENSE', 'README.md', 'SECURITY.md',
    'third_party/WebView2/LICENSE.txt', 'third_party/WebView2/NOTICE.txt',
    'plugin/community.schema.json', 'plugin/guide.json', 'plugin/checklist.json', 'plugin/training.json'
)
foreach ($file in $files) {
    $item = Get-Item -LiteralPath (Join-Path $PSScriptRoot $file)
    if ($item.PSIsContainer -or $item.Length -eq 0 -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Expected a regular, nonempty file for $file."
    }
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$out = Join-Path $PSScriptRoot 'dist'
[void][IO.Directory]::CreateDirectory($out)
$name = "Droplog-$Tag-win-x64.zip"
$zip = Join-Path $out $name
$stream = [IO.File]::Open($zip, [IO.FileMode]::Create, [IO.FileAccess]::Write, [IO.FileShare]::None)
try {
    $archive = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in $files) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, (Join-Path $PSScriptRoot $file), $file, [IO.Compression.CompressionLevel]::Optimal)
        }
    } finally { $archive.Dispose() }
} finally { $stream.Dispose() }
$digest = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path $out 'SHA256SUMS.txt'), "$digest  $name" + [char]10, [Text.Encoding]::ASCII)
Write-Host "Public package $zip"
Write-Host "SHA256 $digest"
