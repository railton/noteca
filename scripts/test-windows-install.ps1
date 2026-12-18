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
using System.Runtime.InteropServices;
using System.Text;
public static class NotecaWin {
    private const uint WM_CLOSE = 0x0010;
    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int max);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int max);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] private static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential)] private struct RECT { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdc, uint flags);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    public static int[] WindowBounds(IntPtr hWnd) {
        GetWindowRect(hWnd, out RECT r);
        return new[] { r.Left, r.Top, r.Right - r.Left, r.Bottom - r.Top };
    }
    public static IntPtr FindMainWindow(int targetPid) {
        IntPtr found = IntPtr.Zero;
        EnumWindows((h, _) => {
            GetWindowThreadProcessId(h, out uint pid);
            if (pid == (uint)targetPid && IsWindowVisible(h)) {
                var t = new StringBuilder(128);
                var c = new StringBuilder(128);
                GetWindowText(h, t, 128);
                GetClassName(h, c, 128);
                if (t.ToString() == "Noteca" && c.ToString() == "Tauri Window") {
                    found = h;
                    return false;
                }
            }
            return true;
        }, IntPtr.Zero);
        return found;
    }
    public static bool RequestClose(IntPtr hWnd) {
        return hWnd != IntPtr.Zero && PostMessage(hWnd, WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
    }
}
'@

function Test-NotecaWindow([string]$Executable, [scriptblock]$OnWindow) {
    $app = Start-Process -FilePath $Executable -PassThru
    try {
        for ($i = 0; $i -lt 60; $i++) {
            Start-Sleep -Milliseconds 500
            $app.Refresh()
            if ($app.HasExited) { throw 'O aplicativo encerrou durante a abertura.' }
            $hwnd = [NotecaWin]::FindMainWindow($app.Id)
            if ($hwnd -ne [IntPtr]::Zero) {
                if ($OnWindow) { & $OnWindow $hwnd }
                for ($attempt = 0; $attempt -lt 15; $attempt++) {
                    $app.Refresh()
                    if ($app.HasExited) { return }
                    $current = [NotecaWin]::FindMainWindow($app.Id)
                    if ($current -ne [IntPtr]::Zero) {
                        [void][NotecaWin]::RequestClose($current)
                    }
                    if ($app.WaitForExit(1000)) { return }
                }
                throw 'Falha ao fechar a janela principal da Noteca.'
            }
        }
        throw 'A janela da Noteca não apareceu em 30 segundos.'
    } finally {
        if (-not $app.HasExited) { $app.Kill() }
    }
}

# O app grava o registro de diagnóstico na pasta de dados; a linha de abertura
# informa o tipo de pacote que o empacotador gravou no executável. É esse tipo
# que faz o atualizador escolher o instalador certo (MSI ou .exe).
$logFile = Join-Path $env:LOCALAPPDATA 'app.noteca.desktop\logs\noteca.log'

function Assert-NotecaLog([string]$Bundle) {
    if (-not (Test-Path -LiteralPath $logFile)) { throw "O registro $logFile não foi criado." }
    $expected = "Noteca $version iniciada (sistema windows x86_64, pacote $Bundle)"
    $content = Get-Content -LiteralPath $logFile -Raw -Encoding utf8
    if (-not $content.Contains($expected)) {
        throw "O registro não contém '$expected'. Conteúdo:`n$content"
    }
    Write-Host "Registro confirma o pacote $Bundle"
    Remove-Item -LiteralPath $logFile -Force
}

# Capturas da interface no WebView2 para conferência visual (artefato da CI).
# São complementares: uma falha aqui gera aviso, sem reprovar a instalação.
$previewDir = Join-Path $PWD 'build/windows-previews'

function Save-NotecaCapture([IntPtr]$Hwnd, [string]$Name) {
    New-Item -ItemType Directory -Force -Path $previewDir | Out-Null
    $bounds = [NotecaWin]::WindowBounds($Hwnd)
    # Janela isolada (PW_RENDERFULLCONTENT inclui o conteúdo do WebView2).
    if ($bounds[2] -gt 0 -and $bounds[3] -gt 0) {
        $window = [System.Drawing.Bitmap]::new($bounds[2], $bounds[3])
        try {
            $graphics = [System.Drawing.Graphics]::FromImage($window)
            try {
                $hdc = $graphics.GetHdc()
                try { $printed = [NotecaWin]::PrintWindow($Hwnd, $hdc, 2) } finally { $graphics.ReleaseHdc($hdc) }
            } finally { $graphics.Dispose() }
            if ($printed) {
                $window.Save((Join-Path $previewDir "$Name-janela.png"), [System.Drawing.Imaging.ImageFormat]::Png)
            }
        } finally { $window.Dispose() }
    }
    # Tela inteira, como alternativa caso a captura da janela saia vazia.
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $desktop = [System.Drawing.Bitmap]::new($screen.Width, $screen.Height)
    try {
        $graphics = [System.Drawing.Graphics]::FromImage($desktop)
        try { $graphics.CopyFromScreen($screen.X, $screen.Y, 0, 0, $desktop.Size) } finally { $graphics.Dispose() }
        $desktop.Save((Join-Path $previewDir "$Name-tela.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $desktop.Dispose() }
    Write-Host "Captura ${Name}: janela $($bounds[2])x$($bounds[3]), tela $($screen.Width)x$($screen.Height)"
}

function Save-NotecaPreviews([string]$Executable) {
    Add-Type -AssemblyName System.Drawing, System.Windows.Forms
    [void][NotecaWin]::SetProcessDPIAware()
    # A tela padrão do runner é menor que a janela de 1440x900 da Noteca.
    if (Get-Command Set-DisplayResolution -ErrorAction SilentlyContinue) {
        try { Set-DisplayResolution -Width 1920 -Height 1080 -Force } catch { Write-Host "Resolução mantida: $($_.Exception.Message)" }
    }
    $python = Get-Command python -ErrorAction SilentlyContinue
    if (-not $python) { throw 'Python não encontrado para criar os dados de demonstração.' }
    $dataDir = Join-Path $env:LOCALAPPDATA 'app.noteca.desktop'
    foreach ($theme in 'light', 'dark') {
        try {
            # Perfil descartável da VM: recomeça do zero a cada tema.
            for ($try = 0; (Test-Path -LiteralPath $dataDir) -and $try -lt 10; $try++) {
                Remove-Item -LiteralPath $dataDir -Recurse -Force -ErrorAction SilentlyContinue
                if (Test-Path -LiteralPath $dataDir) { Start-Sleep -Seconds 1 }
            }
            if (Test-Path -LiteralPath $dataDir) { throw "Não foi possível limpar $dataDir." }
            # Tamanho salvo pela execução com perfil limpo (feita com a tela menor):
            # sem ele, a janela abre no tamanho padrão de 1440x900.
            foreach ($root in $env:APPDATA, $env:LOCALAPPDATA) {
                Remove-Item -LiteralPath (Join-Path $root 'app.noteca.desktop/.window-state.json') -Force -ErrorAction SilentlyContinue
            }
            & $python.Source scripts/seed-preview-data.py (Join-Path $dataDir 'noteca.sqlite3') src-tauri/migrations $theme
            if ($LASTEXITCODE -ne 0) { throw "Falha ao criar os dados de demonstração ($theme)." }
            Test-NotecaWindow $Executable {
                param($hwnd)
                [void][NotecaWin]::SetForegroundWindow($hwnd)
                Start-Sleep -Seconds 6
                Save-NotecaCapture $hwnd "noteca-$theme"
                if ($theme -eq 'light') {
                    # SendKeys vai para a janela em primeiro plano: sem a Noteca
                    # na frente, a captura mostraria outra tela com o nome errado.
                    if ([NotecaWin]::GetForegroundWindow() -eq $hwnd) {
                        [System.Windows.Forms.SendKeys]::SendWait('^,')
                        Start-Sleep -Seconds 2
                        Save-NotecaCapture $hwnd 'noteca-configuracoes'
                    } else {
                        Write-Host '::warning::A Noteca não ficou em primeiro plano; captura das Configurações ignorada.'
                    }
                }
            }
        } catch {
            Write-Host "::warning::Captura do tema $theme não gerada: $($_.Exception.Message)"
        }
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
    Assert-NotecaLog 'nsis'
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
    Assert-NotecaLog 'msi'
    try {
        Save-NotecaPreviews (Resolve-Path -LiteralPath $msiExecutable).Path
    } catch {
        Write-Host "::warning::Capturas do Windows não geradas: $($_.Exception.Message)"
    } finally {
        # O shell pwsh do Actions encerra o passo com $LASTEXITCODE; uma falha
        # do semeador (comando nativo) não pode reprovar a instalação.
        $global:LASTEXITCODE = 0
    }
} finally {
    Invoke-Installer msiexec.exe "/x `"$base.msi`" /qn /norestart"
}
if (Test-Path -LiteralPath $msiExecutable) { throw 'O MSI manteve o executável.' }
