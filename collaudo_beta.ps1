# Collaudo del profilo BETA (protezioni) della piattaforma del corso (Windows PowerShell). PROTEZIONI P6.
# Uso, da qualunque cartella:
#   powershell -ExecutionPolicy Bypass -File C:\Claude_desktop\Game_Development\Corso_Agenti_Web\collaudo_beta.ps1
# Cosa fa (tutto in locale, su 127.0.0.1, con dati temporanei cancellati alla fine; inviti e registro veri NON toccati):
#   1. attiva l'ambiente virtuale .venv del progetto (lo crea collaudo.ps1: se manca si ferma e lo dice)
#   2. lancia strumenti\collaudo_beta.py: misura delle fughe in profilo beta, flusso del tester nel browser simulato
#      (serve Node e jsdom: se mancano il passo e' saltato e lo dice la riga AVVISI), prove pytest delle protezioni
#   3. scrive tutto in collaudo_beta_esito.txt (radice del progetto): da passare a Claude se qualcosa e' rosso
# Codice d'uscita: 0 = verde (anche con AVVISI), 1 = rosso.
$ErrorActionPreference = "Stop"
$Radice = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Radice
$env:PYTHONUTF8 = "1"
$Attiva = Join-Path $Radice ".venv\Scripts\Activate.ps1"
$Esito = Join-Path $Radice "collaudo_beta_esito.txt"
if (-not (Test-Path $Attiva)) {
    Write-Host "Manca l'ambiente virtuale $Attiva : lancia prima collaudo.ps1 (lo crea e installa le dipendenze)." -ForegroundColor Red
    exit 1
}
. $Attiva
# jsdom per il flusso nel browser simulato: cartella in $env:JSDOM_DIR oppure node_modules\jsdom nella radice
# (npm install --no-save jsdom); se non c'e' il passo viene saltato e lo dice la riga AVVISI
$ErrorActionPreference = "Continue"
python strumenti\collaudo_beta.py
$Codice = $LASTEXITCODE
Write-Host ""
Write-Host "Risultati scritti in: $Esito"
if ($Codice -eq 0) {
    Write-Host "COLLAUDO BETA VERDE (leggi l'eventuale riga AVVISI)." -ForegroundColor Green
} else {
    Write-Host "COLLAUDO BETA ROSSO: passa collaudo_beta_esito.txt a Claude." -ForegroundColor Red
}
exit $Codice
