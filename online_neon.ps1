# Strumenti di France per la beta ONLINE (Render + Neon), dal PC Windows (ONLINE-NEON, 26/11/2026).
# Guida passo passo: MANUTENZIONE.md paragrafo 9.8.
#
# Prima, UNA VOLTA per finestra di PowerShell, la stringa di connessione del database Neon nella variabile della
# finestra (vale solo per quella finestra e non resta su disco; mai in un file):
#   $env:DATABASE_URL = "INCOLLA_QUI_LA_STRINGA_DI_NEON"
# Poi, da qualunque cartella, una delle azioni:
#   powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\online_neon.ps1 -Azione migrazioni
#   ... -Azione stato                                   versione dello schema nel database e migrazioni mancanti
#   ... -Azione invito -Email nome@esempio.it -Nda 2026-12-01 [-Giorni 45] [-Nota "testo"]
#   ... -Azione inviti                                  elenco degli inviti
#   ... -Azione revoca -Email nome@esempio.it
#   ... -Azione proroga -Email nome@esempio.it -Giorni 15
#   ... -Azione nuovo-codice -Email nome@esempio.it
#   ... -Azione libera-dispositivo -Email nome@esempio.it   toglie il browser legato all'invito (il prossimo accesso lega quello nuovo)
#   ... -Azione segnalazioni -Cartella C:\Claude_desktop\Segnalazioni_Corso   scarica le segnalazioni nuove (riassunto + schermate) e le segna lette
#   ... -Azione registro [-Utente 1a2b3c4d] [-Dal 2026-12-01] [-Al 2026-12-07]
#   ... -Azione copia -Cartella C:\Claude_desktop\Backup_Corso_Agenti_Web   copia di sicurezza (tenute 14 giorni)
#   ... -Azione verifica-copia -File C:\Claude_desktop\Backup_Corso_Agenti_Web\copia_corso_....json  (senza database)
#   ... -Azione salute -Indirizzo https://corso-agenti-beta.onrender.com   risveglia il server e ne legge lo stato
# Esito: online_neon_esito.txt nella radice del progetto, con la riga "ESITO: VERDE" o "ESITO: ROSSO" (da passare a
# Claude se e' rosso). Il CODICE PERSONALE di un invito compare SOLO sullo schermo: nel file c'e' solo un segnaposto.
# Codice d'uscita: 0 = verde, 1 = rosso.
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("migrazioni", "stato", "invito", "inviti", "revoca", "proroga", "nuovo-codice", "libera-dispositivo", "segnalazioni", "registro", "copia", "verifica-copia", "salute")]
    [string]$Azione,
    [string]$Email = "",
    [string]$Nda = "",
    [int]$Giorni = 0,
    [string]$Nota = "",
    [string]$Utente = "",
    [string]$Dal = "",
    [string]$Al = "",
    [string]$Cartella = "",
    [string]$File = "",
    [string]$Indirizzo = ""
)
$ErrorActionPreference = "Stop"
$Radice = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Radice
$env:PYTHONUTF8 = "1"
$Attiva = Join-Path $Radice ".venv\Scripts\Activate.ps1"
$Esito = Join-Path $Radice "online_neon_esito.txt"
# nomi letti dalla config (mai scritti qui): variabile della DSN e rotta di salute
$Config = Get-Content (Join-Path $Radice "config\piattaforma.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$VariabileDsn = $Config.archivio.variabile_dsn
$Righe = New-Object System.Collections.Generic.List[string]
$Righe.Add("online_neon.ps1 -Azione $Azione   (" + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + ")")

function Chiudi([int]$Codice, [string]$Motivo) {
    if ($Motivo -ne "") { $Righe.Add($Motivo) }
    if ($Codice -eq 0) { $Righe.Add("ESITO: VERDE") } else { $Righe.Add("ESITO: ROSSO") }
    Set-Content -Path $Esito -Value $Righe -Encoding UTF8
    Write-Host ""
    Write-Host "Esito scritto in: $Esito"
    if ($Codice -eq 0) { Write-Host "ESITO: VERDE" -ForegroundColor Green } else { Write-Host "ESITO: ROSSO (passa il file a Claude)" -ForegroundColor Red }
    exit $Codice
}

function Richiedi([string]$Valore, [string]$Nome) {
    if ($Valore -eq "") { Chiudi 1 "Manca il parametro -$Nome per l'azione $Azione." }
}

# --- salute: non serve Python ne' il database (prova dall'esterno, come un browser)
if ($Azione -eq "salute") {
    Richiedi $Indirizzo "Indirizzo"
    $Url = $Indirizzo.TrimEnd("/") + $Config.server.percorso_controllo_salute
    $Righe.Add("Richiesta a $Url (dopo uno spegnimento il primo risveglio puo' durare un paio di minuti)")
    try {
        $Risposta = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 240
        $Righe.Add("HTTP " + $Risposta.StatusCode + ": " + $Risposta.Content)
        Write-Host $Risposta.Content
        if ($Risposta.Content -match '"stato"\s*:\s*"pronto"') { Chiudi 0 "" } else { Chiudi 1 "Il server risponde ma non e' pronto." }
    } catch {
        Chiudi 1 ("Il server non risponde: " + $_.Exception.Message)
    }
}

if (-not (Test-Path $Attiva)) {
    Chiudi 1 "Manca l'ambiente virtuale $Attiva : lancia prima collaudo.ps1 (lo crea e installa le dipendenze, psycopg compreso)."
}
. $Attiva

$Comando = @()
switch ($Azione) {
    "migrazioni" { $Comando = @("strumenti\migrazioni_db.py", "applica") }
    "stato" { $Comando = @("strumenti\migrazioni_db.py", "stato") }
    "invito" {
        Richiedi $Email "Email"; Richiedi $Nda "Nda"
        $Comando = @("strumenti\inviti.py", "--archivio", "postgres", "aggiungi", "--email", $Email, "--nda", $Nda)
        if ($Giorni -gt 0) { $Comando += @("--giorni", "$Giorni") }
        if ($Nota -ne "") { $Comando += @("--nota", $Nota) }
    }
    "inviti" { $Comando = @("strumenti\inviti.py", "--archivio", "postgres", "elenco") }
    "revoca" { Richiedi $Email "Email"; $Comando = @("strumenti\inviti.py", "--archivio", "postgres", "revoca", "--email", $Email) }
    "proroga" {
        Richiedi $Email "Email"
        if ($Giorni -le 0) { Chiudi 1 "Manca il parametro -Giorni (almeno 1) per l'azione proroga." }
        $Comando = @("strumenti\inviti.py", "--archivio", "postgres", "proroga", "--email", $Email, "--giorni", "$Giorni")
    }
    "nuovo-codice" { Richiedi $Email "Email"; $Comando = @("strumenti\inviti.py", "--archivio", "postgres", "nuovo-codice", "--email", $Email) }
    "libera-dispositivo" { Richiedi $Email "Email"; $Comando = @("strumenti\inviti.py", "--archivio", "postgres", "libera-dispositivo", "--email", $Email) }
    "segnalazioni" { Richiedi $Cartella "Cartella"; $Comando = @("strumenti\segnalazioni.py", "--archivio", "postgres", "scarica", "--cartella", $Cartella) }
    "registro" {
        $Comando = @("strumenti\registro.py", "--archivio", "postgres")
        if ($Utente -ne "") { $Comando += @("--utente", $Utente) }
        if ($Dal -ne "") { $Comando += @("--dal", $Dal) }
        if ($Al -ne "") { $Comando += @("--al", $Al) }
    }
    "copia" { Richiedi $Cartella "Cartella"; $Comando = @("strumenti\copia_dati.py", "esporta", "--cartella", $Cartella) }
    "verifica-copia" { Richiedi $File "File"; $Comando = @("strumenti\copia_dati.py", "verifica", "--file", $File) }
}

if ($Azione -ne "verifica-copia" -and [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($VariabileDsn))) {
    Chiudi 1 ("La variabile $VariabileDsn di questa finestra e' vuota. Scrivi prima, in questa finestra: " +
              '$env:' + $VariabileDsn + ' = "INCOLLA_QUI_LA_STRINGA_DI_NEON"' + " (pannello di Neon, Connect) e rilancia.")
}

$ErrorActionPreference = "Continue"
$Uscita = & python @Comando 2>&1
$Codice = $LASTEXITCODE
foreach ($Riga in $Uscita) {
    $Testo = "$Riga"
    if ($Testo.StartsWith("CODICE PERSONALE")) {
        # il codice si vede una volta sola e NON va su disco: solo sullo schermo
        Write-Host $Testo -ForegroundColor Yellow
        $Righe.Add("CODICE PERSONALE: (mostrato solo sullo schermo, non salvato in questo file)")
    } else {
        Write-Host $Testo
        $Righe.Add($Testo)
    }
}
if ($Codice -eq 0) { Chiudi 0 "" } else { Chiudi 1 "Il comando python e' finito con codice $Codice." }
