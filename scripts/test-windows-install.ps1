# Apenas para a VM descartável do GitHub Actions.
$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
    throw 'Execute apenas em um runner Windows hospedado pelo GitHub.'
}

function Invoke-Installer([string]$File, [string]$Arguments) {
    $process = Start-Process -FilePath $File -ArgumentList $Arguments -PassThru -Wait
    if ($process.ExitCode -ne 0) {
        throw "Falha ao executar $File (código $($process.ExitCode))."
    }
}

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class WinDiag {
    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int max);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int max);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hWnd);
    public static string ListWindows(int targetPid) {
        var list = new List<string>();
        EnumWindows((h, _) => {
            GetWindowThreadProcessId(h, out uint pid);
            if (pid == (uint)targetPid) {
                var t = new StringBuilder(128);
                var c = new StringBuilder(128);
                GetWindowText(h, t, 128);
                GetClassName(h, c, 128);
                list.Add($"{h.ToInt64()}[class={c},title='{t}',vis={IsWindowVisible(h)},min={IsIconic(h)}]");
            }
            return true;
        }, IntPtr.Zero);
        return string.Join(" | ", list);
    }
}
'@

function Test-NotecaWindow([string]$Executable) {
    $traceFile = Join-Path $env:RUNNER_TEMP ("noteca-trace-" + [guid]::NewGuid().ToString('N') + ".log")
    $env:NOTECA_TRACE_FILE = $traceFile
    $app = Start-Process -FilePath $Executable -PassThru
    try {
        for ($i = 0; $i -lt 60; $i++) {
            Start-Sleep -Milliseconds 500
            $app.Refresh()
            if ($app.HasExited) { throw 'O aplicativo encerrou durante a abertura.' }
            if ($app.MainWindowHandle -ne 0 -and $app.MainWindowTitle -like '*Noteca*') {
                $before = [WinDiag]::ListWindows($app.Id)
                for ($attempt = 0; $attempt -lt 15; $attempt++) {
                    $app.Refresh()
                    if ($app.HasExited) { return }
                    if ($app.MainWindowHandle -ne 0) {
                        [void]$app.CloseMainWindow()
                    }
                    if ($app.WaitForExit(1000)) { return }
                }
                $app.Refresh()
                $after = [WinDiag]::ListWindows($app.Id)
                $trace = if (Test-Path $traceFile) { (Get-Content $traceFile -Raw).Trim() -replace '\r?\n', '; ' } else { '<vazio>' }
                throw "Falha ao fechar a janela (MainWindowHandle=$($app.MainWindowHandle), Title='$($app.MainWindowTitle)', HasExited=$($app.HasExited), Trace='$trace', Before='$before', After='$after')."
            }
        }
        throw 'A janela da Noteca não apareceu em 30 segundos.'
    } finally {
        Remove-Item Env:NOTECA_TRACE_FILE -ErrorAction SilentlyContinue
        if (-not $app.HasExited) { $app.Kill() }
        Remove-Item -LiteralPath $traceFile -Force -ErrorAction SilentlyContinue
    }
}

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$base = Join-Path $PWD "build/windows/Noteca-$version-x64"
$nsisDir = Join-Path $env:RUNNER_TEMP 'Noteca-NSIS'
$msiDir = Join-Path $env:ProgramFiles 'Noteca'
if ((Test-Path $nsisDir) -or (Test-Path $msiDir)) { throw 'Instalação prévia detectada.' }

Write-Host 'Testando NSIS'
Invoke-Installer "$base-setup.exe" "/S /D=$nsisDir"
try {
    Test-NotecaWindow "$nsisDir/noteca.exe"
} finally {
    Invoke-Installer "$nsisDir/uninstall.exe" '/S'
}
if (Test-Path "$nsisDir/noteca.exe") { throw 'O NSIS manteve o executável.' }

Write-Host 'Testando MSI'
Invoke-Installer msiexec.exe "/i `"$base.msi`" /qn /norestart"
try {
    # O MSI pode recuperar o diretório usado antes pelo NSIS. Consulte o
    # valor que o próprio pacote grava em HKLM após a instalação por máquina.
    $installDir = Get-ItemPropertyValue -LiteralPath 'HKLM:\Software\noteca\Noteca' -Name InstallDir
    $msiExecutable = Join-Path $installDir 'noteca.exe'
    Write-Host "Executável instalado pelo MSI em $msiExecutable"
    Test-NotecaWindow (Resolve-Path -LiteralPath $msiExecutable).Path
} finally {
    Invoke-Installer msiexec.exe "/x `"$base.msi`" /qn /norestart"
}
if (Test-Path -LiteralPath $msiExecutable) { throw 'O MSI manteve o executável.' }
