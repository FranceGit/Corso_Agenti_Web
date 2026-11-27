"""Segnalazioni dei beta tester (DISPOSITIVO-SEGNALAZIONI, corso/segnalazioni.py, strumenti/segnalazioni.py).

Le immagini di prova sono costruite qui byte per byte (PNG vero con zlib, JPEG con le sole intestazioni che il server
legge): il server non decodifica i pixel, controlla firma, misure e peso. Le schermate vere (incollate, compresse nel
browser) le provano esercizi/collaudo/flusso_beta.mjs e la prova su Chrome vero.
"""
from __future__ import annotations

import base64
import json
import struct
import zlib
from datetime import timedelta

import pytest

from corso.deposito import SPAZIO_SEGNALAZIONI
from corso.errori import ErroreConfigurazione, ErroreDati
from corso.segnalazioni import Segnalazioni, misure_jpeg, misure_png
from strumenti import segnalazioni as strumento
from tests.protezioni_aiuti import EMAIL_BETA, ClientBeta, app_beta, config_beta_inviti, entra

CONTESTO = {"livello": 1, "vista": "pillola", "pillola": "P1.1", "codice": "P1.1", "scheda": "lezione", "anello": 1,
            "lingua": "it", "finestra": "1280x800", "ora_browser": "2026-11-27T10:00:00.000Z"}


def png(larghezza: int, altezza: int) -> bytes:
    def blocco(tipo: bytes, dati: bytes) -> bytes:
        return struct.pack(">I", len(dati)) + tipo + dati + struct.pack(">I", zlib.crc32(tipo + dati))
    righe = b"".join(b"\x00" + b"\x80\x80\x80" * larghezza for _ in range(altezza))
    return (b"\x89PNG\r\n\x1a\n" + blocco(b"IHDR", struct.pack(">IIBBBBB", larghezza, altezza, 8, 2, 0, 0, 0))
            + blocco(b"IDAT", zlib.compress(righe)) + blocco(b"IEND", b""))


def jpeg(larghezza: int, altezza: int, riempimento: bytes = b"") -> bytes:
    app0 = b"\xff\xe0" + struct.pack(">H", 16) + b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    sof = b"\xff\xc0" + struct.pack(">HBHHB", 11, 8, altezza, larghezza, 1) + b"\x01\x11\x00"
    return b"\xff\xd8" + riempimento + app0 + sof + b"\xff\xd9"


def b64(dati: bytes) -> str:
    return base64.b64encode(dati).decode("ascii")


def corpo(testo="Il pulsante Avanti non risponde", categoria="errore", immagine=None, **contesto):
    c = {"categoria": categoria, "testo": testo, "contesto": {**CONTESTO, **contesto}}
    if immagine is not None:
        c["immagine"] = immagine
    return c


@pytest.fixture
def beta(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio,
                                **{"percorsi_file.cartella_stato_studenti": str(tmp_path / "stato")})
    c = entra(app, EMAIL_BETA, codice)
    yield app, cfg, c
    app.state.esercizi.chiudi()


def righe(app) -> list[dict]:
    reg = app.state.registro
    return [json.loads(r) for g in reg.righe.giorni() for r in reg.righe.righe(g)]


# ------------------------------------------------------------ invio

def test_segnalazione_scritta_e_con_schermata(beta, orologio):
    app, cfg, c = beta
    regole = c.get("/api/segnalazioni/regole").json()
    assert regole["categorie"] == cfg.prendi("segnalazioni", "categorie")
    assert regole["immagine"]["lato_massimo_px"] == cfg.prendi("segnalazioni", "immagine", "lato_massimo_px")
    r = c.post("/api/segnalazioni", json=corpo())
    assert r.status_code == 200 and r.json()["schermata"] is False
    orologio.avanza(0.01)  # due istanti diversi: l'elenco e' in ordine di invio
    immagine = png(40, 30)
    r = c.post("/api/segnalazioni", json=corpo("Testo poco chiaro nel passo 3", "testo_poco_chiaro",
                                               {"tipo": "image/png", "dati": b64(immagine)}))
    assert r.status_code == 200 and r.json()["schermata"] is True
    seg = app.state.segnalazioni
    voci = [v for _n, v in seg.elenco()]
    assert [v.categoria for v in voci] == ["errore", "testo_poco_chiaro"]
    io = voci[0].utente
    assert io == app.state.inviti.elenco()[0].id and EMAIL_BETA not in json.dumps([v.model_dump(mode="json") for v in voci])
    assert voci[0].contesto == CONTESTO and voci[0].versione_corso.startswith(app.state.catalogo.corso.id + "#")
    schermata = voci[1].schermata
    assert (schermata.larghezza, schermata.altezza, schermata.byte) == (40, 30, len(immagine))
    assert seg.allegati.leggi(schermata.nome) == immagine
    eventi = [(x["evento"], x["oggetto"], x["utente"]) for x in righe(app) if x["evento"] == "segnalazione"]
    assert eventi == [("segnalazione", "errore", io), ("segnalazione", "testo_poco_chiaro", io)]
    # JPEG con riempimento fra i segmenti: misure lette dal SOF
    r = c.post("/api/segnalazioni", json=corpo(immagine={"tipo": "image/jpeg", "dati": b64(jpeg(1600, 900, b"\xff"))}))
    assert r.status_code == 200
    assert seg.peso_totale() == seg.documenti.peso() + seg.allegati.peso() > len(immagine)


def test_controlli_del_server(beta):
    app, cfg, c = beta
    lato = cfg.prendi("segnalazioni", "immagine", "lato_massimo_px")
    casi = [
        (corpo(categoria="lamentela"), 400, "segnalazione_categoria"),
        (corpo(testo="   "), 400, "segnalazione_testo"),
        (corpo(testo="x" * (cfg.prendi("segnalazioni", "testo_caratteri_massimi") + 1)), 400, "segnalazione_testo"),
        (corpo(email=EMAIL_BETA), 400, "segnalazione_contesto"),  # campo non dichiarato (un dato personale in piu')
        (corpo(vista="v" * 500), 400, "segnalazione_contesto"),
        (corpo(immagine={"tipo": "image/gif", "dati": b64(b"GIF89a")}), 400, "segnalazione_immagine"),
        (corpo(immagine={"tipo": "image/png", "dati": b64(jpeg(10, 10))}), 400, "segnalazione_immagine"),
        (corpo(immagine={"tipo": "image/png", "dati": "non*base64"}), 400, "segnalazione_immagine"),
        (corpo(immagine={"tipo": "image/png", "dati": b64(png(lato + 1, 2))}), 400, "segnalazione_immagine"),
        (corpo(immagine={"tipo": "image/jpeg", "dati": b64(b"\xff\xd8\xff\xd9")}), 400, "segnalazione_immagine"),
        (corpo(immagine={"tipo": "image/png", "dati": b64(b"\x89PNG\r\n\x1a\n" + b"\x00" * 20)}), 400, "segnalazione_immagine"),
    ]
    for richiesta, stato, codice in casi:
        r = c.post("/api/segnalazioni", json=richiesta)
        assert (r.status_code, r.json()["errore"]) == (stato, codice), richiesta.get("categoria")
    r = c.post("/api/segnalazioni", content=b"{non json", headers={"Content-Type": "application/json"})
    assert r.status_code == 400
    assert app.state.segnalazioni.elenco() == []
    assert not [x for x in righe(app) if x["evento"] == "segnalazione"]


def test_peso_e_corpo_troppo_grandi(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"segnalazioni.immagine.byte_massimi": 300,
                                                                     "segnalazioni.byte_massimi_richiesta": 2000})
    c = entra(app, EMAIL_BETA, codice)
    r = c.post("/api/segnalazioni", json=corpo(immagine={"tipo": "image/png", "dati": b64(png(40, 40) + b"\x00" * 400)}))
    assert (r.status_code, r.json()["errore"]) == (413, "segnalazione_troppo_grande")
    piccola = png(4, 4)
    oltre = piccola + b"\x00" * (301 - len(piccola))  # 301 byte: la lunghezza in base64 passa, i byte decodificati no
    r = c.post("/api/segnalazioni", json=corpo(immagine={"tipo": "image/png", "dati": b64(oltre)}))
    assert (r.status_code, r.json()["errore"]) == (413, "segnalazione_troppo_grande")
    r = c.post("/api/segnalazioni", json=corpo(testo="x" * 1900))
    assert (r.status_code, r.json()["errore"]) == (413, "segnalazione_troppo_grande")  # Content-Length oltre il tetto

    def a_pezzi():  # senza Content-Length (trasferimento a pezzi): fermato appena supera il tetto
        yield b'{"categoria": "errore", "testo": "'
        for _ in range(30):
            yield b"x" * 100
        yield b'"}'
    r = c.post("/api/segnalazioni", content=a_pezzi(), headers={"Content-Type": "application/json"})
    assert (r.status_code, r.json()["errore"]) == (413, "segnalazione_troppo_grande")
    app.state.esercizi.chiudi()


def test_quota_del_giorno_e_spazio_pieno(dati_config, tmp_path, orologio):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **{"segnalazioni.per_giorno_per_tester": 2,
                                                                     "segnalazioni.spazio_totale_byte": 5000})
    c = entra(app, EMAIL_BETA, codice)
    assert [c.post("/api/segnalazioni", json=corpo()).status_code for _ in range(2)] == [200, 200]
    r = c.post("/api/segnalazioni", json=corpo())
    assert r.status_code == 429 and r.json()["errore"] == "segnalazioni_massimo" and r.json()["massimo"] == 2
    assert int(r.headers["Retry-After"]) > 0
    orologio.ora += timedelta(days=1)
    c = entra(app, EMAIL_BETA, codice, chiave=c.coppia)
    r = c.post("/api/segnalazioni", json=corpo(immagine={"tipo": "image/png", "dati": b64(png(30, 30) + b"\x00" * 4500)}))
    assert (r.status_code, r.json()["errore"]) == (507, "segnalazioni_spazio_pieno")
    assert c.post("/api/segnalazioni", json=corpo()).status_code == 200  # il solo testo entra finche' c'e' spazio
    app.state.esercizi.chiudi()


def test_senza_accesso_e_in_alpha(beta, client):
    app, _cfg, _c = beta
    anonimo = ClientBeta(app)
    assert anonimo.post("/api/segnalazioni", json=corpo()).status_code == 401
    assert anonimo.get("/api/segnalazioni/regole").status_code == 401
    # alpha (segnalazioni.attive = false): le rotte non esistono
    assert client.get("/api/segnalazioni/regole").status_code == 404
    assert client.post("/api/segnalazioni", json=corpo()).status_code in (404, 405)
    assert Segnalazioni.utente_di(EMAIL_BETA, None).startswith("alpha-") and "@" not in Segnalazioni.utente_di(EMAIL_BETA, None)


def test_errori_di_config(dati_config, tmp_path, orologio):
    interfaccia = {f"segnala_categoria_{c}": {} for c in ("errore", "contenuto_incompleto", "testo_poco_chiaro",
                                                         "miglioramento", "ampliamento", "altro")}

    def con(**modifiche):
        return Segnalazioni(config_beta_inviti(dati_config, tmp_path, **modifiche), orologio, tmp_path / "stato",
                            interfaccia, "v")
    for modifica, motivo in (({"segnalazioni.categorie": []}, "non vuoto"),
                             ({"segnalazioni.categorie": ["errore", "errore"]}, "senza ripetizioni"),
                             ({"segnalazioni.categorie": ["errore", "nuova"]}, "segnala_categoria_nuova"),
                             ({"segnalazioni.immagine.tipi_ammessi": ["image/webp"]}, "non controllabili"),
                             ({"segnalazioni.immagine.tipo_invio": "image/png", "segnalazioni.immagine.tipi_ammessi": ["image/jpeg"]}, "tipo_invio"),
                             ({"segnalazioni.immagine.qualita": [1.5]}, "fra 0 e 1"),
                             ({"segnalazioni.immagine.estensioni": {"image/jpeg": "jpg"}}, "estensione"),
                             ({"segnalazioni.cartella": "../fuori"}, "un solo nome")):
        with pytest.raises(ErroreConfigurazione, match=motivo):
            con(**modifica)


def test_misure_delle_immagini():
    assert misure_png(png(7, 5)) == (7, 5)
    assert misure_jpeg(jpeg(640, 480)) == (640, 480)
    rst = b"\xff\xd8\xff\xd0" + jpeg(3, 2)[2:]  # marcatore senza lunghezza prima dei segmenti
    assert misure_jpeg(rst) == (3, 2)
    for cattivo, motivo in ((b"\xff\xd8\x00\x00\x00\x00", "senza marcatore"),
                            (b"\xff\xd8\xff\xe0\x00\x01\x00\x00", "lunghezza"),
                            (b"\xff\xd8\xff\xc0\x00\x11\x08", "SOF")):
        with pytest.raises(ErroreDati, match=motivo):
            misure_jpeg(cattivo)


# ------------------------------------------------------------ strumento di France

def test_strumento_scarica_e_segna_lette(beta, tmp_path, orologio):
    app, cfg, c = beta
    immagine = png(20, 10)
    c.post("/api/segnalazioni", json=corpo("Riga uno\n\nriga tre", "ampliamento", {"tipo": "image/png", "dati": b64(immagine)}))
    c.post("/api/segnalazioni", json=corpo())
    stampate: list[str] = []
    uscita = tmp_path / "scaricate"
    assert strumento.main(["elenco"], cfg=cfg, orologio=orologio, stampa=stampate.append) == 0
    assert "segnalazioni: 2 (nuove 2, lette 0); con schermata: 1" in stampate[0] and "spazio usato" in stampate[-1]
    assert strumento.main(["scarica", "--cartella", str(uscita)], cfg=cfg, orologio=orologio, stampa=stampate.append) == 0
    (riassunto,) = uscita.glob("segnalazioni_*.md")
    (file_png,) = uscita.glob("*.png")
    testo = riassunto.read_text(encoding="utf-8")
    voce = next(v for _n, v in app.state.segnalazioni.elenco() if v.schermata)
    assert file_png.read_bytes() == immagine and voce.id in file_png.name and file_png.name in testo
    assert "Richiesta di ampliamento" in testo and "> riga tre" in testo and voce.utente in testo and "@" not in testo
    assert all(v.letta is not None for _n, v in app.state.segnalazioni.elenco())
    stampate.clear()
    assert strumento.main(["scarica", "--cartella", str(uscita)], cfg=cfg, orologio=orologio, stampa=stampate.append) == 0
    assert stampate == ["nessuna segnalazione nuova"]
    assert strumento.main(["scarica", "--cartella", str(tmp_path / "tutte"), "--tutte"], cfg=cfg, orologio=orologio,
                          stampa=stampate.append) == 0
    assert "gia' letta" in next((tmp_path / "tutte").glob("*.md")).read_text(encoding="utf-8")
    # schermata sparita dall'archivio: errore che lo dice (mai un riassunto con un buco)
    app.state.segnalazioni.allegati.cancella(voce.schermata.nome)
    stampate.clear()
    assert strumento.main(["scarica", "--cartella", str(tmp_path / "x"), "--tutte"], cfg=cfg, orologio=orologio,
                          stampa=stampate.append) == 1
    assert "mancante" in stampate[-1]
    # conservazione: prova a secco, poi cancellazione dei giorni fino a quello indicato
    giorno = orologio().date().isoformat()
    assert strumento.main(["cancella", "--fino-al", giorno], cfg=cfg, orologio=orologio, stampa=stampate.append) == 0
    assert stampate[-1].startswith("PROVA A SECCO") and ": 2, schermate: 1" in stampate[-1]
    assert len(app.state.segnalazioni.elenco()) == 2
    assert strumento.main(["cancella", "--fino-al", giorno, "--esegui"], cfg=cfg, orologio=orologio, stampa=stampate.append) == 0
    assert stampate[-1].startswith("CANCELLATE") and app.state.segnalazioni.elenco() == []
    assert app.state.segnalazioni.allegati.elenca() == []


def test_strumento_senza_segnalazioni_e_documento_rotto(dati_config, tmp_path, orologio):
    cfg = config_beta_inviti(dati_config, tmp_path, **{"percorsi_file.cartella_stato_studenti": str(tmp_path / "stato")})
    stampate: list[str] = []
    assert strumento.main(["scarica", "--cartella", str(tmp_path / "u"), "--tutte"], cfg=cfg, orologio=orologio,
                          stampa=stampate.append) == 0
    assert stampate == ["nessuna segnalazione"]
    seg = strumento.apri(cfg, orologio, None)
    seg.documenti.scrivi("20261127/x_y.json", "{rotto")
    assert strumento.main(["elenco"], cfg=cfg, orologio=orologio, stampa=stampate.append) == 1


# ------------------------------------------------------------ contratto dei due archivi

def test_allegati_e_peso_sui_due_archivi(deposito, tmp_path):
    a = deposito.allegati(SPAZIO_SEGNALAZIONI, tmp_path / "allegati", 0o600)
    assert a.leggi("20261127/x.png") is None and a.elenca() == [] and a.peso() == 0
    a.scrivi("20261127/b.png", b"\x89PNG-due")
    a.scrivi("20261127/a.jpg", b"\xff\xd8uno")
    a.scrivi("20261128/c.jpg", b"\x00" * 10)
    assert a.elenca() == ["20261127/a.jpg", "20261127/b.png", "20261128/c.jpg"] and a.elenca("20261128/") == ["20261128/c.jpg"]
    assert a.leggi("20261127/a.jpg") == b"\xff\xd8uno" and a.peso() == 8 + 5 + 10
    a.scrivi("20261127/a.jpg", b"1")
    assert a.leggi("20261127/a.jpg") == b"1" and a.peso() == 8 + 1 + 10
    assert a.cancella("20261127/a.jpg") and not a.cancella("20261127/a.jpg")
    with pytest.raises(ErroreDati, match="nome di documento non valido"):
        a.scrivi("../fuori.png", b"x")
    altro = deposito.allegati("altro_spazio", tmp_path / "altri", None)
    assert altro.elenca() == [] and altro.peso() == 0  # spazi separati
    c = deposito.contenitore(SPAZIO_SEGNALAZIONI, tmp_path / "doc")
    c.scrivi("20261127/u_1.json", "àè")
    c.scrivi("20261128/u_2.json", "abc")
    assert c.peso() == 4 + 3 and c.peso("20261128/") == 3


# ------------------------------------------------------------ copia di sicurezza con le schermate (postgres)

def test_copia_di_sicurezza_porta_le_schermate(dati_config, tmp_path, deposito_pg, pg_server, monkeypatch):
    import copy as copia_modulo
    import uuid
    from datetime import datetime, timezone
    from corso import migrazioni_db
    from corso.config import Config
    from corso.deposito_postgres import DepositoPostgres
    from strumenti import copia_dati
    variabile = "CORSO_DSN_DI_PROVA_SEGNALAZIONI"
    dati = copia_modulo.deepcopy(config_beta_inviti(dati_config, tmp_path)._dati)
    dati["archivio"]["variabile_dsn"] = variabile
    cfg = Config(dati, "config di prova online")
    monkeypatch.setenv(variabile, pg_server[1])
    immagine = png(6, 4)
    deposito_pg.allegati(SPAZIO_SEGNALAZIONI, tmp_path).scrivi("20261127/abc.png", immagine)
    deposito_pg.contenitore(SPAZIO_SEGNALAZIONI, tmp_path).scrivi("20261127/u_abc.json", "{}")
    ora = datetime(2026, 12, 20, 10, 30, tzinfo=timezone.utc)
    righe: list[str] = []
    assert copia_dati.main(["esporta", "--cartella", str(tmp_path / "copie")], cfg=cfg, orologio=lambda: ora,
                           stampa=righe.append) == 0
    assert "allegati (schermate delle segnalazioni): 1" in righe
    (file,) = (tmp_path / "copie").glob("*.json")
    dsn_vuoto = pg_server[0].crea_database("ripristino_" + uuid.uuid4().hex[:8])
    migrazioni_db.applica(cfg, dsn_vuoto, lambda _r: None)
    assert copia_dati.main(["ripristina", "--file", str(file), "--esegui"], cfg=cfg, ambiente={variabile: dsn_vuoto},
                           stampa=righe.append) == 0
    nuovo = DepositoPostgres.apri(cfg, dsn_vuoto)
    try:
        assert nuovo.allegati(SPAZIO_SEGNALAZIONI, tmp_path).leggi("20261127/abc.png") == immagine
        assert not copia_dati.Copia(nuovo.banca).vuoto()
    finally:
        nuovo.chiudi()
    # copia dello schema 1 (senza allegati): si legge; allegati che non sono un elenco: errore
    vecchia = json.loads(file.read_text(encoding="utf-8"))
    del vecchia["allegati"]
    f1 = tmp_path / "vecchia.json"
    f1.write_text(json.dumps(vecchia), encoding="utf-8")
    assert copia_dati.leggi_copia(f1)["allegati"] == []
    vecchia["allegati"] = "no"
    f1.write_text(json.dumps(vecchia), encoding="utf-8")
    with pytest.raises(ErroreDati, match="allegati"):
        copia_dati.leggi_copia(f1)
