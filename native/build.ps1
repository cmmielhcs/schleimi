$ErrorActionPreference = 'Stop'
$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
Set-Location $PSScriptRoot
& "$fw\csc.exe" /nologo /codepage:65001 /optimize+ /platform:x64 /target:winexe /out:SchleimiHelper.exe `
  "/r:$fw\WPF\UIAutomationClient.dll" "/r:$fw\WPF\UIAutomationTypes.dll" "/r:$fw\WPF\WindowsBase.dll" /r:System.Web.Extensions.dll Helper.cs
if ($LASTEXITCODE) { exit $LASTEXITCODE }
'SchleimiHelper.exe gebaut'
