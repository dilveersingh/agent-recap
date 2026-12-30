# Agent Recap. Run in Windows PowerShell 5.1 or PowerShell 7.
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    $base = 'https://agentrecap.pages.dev'
    $expected = 'SCANNER_SHA256'
    $candidates = @()
    foreach ($name in 'py.exe','python3.exe','python.exe') {
        # Microsoft Store Python and Windows' "not installed" placeholder share a folder.
        # The check below runs each one, and the placeholder fails it.
        $candidates += @(Get-Command $name -CommandType Application -All -ErrorAction SilentlyContinue | ForEach-Object { $_.Source })
    }
    $candidates += Join-Path $HOME '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
    $python = $null
    foreach ($path in $candidates) {
        if (!(Test-Path -LiteralPath $path -PathType Leaf)) { continue }
        $flags = @()
        if ([IO.Path]::GetFileName($path) -eq 'py.exe') { $flags = @('-3') }
        try {
            & $path @flags -I -c 'import sys, sqlite3; sys.exit(sys.version_info < (3,10))' 2>$null
            if ($LASTEXITCODE -eq 0) { $python = $path; break }
        } catch { continue }
    }
    if (!$python) { throw 'Agent Recap requires Python 3.10+ with SQLite. Install Python or use manual import.' }
    $folder = [Environment]::GetFolderPath('DesktopDirectory')
    if (!$folder) { $folder = $HOME }
    $out = Join-Path $folder 'agent-recap-2026'
    if ($env:RECAP_OUT_DIR) { $out = $env:RECAP_OUT_DIR }
    $file = Join-Path ([IO.Path]::GetTempPath()) ("agent-recap-" + [guid]::NewGuid().ToString('N') + ".pyz")
    try {
        Write-Host 'Downloading the Agent Recap scanner...'
        Invoke-WebRequest -UseBasicParsing -Uri "$base/agent-recap.pyz" -OutFile $file
        $sha = [Security.Cryptography.SHA256]::Create()
        try {
            $digest = [BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($file))).Replace('-', '')
        } finally {
            $sha.Dispose()
        }
        if ($digest -ne $expected) {
            throw 'Scanner integrity check failed. Nothing was run.'
        }
        Write-Host 'Scanning local agent histories. Your report stays on this computer.'
        & $python @flags -I $file --year 2026 --out-dir $out --open
        if ($LASTEXITCODE -ne 0) { throw 'Agent Recap could not create a report. See the scanner message above.' }
    } finally {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
    }
}
