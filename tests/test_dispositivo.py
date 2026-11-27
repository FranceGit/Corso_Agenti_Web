"""Legame dell'invito al browser (DISPOSITIVO-SEGNALAZIONI, corso/dispositivo.py e corso/dispositivo_chiavi.py).

Ogni ClientBeta (tests/protezioni_aiuti.py) e' un browser con la sua coppia di chiavi: firma la sfida come la shell,
con corso/dispositivo_chiavi.firma_di_prova (sostituto dichiarato di WebCrypto; le firme vere di WebCrypto le provano
il browser simulato con il crypto di Node, esercizi/collaudo/flusso_beta.mjs, e Chrome vero).
"""
from __future__ import annotations

import json
from datetime import timedelta
from pathlib import Path

import pytest

from corso.config import Config
from corso.deposito import SPAZIO_DISPOSITIVI, DepositoFile
from corso.dispositivo import CAMPO_ACCESSO, CAMPO_FIRMA, CAMPO_SIGILLO, Dispositivi, ProvaDispositivo, cartella_dispositivi
from corso.dispositivo_segnalazioni_rotte import ROTTA_SFIDA
from corso.dispositivo_chiavi import (
    ErroreChiave, b64u_codifica, b64u_decodifica, chiave_pubblica_di, firma_di_prova, impronta_chiave, leggi_chiave,
    nuova_coppia_di_prova, verifica,
)
from corso.errori import ErroreAccesso, ErroreConfigurazione, ErroreDati
from corso.inviti import TabellaInviti
from corso.protezioni import modo_dispositivo_del_profilo, verifica_avvio
from strumenti import inviti as strumento_inviti
from tests.protezioni_aiuti import (
    ALTRA_BETA, EMAIL_BETA, NDA, ClientBeta, app_beta, config_beta, config_beta_inviti, entra, invita,
)

# MESSAGGI-SEGNALA: al browser i due rifiuti del legame arrivano con il codice neutro di config (uguale per i due casi);
# il registro tiene il codice vero (dispositivo_rifiutato / dispositivo_non_supportato)
PUBBLICO = json.loads((Path(__file__).resolve().parents[1] / "config" / "piattaforma.json").read_text(encoding="utf-8"))[
    "protezioni"]["dispositivo"]["risposta_pubblica"]["codice"]

# RFC 6979, appendice A.2.5 (P-256, SHA-256, messaggio "sample"): vettore noto e pubblico
X_RFC = 0xC9AFA9D845BA75166B5C215767B1D6934E50C3DB36E89B127B8A622B120F6721
UX_RFC = "60FED4BA255A9D31C961EB74C6356D68C049B8923B61FA6CE669622E60F29FB6"
UY_RFC = "7903FE1008B8BC99A41AE9E95628BC64F2F1B20C2D7E9F5177A3C294D4462299"
K_RFC = 0xA6E3C57DD01ABE90086538398355DD4C3B17AA873382B0F24D6129493D8AAD60
R_RFC = "EFD48B2AACB6A8FD1140DD9CD45E81D69D2C877B56AAF991C34D0EA84EAF3716"
S_RFC = "F7CB1C942D657C41D436C7A1B6E29F65F3E900DBB9AFF4064DC4AB2F843ACDA8"


def righe(app) -> list[dict]:
    reg = app.state.registro
    return [json.loads(r) for g in reg.righe.giorni() for r in reg.righe.righe(g)]


def id_di(cfg, orologio, email: str = EMAIL_BETA) -> str:
    return next(i.id for i in TabellaInviti(cfg, orologio).elenco() if i.email == email)


# ------------------------------------------------------------ aritmetica della firma

def test_vettore_noto_rfc6979():
    pubblica = chiave_pubblica_di(X_RFC)
    grezzi = b64u_decodifica(pubblica)
    assert grezzi[0] == 4 and grezzi[1:33].hex().upper() == UX_RFC and grezzi[33:].hex().upper() == UY_RFC
    firma = firma_di_prova(X_RFC, b"sample", k=K_RFC)
    rs = b64u_decodifica(firma)
    assert rs[:32].hex().upper() == R_RFC and rs[32:].hex().upper() == S_RFC
    assert verifica(pubblica, b"sample", firma)
    assert not verifica(pubblica, b"samplf", firma)  # un byte diverso nel messaggio
    altra = nuova_coppia_di_prova()[1]
    assert not verifica(altra, b"sample", firma)  # firma valida, ma di un'altra chiave
    assert leggi_chiave(pubblica)[0] == int(UX_RFC, 16)
    assert len(impronta_chiave(pubblica, 12)) == 12 and impronta_chiave(pubblica, 12) not in pubblica


def test_chiavi_e_firme_malformate():
    pubblica = chiave_pubblica_di(X_RFC)
    grezzi = b64u_decodifica(pubblica)
    for cattiva, motivo in ((b64u_codifica(grezzi[:-1]), "65 byte"), (b64u_codifica(b"\x02" + grezzi[1:]), "non compressa"),
                            (b64u_codifica(b"\x04" + b"\xff" * 64), "fuori dal campo"),
                            (b64u_codifica(b"\x04" + (1).to_bytes(32, "big") * 2), "non sta sulla curva"),
                            ("", "vuota"), ("abc$", "alfabeto"), ("A", "decodificabile")):
        with pytest.raises(ErroreChiave, match=motivo):
            leggi_chiave(cattiva)
    with pytest.raises(ErroreChiave, match="64 byte"):
        verifica(pubblica, b"x", b64u_codifica(b"\x01" * 63))
    assert not verifica(pubblica, b"x", b64u_codifica(b"\x00" * 64))  # r = s = 0: mai valida
    assert b64u_decodifica(b64u_codifica(b"\x01\x02") + "==") == b"\x01\x02"  # riempimento tollerato


# ------------------------------------------------------------ il server beta

@pytest.fixture
def senza_controllo_profilo(monkeypatch):
    """Le prove che cambiano il modo del legame su crea_app: il controllo d'avvio lo pretende uguale al profilo."""
    import corso.app
    monkeypatch.setattr(corso.app, "verifica_avvio", lambda cfg: "beta")


def test_primo_accesso_lega_il_browser_e_un_altro_browser_e_rifiutato(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    io = id_di(cfg, orologio)
    tester = entra(app, EMAIL_BETA, codice)
    documento = app.state.dispositivi.contenitore.leggi(f"{io}.json")
    assert tester.coppia[1] in documento and EMAIL_BETA not in documento and "@" not in documento
    # ricarica / nuovo accesso dallo STESSO browser: entra (stessa chiave, sfida nuova)
    stesso = entra(app, EMAIL_BETA, codice, chiave=tester.coppia)
    assert stesso.get("/api/stato?lingua=it").status_code == 200
    # un altro browser con email e codice giusti: rifiutato con il motivo per il tester; la sessione legata resta aperta
    altro = ClientBeta(app)
    r = altro.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice})
    assert r.status_code == 401 and r.json()["errore"] == PUBBLICO
    assert altro.get("/api/stato?lingua=it").status_code == 401
    assert stesso.get("/api/stato?lingua=it").status_code == 200  # nessuna «sessione sostituita»
    # codice sbagliato da un altro browser: il rifiuto di sempre (non si scopre nulla del legame)
    r = altro.post("/api/accesso", json={"email": EMAIL_BETA, "codice": "SBAGLIATO00"})
    assert r.json()["errore"] == "accesso_negato"
    eventi = [(x["evento"], x["oggetto"], x["utente"]) for x in righe(app)]
    assert ("dispositivo_registrato", "registrato", io) in eventi
    assert ("dispositivo_rifiutato", "dispositivo_rifiutato", io) in eventi
    assert "@" not in json.dumps(righe(app)) and tester.coppia[1] not in json.dumps(righe(app))  # mai la chiave nel registro
    app.state.esercizi.chiudi()


def test_browser_senza_chiavi_e_prove_mancanti(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    senza = ClientBeta(app, dispositivo=False)
    r = senza.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice})
    assert r.status_code == 401 and r.json()["errore"] == PUBBLICO
    r = ClientBeta(app).post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: None})
    assert r.json()["errore"] == PUBBLICO  # shell vecchia o client a mano: nessuna prova
    # nel registro resta il fatto vero (per France): rifiuto per browser senza chiave
    assert ("dispositivo_rifiutato", "dispositivo_non_supportato") in [(x["evento"], x["oggetto"]) for x in righe(app)]
    app.state.esercizi.chiudi()
    # senza_chiavi = ammetti: entra senza legame, con l'evento
    app2, cfg2, codice2 = app_beta(dati_config, tmp_path / "due", orologio, **{"protezioni.dispositivo.senza_chiavi": "ammetti"})
    c = ClientBeta(app2, dispositivo=False)
    assert c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice2}).status_code == 200
    assert ("dispositivo_diverso", "senza_chiavi") in [(x["evento"], x["oggetto"]) for x in righe(app2)]
    assert app2.state.dispositivi.chiavi(id_di(cfg2, orologio)) == []
    app2.state.esercizi.chiudi()


def test_sfida_una_volta_sola_scadenza_firma_per_altra_email(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio)
    codice_b = invita(cfg, orologio, ALTRA_BETA)
    c = ClientBeta(app)
    prova = c.prova_dispositivo(EMAIL_BETA)
    assert c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: prova}).status_code == 200
    # la stessa firma rimandata (sfida gia' usata): rifiutata
    r = c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: prova})
    assert r.status_code == 401 and r.json()["errore"] == "avvio_sfida_scaduta"
    # sfida scaduta
    prova = c.prova_dispositivo(EMAIL_BETA)
    orologio.ora += timedelta(seconds=cfg.prendi("protezioni", "dispositivo", "secondi_validita_sfida") + 1)
    assert c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: prova}).json()["errore"] \
        == "avvio_sfida_scaduta"
    # firma fatta per un'altra email: non vale per questa (il browser di B prova a usarla per A)
    b = ClientBeta(app)
    prova_b = b.prova_dispositivo(ALTRA_BETA)
    r = b.post("/api/accesso", json={"email": ALTRA_BETA, "codice": codice_b,
                                     CAMPO_ACCESSO: {**c.prova_dispositivo(EMAIL_BETA), "sfida": prova_b["sfida"]}})
    assert r.json()["errore"] == PUBBLICO
    # campi troppo lunghi o firma mancante: rifiuto senza calcoli
    lunga = {**b.prova_dispositivo(ALTRA_BETA), CAMPO_FIRMA: "A" * 1000}
    assert b.post("/api/accesso", json={"email": ALTRA_BETA, "codice": codice_b, CAMPO_ACCESSO: lunga}).json()["errore"] \
        == PUBBLICO
    senza_firma = {**b.prova_dispositivo(ALTRA_BETA), CAMPO_FIRMA: None}
    assert b.post("/api/accesso", json={"email": ALTRA_BETA, "codice": codice_b, CAMPO_ACCESSO: senza_firma}).json()["errore"] \
        == PUBBLICO
    rotta = {**b.prova_dispositivo(ALTRA_BETA), CAMPO_SIGILLO: "A" * 87}  # non e' un punto della curva
    assert b.post("/api/accesso", json={"email": ALTRA_BETA, "codice": codice_b, CAMPO_ACCESSO: rotta}).json()["errore"] \
        == PUBBLICO
    app.state.esercizi.chiudi()


def test_solo_registro_entra_e_lascia_traccia(dati_config, tmp_path, orologio, senza_controllo_profilo):
    # il controllo d'avvio in beta pretende il modo del profilo (blocco): qui solo_registro si prova senza quel controllo
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"protezioni.dispositivo.modo": "solo_registro"})
    primo = entra(app, EMAIL_BETA, codice)
    secondo = entra(app, EMAIL_BETA, codice)  # altro browser: entra comunque
    assert secondo.get("/api/stato?lingua=it").status_code == 200
    c = ClientBeta(app)
    prova = c.prova_dispositivo(EMAIL_BETA)
    c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: prova})
    assert c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: prova}).status_code == 200
    motivi = [x["oggetto"] for x in righe(app) if x["evento"] == "dispositivo_diverso"]
    assert "altro_browser" in motivi and "sfida_scaduta" in motivi
    assert primo.coppia[1] in app.state.dispositivi.contenitore.leggi(f"{id_di(cfg, orologio)}.json")
    app.state.esercizi.chiudi()


def test_spento_nessun_controllo(dati_config, tmp_path, orologio, senza_controllo_profilo):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"protezioni.dispositivo.modo": "spento"})
    c = ClientBeta(app)
    assert c.get(ROTTA_SFIDA).json() == {"attivo": False}
    assert c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).status_code == 200
    assert ClientBeta(app, dispositivo=False).post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).status_code == 200
    assert not [x for x in righe(app) if x["evento"].startswith("dispositivo")]
    app.state.esercizi.chiudi()


def test_piu_browser_per_invito_e_tetto_delle_sfide(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"protezioni.dispositivo.browser_per_invito": 2,
                                                                     "protezioni.dispositivo.sfide_massime_in_memoria": 2})
    entra(app, EMAIL_BETA, codice)
    entra(app, EMAIL_BETA, codice)
    assert ClientBeta(app).post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).json()["errore"] == PUBBLICO
    assert len(app.state.dispositivi.chiavi(id_di(cfg, orologio))) == 2
    c = ClientBeta(app, chiave=nuova_coppia_di_prova())
    vecchia = c.prova_dispositivo(EMAIL_BETA)
    c.get(ROTTA_SFIDA)
    c.get(ROTTA_SFIDA)  # tetto 2: la sfida piu' vecchia esce dalla memoria
    assert c.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice, CAMPO_ACCESSO: vecchia}).json()["errore"] \
        == "avvio_sfida_scaduta"
    app.state.esercizi.chiudi()


# ------------------------------------------------------------ config e controllo d'avvio

def test_errori_di_config(dati_config, tmp_path, orologio):
    def con(**modifiche):
        return Dispositivi(config_beta_inviti(dati_config, tmp_path, **modifiche), orologio, tmp_path / "stato")
    for modifica, motivo in (({"protezioni.dispositivo.modo": "forse"}, "non previsto"),
                             ({"protezioni.dispositivo.senza_chiavi": "chissa"}, "senza_chiavi"),
                             ({"protezioni.dispositivo.prefisso_firma": "a|b"}, "prefisso_firma"),
                             ({"protezioni.dispositivo.cartella": "a/b"}, "un solo nome"),
                             ({"protezioni.dispositivo.browser_per_invito": 0}, "intero >= 1"),
                             ({"account.modalita": "stub"}, "richiede account.modalita")):
        with pytest.raises(ErroreConfigurazione, match=motivo):
            con(**modifica)
    assert cartella_dispositivi(config_beta_inviti(dati_config, tmp_path), tmp_path).name == "dispositivi"


def test_controllo_d_avvio_pretende_il_modo_del_profilo(dati_config, tmp_path):
    cfg = config_beta(dati_config, **{"protezioni.dispositivo.modo": "solo_registro"})
    with pytest.raises(ErroreConfigurazione, match="protezioni.dispositivo.modo' deve valere 'blocco'"):
        verifica_avvio(cfg, {"CORSO_FILIGRANA_SEGRETO": "x" * 64})
    assert modo_dispositivo_del_profilo(config_beta(dati_config)) == "blocco"
    for contenuto, motivo in (({"protezioni": {}}, "manca la chiave"),
                              ({"protezioni": {"dispositivo": {"modo": "spento"}}}, "non puo' valere")):
        f = tmp_path / "profilo.json"
        f.write_text(json.dumps(contenuto), encoding="utf-8")
        with pytest.raises(ErroreConfigurazione, match=motivo):
            modo_dispositivo_del_profilo(config_beta(dati_config, **{"protezioni.file_profili.beta": str(f)}))


def test_documento_illeggibile(dati_config, tmp_path, orologio):
    d = Dispositivi(config_beta_inviti(dati_config, tmp_path), orologio, tmp_path / "stato")
    d.contenitore.scrivi("abc.json", "{rotto")
    with pytest.raises(ErroreDati, match="illeggibile"):
        d.chiavi("abc")
    assert d.libera("nessuno") == 0


# ------------------------------------------------------------ strumento di France: libera-dispositivo

def test_libera_dispositivo_dallo_strumento(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio,
                                **{"percorsi_file.cartella_stato_studenti": str(tmp_path / "stato")})
    entra(app, EMAIL_BETA, codice)
    nuovo = ClientBeta(app)
    assert nuovo.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).json()["errore"] == PUBBLICO
    stampate: list[str] = []
    assert strumento_inviti.main(["libera-dispositivo", "--email", EMAIL_BETA], cfg=cfg, orologio=orologio,
                                 stampa=stampate.append) == 0
    assert "browser legati tolti: 1" in stampate[-1]
    assert nuovo.post("/api/accesso", json={"email": EMAIL_BETA, "codice": codice}).status_code == 200  # lega quello nuovo
    liberati = [x for x in righe(app) if x["evento"] == "dispositivo_liberato"]
    assert len(liberati) == 1 and liberati[0]["utente"] == id_di(cfg, orologio) and liberati[0]["oggetto"] == "1"
    assert strumento_inviti.main(["libera-dispositivo", "--email", "nessuno@esempio.it"], cfg=cfg, orologio=orologio,
                                 stampa=stampate.append) == 1
    app.state.esercizi.chiudi()


def test_chiudi_beta_toglie_anche_le_chiavi(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio,
                                **{"percorsi_file.cartella_stato_studenti": str(tmp_path / "stato")})
    entra(app, EMAIL_BETA, codice)
    io = id_di(cfg, orologio)
    assert app.state.dispositivi.chiavi(io)
    orologio.avanza(24 * (cfg.prendi("account", "inviti", "giorni_validita") + 2))
    assert strumento_inviti.main(["chiudi-beta", "--cancella-dopo-giorni", "1", "--esegui"], cfg=cfg, orologio=orologio,
                                 stampa=lambda _r: None) == 0
    assert app.state.dispositivi.chiavi(io) == []
    app.state.esercizi.chiudi()


# ------------------------------------------------------------ contratto dei due archivi

def test_legame_sui_due_archivi(deposito, tmp_path, dati_config, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path)
    server = Dispositivi(cfg, orologio, tmp_path / "stato", deposito=deposito)
    strumento = Dispositivi(cfg, orologio, tmp_path / "stato", deposito=deposito)  # lo strumento, in un altro processo
    privata, pubblica = nuova_coppia_di_prova()

    def prova(chiave=(privata, pubblica)):
        s = server.sfida()
        return ProvaDispositivo(supportato=True, chiave_pubblica=chiave[1], sfida=s["sfida"],
                                firma=firma_di_prova(chiave[0], Dispositivi.messaggio(s["prefisso"], EMAIL_BETA, s["sfida"])))

    assert server.controlla("inv1", EMAIL_BETA, prova()).evento == "dispositivo_registrato"
    assert server.controlla("inv1", EMAIL_BETA, prova()).motivo == "riconosciuto"
    with pytest.raises(ErroreAccesso) as e:
        server.controlla("inv1", EMAIL_BETA, prova(nuova_coppia_di_prova()))
    assert e.value.codice == "dispositivo_rifiutato" and e.value.invito == "inv1"
    assert [c.chiave for c in strumento.chiavi("inv1")] == [pubblica]
    assert strumento.libera("inv1") == 1
    assert server.controlla("inv1", EMAIL_BETA, prova(nuova_coppia_di_prova())).evento == "dispositivo_registrato"
    testo = deposito.contenitore(SPAZIO_DISPOSITIVI, server.cartella).leggi("inv1.json")
    assert EMAIL_BETA not in testo and str(privata) not in testo  # mai email, mai chiavi private


def test_riga_del_registro_scritta_da_uno_strumento(dati_config, tmp_path, monkeypatch):
    from datetime import datetime, timezone
    from corso.registro import RigheFile, evento_da_strumento
    cfg = config_beta_inviti(dati_config, tmp_path)
    ora = datetime(2026, 11, 27, 9, 0, tzinfo=timezone.utc)
    riga = evento_da_strumento(cfg, None, tmp_path / "stato", "dispositivo_liberato", "ab12cd34", "1", ora)
    assert riga == {"ora": ora.isoformat(), "evento": "dispositivo_liberato", "utente": "ab12cd34", "oggetto": "1",
                    "ip": None, "dispositivo": None}
    with pytest.raises(ErroreDati, match="non previsto"):
        evento_da_strumento(cfg, None, tmp_path / "stato", "inventato", None, None, ora)
    with pytest.raises(ErroreDati, match="email"):
        evento_da_strumento(cfg, None, tmp_path / "stato", "dispositivo_liberato", EMAIL_BETA, None, ora)

    def rotto(self, giorno, riga):
        raise OSError("disco pieno")
    monkeypatch.setattr(RigheFile, "aggiungi", rotto)
    with pytest.raises(ErroreDati, match="scrittura fallita"):
        evento_da_strumento(cfg, None, tmp_path / "stato", "dispositivo_liberato", "ab12cd34", "1", ora)
