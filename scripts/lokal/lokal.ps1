# Olympiade auf dem eigenen PC (Windows 10/11). Wird von Olympiade-lokal.cmd geladen und gestartet.
# Legt alles unter %LOCALAPPDATA%\OlyLokal ab (keine Installation, keine Admin-Rechte): Node, Git, das Spiel und eine
# KOPIE des Spielstands. Löschen: diesen Ordner löschen.
$ErrorActionPreference = 'Stop'

$Zweig = if ($env:OLY_LOKAL_ZWEIG) { $env:OLY_LOKAL_ZWEIG } else { 'claude/project-thread-rhlfzb' }
$Wurzel = if ($env:OLY_LOKAL_ORDNER) { $env:OLY_LOKAL_ORDNER } else { Join-Path $env:LOCALAPPDATA 'OlyLokal' }
$Werkzeug = Join-Path $Wurzel 'werkzeug'
$Spiel = Join-Path $Wurzel 'spiel'
$Repo = 'https://github.com/SirHurtALot88/Olympiade-der-Welten.git'
$Raw = 'https://raw.githubusercontent.com/SirHurtALot88/Olympiade-der-Welten'
$Curl = Join-Path $env:SystemRoot 'System32\curl.exe'
$Tar = Join-Path $env:SystemRoot 'System32\tar.exe'

function Pruefe([string]$was) {
    if ($LASTEXITCODE -ne 0) { throw "$was hat nicht geklappt (Code $LASTEXITCODE)." }
}

# Zip laden, Prüfsumme vergleichen, auspacken. Die Marke am Ende zeigt: vollständig ausgepackt.
function Hole-Werkzeug([string]$name, [string]$url, [string]$sha, [string]$ziel) {
    $marke = Join-Path $ziel '.fertig'
    if (Test-Path $marke) { return }
    Write-Host "`n=== $name holen (nur beim ersten Mal) ==="
    if (Test-Path $ziel) { Remove-Item $ziel -Recurse -Force }
    New-Item -ItemType Directory -Force $ziel | Out-Null
    $zip = Join-Path $Werkzeug "$name.zip"
    & $Curl -L --fail --retry 3 -o $zip $url
    Pruefe "Download $name"
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $sha.ToUpper()) { throw "Download $name ist beschädigt (Prüfsumme). Bitte noch einmal starten." }
    & $Tar -xf $zip -C $ziel
    Pruefe "Auspacken $name"
    Remove-Item $zip
    Set-Content $marke 'ok'
}

try {
    New-Item -ItemType Directory -Force $Werkzeug | Out-Null

    $nodeOrdner = Join-Path $Werkzeug 'node-22.24.0'
    Hole-Werkzeug 'Node' 'https://nodejs.org/dist/v22.24.0/node-v22.24.0-win-x64.zip' '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366' $nodeOrdner
    $gitOrdner = Join-Path $Werkzeug 'mingit-2.54.0'
    Hole-Werkzeug 'Git' 'https://github.com/git-for-windows/git/releases/download/v2.54.0.windows.1/MinGit-2.54.0-64-bit.zip' '04f937e1f0918b17b9be6f2294cb2bb66e96e1d9832d1c298e2de088a1d0e668' $gitOrdner

    $nodeBin = Join-Path $nodeOrdner 'node-v22.24.0-win-x64'
    $env:Path = "$nodeBin;$(Join-Path $gitOrdner 'cmd');$env:Path"
    $env:GIT_TERMINAL_PROMPT = '0'

    $marke = Join-Path $Wurzel '.spiel-geholt'
    if (Test-Path $marke) {
        Write-Host "`n=== Nach Updates schauen ==="
        try {
            git -C $Spiel fetch --depth 1 origin main
            Pruefe 'Update'
            git -C $Spiel checkout -f -B main FETCH_HEAD
            Pruefe 'Update'
        } catch {
            Write-Host 'Update klappt nicht, das Spiel wird neu geholt.'
            Remove-Item $marke
        }
    }
    if (-not (Test-Path $marke)) {
        Write-Host "`n=== Spiel herunterladen (rund 1 GB, nur beim ersten Mal) ==="
        if (Test-Path $Spiel) { Remove-Item $Spiel -Recurse -Force }
        git -c core.autocrlf=false -c core.longpaths=true clone --depth 1 --filter=blob:none --no-checkout $Repo $Spiel
        Pruefe 'Herunterladen'
        git -C $Spiel config core.autocrlf false
        git -C $Spiel config core.longpaths true
        # Von hier wird nie etwas hochgeladen.
        git -C $Spiel remote set-url --push origin 'gesperrt'
        git -C $Spiel sparse-checkout set --no-cone '/*' '!/outputs/' '!/docs/' '!/tmp-ux-audit/'
        Pruefe 'Herunterladen'
        git -C $Spiel checkout -f main
        Pruefe 'Herunterladen'
        Set-Content $marke 'ok'
    }
    # Solange die Start-Dateien noch nicht zum Spiel gehören (oder ein Test-Zweig verlangt ist), kommen sie direkt vom Zweig.
    if ($env:OLY_LOKAL_ZWEIG -or -not (git -C $Spiel ls-files 'scripts/lokal/start.mjs')) {
        $ziel = Join-Path $Spiel 'scripts\lokal'
        New-Item -ItemType Directory -Force $ziel | Out-Null
        foreach ($datei in 'start.mjs', 'server-schalter.mjs', 'nur-lokal.mjs', 'messen.mjs', 'messfenster.mjs') {
            & $Curl -sSfL --retry 3 -o (Join-Path $ziel $datei) "$Raw/$Zweig/scripts/lokal/$datei"
            Pruefe "Start-Datei $datei"
        }
    }
    if ($env:OLY_LOKAL_NUR_HOLEN) { exit 0 }

    $modus = $env:OLY_LOKAL_MODUS
    if (-not $modus) {
        Write-Host "`n  [Enter]  Spielen (auf diesem PC)"
        Write-Host "  [Z]      Spielen mit Stoppuhr: zeigt je Klick, was der PC gerechnet und was die Anzeige gebraucht hat"
        Write-Host "  [W]      Dieselbe Stoppuhr auf der Website, zum Vergleichen (dein echtes Spiel!)"
        Write-Host "  [M]      Automatisch messen (ca. 10 Minuten, nichts anklicken)`n"
        $modus = switch ((Read-Host 'Auswahl').Trim().ToLower()) { 'z' { 'stoppuhr' } 'w' { 'website' } 'm' { 'messen' } default { 'spielen' } }
    }
    $weitere = @('--ordner', $Wurzel, '--modus', $modus)
    if (($modus -eq 'spielen' -or $modus -eq 'stoppuhr') -and (Test-Path (Join-Path $Wurzel 'spielstand\oly-app.sqlite')) -and -not $env:OLY_LOKAL_AUTO) {
        Write-Host "`n  [Enter]  Mit deiner Kopie auf dem PC weiterspielen"
        Write-Host "  [N]      Neue Kopie vom Server holen (überschreibt, was du auf dem PC gespielt hast)`n"
        if ((Read-Host 'Auswahl').Trim().ToLower() -eq 'n') { $weitere += '--frisch' }
    }
    if ($env:OLY_LOKAL_AUTO) { $weitere += '--ohne-browser' }

    Set-Location $Spiel
    node scripts/lokal/start.mjs @weitere
    Pruefe 'Start'
    exit 0
} catch {
    Write-Host "`nFEHLER: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Bitte ein Foto von diesem Fenster schicken.'
    exit 1
}
