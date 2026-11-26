<#
.SYNOPSIS
Allinea il documento benchmark a dati\corso_v1.json in un solo comando (V4 BENCHMARK-AUTO, 23/11/2026).

.DESCRIPTION
Senza -Applica fa solo la PROVA: controlla ogni testo e conta le sostituzioni, non scrive niente nel documento.
Con -Applica: prova -> se verde applica (copia di sicurezza del documento accanto al file) -> estrazione di controllo
(estrai_corso su un file temporaneo, confronto con dati\corso_v1.json e dati\knowledge_graph.json) -> prove pytest
di riproducibilita' sul documento allineato (test_estrazione, test_allinea_documento_benchmark).
Scrive tutto l'esito in un file txt accanto al documento (il percorso viene stampato) e chiude con una riga
"ESITO: ..." (OK = verde, codice d'uscita 0; ERRORE = rosso, codice d'uscita 1).
Python: quello del venv del progetto, ricavato dalla cartella di questo script (..\.venv\Scripts\python.exe).

.PARAMETER Documento
Percorso del documento benchmark.

.PARAMETER Applica
Scrive davvero nel documento (dopo una prova verde).

.PARAMETER Ritocchi
File dei ritocchi del documento (preparato da strumenti\prepara_ritocchi_documento.py). Di default quello del cantiere
BENCHMARK TRENTA (25/11/2026): ritocchi_v5\ritocchi_documento_v5.json accanto a questo script, che comprende anche
i testi del V4 (commit base 4027e7a).
#>
[CmdletBinding()]
param(
    [string]$Documento = 'F:\A\CD\Game_Development\000_PROGETTO\CORSO_BENCHMARK_STRUTTURA.md',
    [string]$Ritocchi = '',
    [switch]$Applica
)

# Windows PowerShell 5.1 con [CmdletBinding()] lascia $PSScriptRoot vuoto dentro param(): il default si calcola qui.
if (-not $Ritocchi) { $Ritocchi = Join-Path $PSScriptRoot 'ritocchi_v5\ritocchi_documento_v5.json' }

$ErrorActionPreference = 'Continue'  # i messaggi di Python su stderr non devono interrompere: conta il codice d'uscita
$env:PYTHONIOENCODING = 'utf-8'
$env:PYTHONUTF8 = '1'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Radice = Split-Path -Parent $PSScriptRoot
$Python = Join-Path $Radice '.venv\Scripts\python.exe'
$Strumento = Join-Path $PSScriptRoot 'allinea_documento_benchmark.py'
$Ora = Get-Date -Format 'yyyyMMdd-HHmmss'
$CartellaDocumento = Split-Path -Parent $Documento
if (-not $CartellaDocumento) { $CartellaDocumento = (Get-Location).Path }
$FileEsito = Join-Path $CartellaDocumento ('allinea_benchmark_esito_' + $Ora + '.txt')
$CorsoEstratto = Join-Path ([System.IO.Path]::GetTempPath()) ('corso_estratto_' + $Ora + '.json')
$Registro = New-Object System.Collections.Generic.List[string]

function Scrivi([string]$Riga) {
    $Registro.Add($Riga)
    Write-Host $Riga
}

function Chiudi([string]$Esito, [int]$Codice) {
    Scrivi $Esito
    try {
        [System.IO.File]::WriteAllLines($FileEsito, $Registro, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host ('File con l''esito: ' + $FileEsito)
    } catch {
        Write-Host ('ATTENZIONE: non riesco a scrivere ' + $FileEsito + ': ' + $_.Exception.Message)
    }
    Write-Host $Esito
    exit $Codice
}

function Passo([string]$Titolo, [string[]]$Argomenti) {
    Scrivi ''
    Scrivi ('=== ' + $Titolo + ' ===')
    $uscita = & $Python $Strumento @Argomenti 2>&1 | ForEach-Object { "$_" }
    $codice = $LASTEXITCODE
    foreach ($r in $uscita) { Scrivi $r }
    $ultima = ''
    if ($uscita) { $ultima = @($uscita)[-1] }
    return @{ Codice = $codice; Ultima = $ultima }
}

Scrivi ('allinea_benchmark.ps1 - ' + (Get-Date -Format 'dd/MM/yyyy HH:mm:ss'))
Scrivi ('Documento: ' + $Documento)
Scrivi ('Ritocchi:  ' + $Ritocchi)
Scrivi ('Python:    ' + $Python)
Scrivi ('Modalita'': ' + $(if ($Applica) { 'APPLICA (prova, applicazione, estrazione di controllo)' } else { 'PROVA (non scrive nel documento)' }))

foreach ($f in @($Python, $Strumento, $Ritocchi, $Documento)) {
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) {
        Chiudi ('ESITO: ERRORE fase=controlli file_mancante=' + $f) 1
    }
}

$prova = Passo 'PROVA (nessuna scrittura)' @('--documento', $Documento, '--ritocchi', $Ritocchi, '--prova')
if ($prova.Codice -ne 0 -or $prova.Ultima -notmatch '^ESITO: OK prova=si sostituzioni=(\d+) gia_presenti=(\d+)$') {
    Chiudi ('ESITO: ERRORE fase=prova (documento non toccato) ' + $prova.Ultima) 1
}
$sostituzioni = $Matches[1]
$giaPresenti = $Matches[2]

if (-not $Applica) {
    Scrivi ''
    Scrivi 'Prova verde. Per scrivere davvero rilanciare lo stesso comando con -Applica.'
    Chiudi ('ESITO: OK fase=prova sostituzioni=' + $sostituzioni + ' gia_presenti=' + $giaPresenti) 0
}

$esitoApplica = Passo 'APPLICAZIONE' @('--documento', $Documento, '--ritocchi', $Ritocchi)
if ($esitoApplica.Codice -ne 0 -or $esitoApplica.Ultima -notmatch '^ESITO: OK prova=no sostituzioni=(\d+) gia_presenti=(\d+)$') {
    Chiudi ('ESITO: ERRORE fase=applica ' + $esitoApplica.Ultima) 1
}
$sostituzioni = $Matches[1]
$giaPresenti = $Matches[2]

$verifica = Passo 'ESTRAZIONE DI CONTROLLO (estrai_corso su file temporaneo, confronto con dati\corso_v1.json)' @('--documento', $Documento, '--verifica', '--ritocchi', $Ritocchi, '--uscita', $CorsoEstratto)
if ($verifica.Codice -ne 0 -or $verifica.Ultima -notmatch '^ESITO: OK verifica=identico voci_presenti=(\d+) altri_testi_diversi=(\d+)$') {
    Chiudi ('ESITO: ERRORE fase=verifica sostituzioni=' + $sostituzioni + ' ' + $verifica.Ultima) 1
}
$vociPresenti = $Matches[1]
$altri = $Matches[2]
Remove-Item -LiteralPath $CorsoEstratto -ErrorAction SilentlyContinue

# Prova di riproducibilita' dell'estrazione con il documento appena allineato (prima era un comando a parte).
Scrivi ''
Scrivi '=== PROVE PYTEST SUL DOCUMENTO ALLINEATO (test_estrazione, test_allinea_documento_benchmark) ==='
$env:CORSO_BENCHMARK_MD = $Documento
$prove = @((Join-Path $Radice 'tests\test_estrazione.py'), (Join-Path $Radice 'tests\test_allinea_documento_benchmark.py'))
Push-Location -LiteralPath $Radice  # pytest trova configurazione e pacchetti del corso dalla radice del progetto
$uscitaPytest = & $Python -m pytest @prove -o addopts= -q -rs 2>&1 | ForEach-Object { "$_" }
$codicePytest = $LASTEXITCODE
Pop-Location
foreach ($r in $uscitaPytest) { Scrivi $r }
if ($codicePytest -ne 0) {
    Chiudi ('ESITO: ERRORE fase=pytest (documento gia'' allineato, copia di sicurezza accanto) codice=' + $codicePytest) 1
}

Chiudi ('ESITO: OK fase=applica sostituzioni=' + $sostituzioni + ' gia_presenti=' + $giaPresenti + ' verifica=identico voci_presenti=' + $vociPresenti + ' altri_testi_diversi=' + $altri + ' pytest=verde') 0
