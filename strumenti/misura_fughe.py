"""Misura delle fughe F1...F12 di PROGETTO_PROTEZIONI_v01 §1.2, per profilo: che cosa porta via in un colpo un
utente appena entrato, senza rispondere a nulla. Avvia il server VERO (uvicorn su 127.0.0.1) con lo stato in una
cartella temporanea nuova, prova con HTTP vero, spegne e cancella tutto alla fine.

Uso (dalla radice del progetto, con l'ambiente virtuale attivo):
    python strumenti/misura_fughe.py --profilo alpha --porta 9263 --uscita misura_alpha.json
    python strumenti/misura_fughe.py --profilo beta  --porta 9263 --uscita misura_beta.json

--profilo alpha: config/piattaforma.json com'e' (si entra con il codice condiviso).
--profilo beta: con sopra config/profilo_beta.json; lo strumento crea un invito di prova in una tabella temporanea
  (mai quella vera) e prova sia come estraneo con il codice condiviso sia come tester invitato.
Il server usa un orologio che lo strumento sposta avanti fra una fase e l'altra (oltre le finestre dei limiti di
velocita'): cosi' ogni fuga si misura da sola, senza aspettare minuti veri. L'ultima fase e' la raffica di accessi.
Stampa una riga per fuga (APERTA / CHIUSA / nota) e scrive il JSON con i numeri. Codice d'uscita 0.
DISPOSITIVO-SEGNALAZIONI: ogni client della misura e' un «browser» con la sua coppia di chiavi (firma della sfida come
la shell, corso/dispositivo_chiavi.firma_di_prova: sostituto dichiarato di WebCrypto). Riga in piu' DISPOSITIVO: un
SECONDO browser con lo stesso invito e il codice giusto deve essere rifiutato (protezioni.dispositivo.modo = blocco)
senza chiudere la sessione del browser legato; in alpha entra (APERTA).
"""
from __future__ import annotations

import argparse
import copy
import json
import os
import secrets
import shutil
import sys
import tempfile
import threading
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RADICE))

import httpx  # noqa: E402
import uvicorn  # noqa: E402

from corso.app import crea_app  # noqa: E402
from corso.deposito import apri_deposito  # noqa: E402
from esercizi.collaudo.archivio_collaudo import config_archivio_collaudo, righe_del_registro  # noqa: E402
from corso.config import Config, carica_config  # noqa: E402
from corso.inviti import TabellaInviti  # noqa: E402
from corso.protezioni import PROFILI, PROFILO_BETA, config_di_profilo, variabile_segreto_filigrana  # noqa: E402
from corso.dispositivo import CAMPO_ACCESSO, CAMPO_FIRMA, CAMPO_PRONTO, CAMPO_SIGILLO, Dispositivi  # noqa: E402
from corso.dispositivo_segnalazioni_rotte import ROTTA_SFIDA  # noqa: E402
from corso.dispositivo_chiavi import firma_di_prova, nuova_coppia_di_prova  # noqa: E402

EMAIL_ESTRANEO = "chiunque@esempio.invalid"
EMAIL_TESTER = "tester.misura@esempio.invalid"
CHIAVI_SOLUZIONE = ("corretta", "perche", "spiegazione")


class Orologio:
    def __init__(self):
        self.scarto = timedelta(0)

    def __call__(self) -> datetime:
        return datetime.now(timezone.utc) + self.scarto

    def avanza(self, secondi: int) -> None:
        self.scarto += timedelta(seconds=secondi)


def ha_chiave(x, chiavi) -> bool:
    if isinstance(x, dict):
        return any(k in chiavi or ha_chiave(v, chiavi) for k, v in x.items())
    return isinstance(x, list) and any(ha_chiave(v, chiavi) for v in x)


def prepara_segreto_di_misura(cfg: Config) -> bool:
    """Profilo beta con la filigrana invisibile accesa (PROTEZIONI P5): il server pretende il segreto. Se la variabile
    d'ambiente manca, per la sola misura si genera un segreto casuale in memoria (mai su disco) e lo si dichiara
    nell'uscita (filigrana_invisibile.segreto_di_misura_generato). Restituisce True se l'ha generato."""
    variabile = variabile_segreto_filigrana(cfg)
    if not cfg.prendi("protezioni", "filigrana_invisibile", "attiva", tipo=bool) or os.environ.get(variabile):
        return False
    os.environ[variabile] = secrets.token_hex(cfg.prendi("protezioni", "filigrana_invisibile", "byte_minimi_segreto", tipo=int))
    return True


def main(argomenti: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--profilo", choices=PROFILI, required=True)
    ap.add_argument("--porta", type=int, required=True)
    ap.add_argument("--uscita", required=True)
    ap.add_argument("--raffica", type=int, required=True, help="accessi sbagliati di fila (prova dei limiti, F4)")
    a = ap.parse_args(argomenti)
    tmp = Path(tempfile.mkdtemp(prefix="misura_fughe_"))
    orologio = Orologio()
    base_cfg = carica_config()
    codice_condiviso = base_cfg.prendi("account", "codici_stub", tipo=list)[0]
    if a.profilo == PROFILO_BETA:
        dati = copy.deepcopy(config_di_profilo(base_cfg, PROFILO_BETA)._dati)
        dati["percorsi_file"]["inviti"] = str(tmp / "inviti" / "inviti.json")  # tabella di prova, mai quella vera
        # ONLINE-NEON: con le variabili del collaudo postgres l'archivio e' il Postgres LOCALE di prova (mai quello vero)
        cfg = config_archivio_collaudo(Config(dati, "config di misura [beta]"))
        segreto_generato = prepara_segreto_di_misura(cfg)
        deposito = apri_deposito(cfg)
        codice = TabellaInviti(cfg, orologio, crea_se_manca=True, deposito=deposito).aggiungi(EMAIL_TESTER, nda=date.today())[1]
        email = EMAIL_TESTER
    else:
        cfg, codice, email = base_cfg, codice_condiviso, EMAIL_ESTRANEO
        segreto_generato = False
        deposito = None
    app = crea_app(cfg, orologio=orologio, cartella_stato=tmp / "stato", cartella_esercizi=tmp / "esercizi",
                   deposito=deposito)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=a.porta, log_level="error"))
    filo = threading.Thread(target=server.run, daemon=True)
    filo.start()
    for _ in range(200):
        if server.started:
            break
        time.sleep(0.1)
    base = f"http://127.0.0.1:{a.porta}"
    nome_cookie = cfg.prendi("account", "nome_cookie", tipo=str)
    pausa = 2 * max(cfg.prendi("protezioni", "limiti", n, "finestra_secondi", tipo=int)
                    for n in ("richieste_per_utente", "richieste_per_ip", "accesso_per_ip"))
    R: dict = {"profilo": a.profilo, "limiti_attivi": cfg.prendi("protezioni", "limiti", "attivi"),
               "consegna_attiva": cfg.prendi("protezioni", "consegna", "attiva"),
               "filigrana_invisibile": {**app.state.filigrana_invisibile, "segreto_di_misura_generato": segreto_generato}}

    browser_tester = nuova_coppia_di_prova()  # DISPOSITIVO-SEGNALAZIONI: il browser di tutti i giorni del tester
    rifiuti: dict[str, str | None] = {}

    def entra(email: str, codice: str, coppia=browser_tester) -> tuple[int, httpx.Client, str]:
        c = httpx.Client(base_url=base, timeout=60)
        corpo = {"email": email, "codice": codice}
        sfida = c.get(ROTTA_SFIDA).json()
        if sfida.get("attivo"):
            corpo[CAMPO_ACCESSO] = {CAMPO_PRONTO: True, CAMPO_SIGILLO: coppia[1], "sfida": sfida["sfida"],
                                    CAMPO_FIRMA: firma_di_prova(coppia[0], Dispositivi.messaggio(sfida["prefisso"], email, sfida["sfida"]))}
        r = c.post("/api/accesso", json=corpo)
        rifiuti["ultimo"] = r.json().get("errore") if r.status_code != 200 else None
        intestazione = r.headers.get("set-cookie", "")
        if r.status_code == 200:
            # il cookie Secure non viaggia su http: qui lo si rimanda a mano, come farebbe il browser dietro HTTPS
            c = httpx.Client(base_url=base, timeout=60, headers={"cookie": f"{nome_cookie}={r.cookies.get(nome_cookie) or intestazione.split('=', 1)[1].split(';')[0]}"})
        return r.status_code, c, intestazione

    try:
        # F3: codice condiviso + email qualunque
        stato_estraneo, _, _ = entra(EMAIL_ESTRANEO, codice_condiviso)
        R["F3_accesso_codice_condiviso_email_qualunque"] = stato_estraneo
        orologio.avanza(pausa)
        stato, c, cookie = entra(email, codice)
        R["accesso_utente_di_prova"] = stato
        R["F9_cookie_secure"] = "secure" in cookie.lower()
        # F9: secondo accesso con la stessa email dallo stesso browser legato (un'altra finestra): la sessione unica
        _, c2, _ = entra(email, codice)
        R["F9_due_dispositivi"] = [c.get("/api/stato?lingua=it").status_code, c2.get("/api/stato?lingua=it").status_code]
        # DISPOSITIVO-SEGNALAZIONI: un SECONDO browser (altra coppia di chiavi) con lo stesso invito e il codice giusto
        orologio.avanza(pausa)
        stato_altro, c3, _ = entra(email, codice, coppia=nuova_coppia_di_prova())
        R["DISPOSITIVO_secondo_browser"] = {"accesso": stato_altro, "errore": rifiuti["ultimo"],
                                            "sessione_secondo_browser": c3.get("/api/stato?lingua=it").status_code,
                                            "sessione_browser_legato": c2.get("/api/stato?lingua=it").status_code,
                                            "modo": cfg.prendi("protezioni", "dispositivo", "modo")}
        R["F9_sessioni_persistenti"] = cfg.prendi("account", "persistenza_sessioni")
        c = c2
        orologio.avanza(pausa)
        # mappa del livello 1 e stato dell'Officina (F2)
        mappa = c.get("/api/percorso?lingua=it").json()
        pids = [s["pillola"] for an in mappa["anelli"] for s in an["spicchi"]]
        R["F2_assumi_superato"] = c.post(f"/api/spicchi/{pids[0]}/assumi_superato").status_code
        R["F2_officina_percorso"] = c.get("/api/officina/percorso?lingua=it").status_code
        R["F10_rapporto"] = c.get("/api/rapporto").status_code
        # F1: riepilogo di spicchi mai iniziati
        orologio.avanza(pausa)
        riepiloghi = [c.get(f"/api/spicchi/{p}/riepilogo?lingua=it") for p in pids]
        R["F1_riepiloghi_aperti"] = sum(r.status_code == 200 for r in riepiloghi)
        R["F1_domande_visibili"] = sum(len(r.json().get("voci", [])) for r in riepiloghi if r.status_code == 200)
        # F6 (prima delle pillole): animazioni senza aver ricevuto nessuna pillola
        componenti_l1 = sorted({l.componente for l in app.state.catalogo.tutte_le_lezioni()})
        componenti_l2 = sorted({l.componente for l in app.state.catalogo_officina.tutte_le_lezioni()} - set(componenti_l1))
        animazioni = {}
        for nome, elenco in (("livello1", componenti_l1), ("officina", componenti_l2)):
            orologio.avanza(pausa)
            animazioni[nome] = {"moduli": len(elenco),
                                "scaricati": sum(c.get(f"/protetto/animazioni/{n}.js").status_code == 200 for n in elenco)}
        R["F6_animazioni_senza_pillole"] = animazioni
        # F7 (prima delle pillole): schede degli esercizi
        orologio.avanza(pausa)
        numeri = [e["numero"] for e in c.get("/api/esercizi?lingua=it").json()["esercizi"]]
        R["F7_schede_esercizi_livello1"] = {"esercizi": len(numeri), "scaricate": sum(
            c.get(f"/api/esercizi/{n}?lingua=it").status_code == 200 for n in numeri)}
        numeri_l2 = sorted(app.state.esercizi_officina.esercizi)
        R["F7_schede_esercizi_officina"] = {"esercizi": len(numeri_l2), "scaricate": sum(
            c.get(f"/api/officina/esercizi/{n}?lingua=it").status_code == 200 for n in numeri_l2)}
        # F5: pillole in blocco
        orologio.avanza(pausa)
        stati, byte, soluzioni = {}, 0, 0
        for p in pids:
            r = c.get(f"/api/pillole/{p}?lingua=it")
            stati[r.status_code] = stati.get(r.status_code, 0) + 1
            if r.status_code == 200:
                byte += len(r.content)
                lezione = r.json().get("lezione") or {}
                soluzioni += ha_chiave(lezione.get("scenario"), CHIAVI_SOLUZIONE)
        R["F5_pillole_livello1"] = {"in_mappa": len(pids), "stati": stati, "byte": byte}
        R["F11_lezioni_con_soluzione_delle_attivita"] = soluzioni
        orologio.avanza(pausa)
        if R["F2_officina_percorso"] == 200:
            pids2 = [s["pillola"] for an in c.get("/api/officina/percorso?lingua=it").json()["anelli"] for s in an["spicchi"]]
            stati2 = {}
            for p in pids2:
                s = c.get(f"/api/officina/pillole/{p}?lingua=it").status_code
                stati2[s] = stati2.get(s, 0) + 1
            R["F5_pillole_officina"] = {"in_mappa": len(pids2), "stati": stati2}
        # F6 (dopo le pillole): solo quelle ricevute?
        orologio.avanza(pausa)
        R["F6_animazioni_dopo_le_pillole"] = sum(c.get(f"/protetto/animazioni/{n}.js").status_code == 200 for n in componenti_l1)
        # PROTEZIONI P6, solo beta: Officina dopo il Livello 1. Il cancello si apre come dopo un livello 1 completato
        # (stato dello studente, senza rispondere a centinaia di domande) e si va al giorno dopo, con la quota libera:
        # quante pillole, animazioni e schede dell'Officina escono in un colpo? (in alpha l'Officina e' gia' misurata sopra)
        if a.profilo == PROFILO_BETA:
            motore = app.state.motore
            st = motore.stato(email)
            st.percorsi_completati = 1
            motore.archivio.salva(st)
            orologio.avanza(cfg.prendi("protezioni", "consegna", "finestra_ore", tipo=int) * 3600 + pausa)
            _, c, _ = entra(email, codice)  # la sessione del giorno prima e' scaduta
            blocco = cfg.prendi("protezioni", "limiti", "richieste_per_utente", "massimo", tipo=int) // 2
            fatte = 0

            def conta(url: str) -> int:
                nonlocal fatte
                fatte += 1
                if fatte % blocco == 0:
                    orologio.avanza(pausa)  # sotto il limite per persona: si misura la consegna, non i 429 dei limiti
                return c.get(url).status_code

            percorso2 = c.get("/api/officina/percorso?lingua=it")
            pids2 = [s["pillola"] for an in percorso2.json()["anelli"] for s in an["spicchi"]] if percorso2.status_code == 200 else []
            stati3: dict = {}
            for p in pids2:
                s = conta(f"/api/officina/pillole/{p}?lingua=it")
                stati3[s] = stati3.get(s, 0) + 1
            R["F5_officina_dopo_livello1"] = {
                "percorso": percorso2.status_code, "in_mappa": len(pids2), "stati": stati3,
                "animazioni": {"moduli": len(componenti_l2), "scaricati": sum(conta(f"/protetto/animazioni/{n}.js") == 200 for n in componenti_l2)},
                "schede_esercizi": {"esercizi": len(numeri_l2), "scaricate": sum(conta(f"/api/officina/esercizi/{n}?lingua=it") == 200 for n in numeri_l2)}}
        # F4: raffica di accessi sbagliati (ultima: lascia l'indirizzo bloccato)
        orologio.avanza(pausa)
        anonimo = httpx.Client(base_url=base, timeout=60)
        raffica, t0 = {}, time.time()
        for i in range(a.raffica):
            s = anonimo.post("/api/accesso", json={"email": f"x{i}@esempio.invalid", "codice": f"SBAGLIATO-{i}"}).status_code
            raffica[s] = raffica.get(s, 0) + 1
        R["F4_raffica_accessi_sbagliati"] = {"tentativi": a.raffica, "stati": raffica, "secondi": round(time.time() - t0, 2)}
        # F12: registro degli accessi (dopo la raffica, cosi' contiene anche i limiti superati): quante righe, quali
        # eventi, e la prova che nessuna riga contiene un'email o l'indirizzo intero della connessione (127.0.0.1)
        R["F12_registro_attivo_in_config"] = cfg.prendi("protezioni", "registro", "attivo")
        righe_testo = righe_del_registro(app)  # dall'archivio in uso (file o database di prova)
        testo = "".join(r + "\n" for r in righe_testo)
        righe = [json.loads(r) for r in righe_testo]
        eventi: dict = {}
        for r in righe:
            eventi[r["evento"]] = eventi.get(r["evento"], 0) + 1
        R["F12_file_di_registro"] = len(app.state.registro.righe.giorni())
        R["F12_righe_di_registro"] = len(righe)
        R["F12_eventi"] = eventi
        R["F12_email_nel_registro"] = testo.count("@")
        R["F12_indirizzi_interi_nel_registro"] = testo.count("127.0.0.1")
        R["F12_utenti_distinti"] = len({r["utente"] for r in righe if r["utente"]})
    finally:
        server.should_exit = True
        filo.join(timeout=10)
        for nome in ("esercizi", "esercizi_officina"):
            if getattr(app.state, nome, None) is not None:
                app.state.esercizi.chiudi() if nome == "esercizi" else app.state.esercizi_officina.chiudi()
        shutil.rmtree(tmp, ignore_errors=True)

    quota = cfg.prendi("protezioni", "consegna", "pillole_nuove", tipo=int)
    serviti = R["F5_pillole_livello1"]["stati"].get(200, 0) + R.get("F5_pillole_officina", {}).get("stati", {}).get(200, 0)
    an = R["F6_animazioni_senza_pillole"]
    off = R.get("F5_officina_dopo_livello1")  # solo beta (P6)
    serviti_off = off["stati"].get(200, 0) if off else 0
    nota_off = (f"; Officina dopo il livello 1 (giorno dopo): pillole {serviti_off}/{off['in_mappa']}, animazioni "
                f"{off['animazioni']['scaricati']}/{off['animazioni']['moduli']}, schede esercizi "
                f"{off['schede_esercizi']['scaricate']}/{off['schede_esercizi']['esercizi']}") if off else ""
    off_ok = not off or (off["percorso"] == 200 and serviti_off <= quota and off["animazioni"]["scaricati"] <= serviti_off)
    esiti = {
        "F1": ("APERTA" if R["F1_riepiloghi_aperti"] else "CHIUSA", f"riepiloghi di spicchi mai iniziati: {R['F1_riepiloghi_aperti']} ({R['F1_domande_visibili']} domande)"),
        "F2": ("APERTA" if 200 in (R["F2_assumi_superato"], R["F2_officina_percorso"]) else "CHIUSA", f"assumi_superato {R['F2_assumi_superato']}, Officina a utente nuovo {R['F2_officina_percorso']}"),
        "F3": ("APERTA" if stato_estraneo == 200 else "CHIUSA", f"codice condiviso + email qualunque: {stato_estraneo}"),
        "F4": ("CHIUSA" if 429 in R["F4_raffica_accessi_sbagliati"]["stati"] else "APERTA", f"raffica: {R['F4_raffica_accessi_sbagliati']['stati']}"),
        "F5": ("CHIUSA" if R["consegna_attiva"] and serviti <= quota and off_ok else "APERTA", f"pillole scaricate in un colpo: {serviti} (quota {quota}, consegna attiva: {R['consegna_attiva']}){nota_off}"),
        "F6": ("CHIUSA" if an["livello1"]["scaricati"] + an["officina"]["scaricati"] == 0 and off_ok else "APERTA", f"animazioni senza pillole: L1 {an['livello1']['scaricati']}/{an['livello1']['moduli']}, Officina {an['officina']['scaricati']}/{an['officina']['moduli']}; dopo le pillole: {R['F6_animazioni_dopo_le_pillole']}"),
        "F7": ("CHIUSA" if R["F7_schede_esercizi_livello1"]["scaricate"] + R["F7_schede_esercizi_officina"]["scaricate"] == 0 else "APERTA", f"schede esercizi a utente nuovo: L1 {R['F7_schede_esercizi_livello1']['scaricate']}/{R['F7_schede_esercizi_livello1']['esercizi']}, Officina {R['F7_schede_esercizi_officina']['scaricate']}/{R['F7_schede_esercizi_officina']['esercizi']}"),
        "F8": ("FUORI DAL SERVER", "repo GitHub dello studente: non si misura qui (decisione di France, progetto §4 punto 7)"),
        "F9": ("CHIUSA" if R["F9_due_dispositivi"] == [401, 200] and R["F9_cookie_secure"] and R["F9_sessioni_persistenti"] else "APERTA", f"due dispositivi {R['F9_due_dispositivi']}, cookie Secure {R['F9_cookie_secure']}, sessioni persistenti {R['F9_sessioni_persistenti']}"),
        "F10": ("APERTA" if R["F10_rapporto"] == 200 else "CHIUSA", f"/api/rapporto: {R['F10_rapporto']}"),
        "F11": ("APERTA (voluta)", f"lezioni servite con la soluzione delle attivita' interne: {R['F11_lezioni_con_soluzione_delle_attivita']} (non sono le domande valutate)"),
        "DISPOSITIVO": ("CHIUSA" if R["DISPOSITIVO_secondo_browser"]["accesso"] == 401
                        # MESSAGGI-SEGNALA: al browser arriva il codice neutro di config, nel registro l'evento vero
                        and R["DISPOSITIVO_secondo_browser"]["errore"] == cfg.prendi("protezioni", "dispositivo", "risposta_pubblica", "codice", tipo=str)
                        and "dispositivo_rifiutato" in R.get("F12_eventi", [])
                        and R["DISPOSITIVO_secondo_browser"]["sessione_browser_legato"] == 200 else "APERTA",
                        f"secondo browser con lo stesso invito e il codice giusto: {R['DISPOSITIVO_secondo_browser']}"),
        "F12": ("CHIUSA" if R["F12_righe_di_registro"] and not R["F12_email_nel_registro"] and not R["F12_indirizzi_interi_nel_registro"] else "APERTA",
                f"registro attivo in config: {R['F12_registro_attivo_in_config']}, file {R['F12_file_di_registro']}, righe {R['F12_righe_di_registro']}, "
                f"eventi {R['F12_eventi']}, email nel registro {R['F12_email_nel_registro']}, indirizzi interi {R['F12_indirizzi_interi_nel_registro']}"),
    }
    R["esiti"] = {k: {"esito": e, "misura": m} for k, (e, m) in esiti.items()}
    Path(a.uscita).parent.mkdir(parents=True, exist_ok=True)
    Path(a.uscita).write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Profilo {a.profilo}")
    for k, (e, m) in esiti.items():
        print(f"{k:4} {e:18} {m}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
