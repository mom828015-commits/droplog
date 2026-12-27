# Use a fresh disposable directory and synthetic inputs. No profile, game or physical pad required.
param([Parameter(Mandatory)][string]$Output,[string]$WebSdk)
$ErrorActionPreference='Stop'
$Output=[IO.Path]::GetFullPath($Output,(Get-Location).Path)
if(Test-Path -LiteralPath $Output){throw 'Select a new empty location for this isolated test.'}
if(Get-Process -Name 'r5apex*' -ErrorAction SilentlyContinue){throw 'Close the game before the window test.'}
& "$PSScriptRoot/build.ps1" -Output $Output -WebSdk $WebSdk -Check | Out-Null
$guard=[Threading.Mutex]::new($false,'Local\DroplogOfflineCheck54')
$held=$false
Push-Location -LiteralPath $Output
try{
 try{$held=$guard.WaitOne(420000)}catch [Threading.AbandonedMutexException]{$held=$true}
 if(!$held){throw 'Another window test is still active.'}
 if(Get-Process -Name 'r5apex*' -ErrorAction SilentlyContinue){throw 'Game in progress.'}
 & ./rangelab.exe | Out-Default
 $report=Get-Content -LiteralPath 'qa.log'
 $report
 if($LASTEXITCODE -or $report[-1] -notmatch '^PASS '){throw 'See qa.log in the isolated test folder.'}
}finally{
 if($held){$guard.ReleaseMutex()}
 $guard.Dispose()
 Pop-Location
}
