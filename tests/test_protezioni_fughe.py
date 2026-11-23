"""PROTEZIONI P2: prova automatica sulle fughe (PROGETTO_PROTEZIONI §2.1.1), nata da strumenti di misura
misura_fughe.py. In profilo beta un utente appena entrato percorre TUTTE le rotte GET del server senza rispondere
a nulla: non deve ricevere risposte giuste, spiegazioni, riepiloghi, enunciati delle domande valutate (fuori da
.../domanda), ne' piu' della quota di pillole, ne' animazioni o esercizi di pillole non ricevute.
Parametri ed eccezioni dichiarate (F11): tests/protezioni_fughe.json."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from tests.protezioni_aiuti import EMAIL_BETA, app_beta, apri_officina, entra

PARAMETRI = json.loads((Path(__file__).parent / "protezioni_fughe.json").read_text(encoding="utf-8"))
VIETATE = set(PARAMETRI["chiavi_vietate"])
RIEPILOGO = set(PARAMETRI["chiavi_riepilogo"])
ECCEZIONI = [(re.compile(e["percorso"]), set(e["chiavi"])) for e in PARAMETRI["eccezioni"]]
MINIMO = PARAMETRI["lunghezza_minima_enunciato"]


def chiavi_trovate(x, percorso: str = "") -> list[tuple[str, str]]:
    """(chiave, percorso) di ogni chiave vietata o di riepilogo, eccezioni dichiarate escluse."""
    trovate = []
    if isinstance(x, dict):
        for k, v in x.items():
            dove = f"{percorso}.{k}"
            if k in VIETATE | RIEPILOGO and not any(k in chiavi and schema.search(dove) for schema, chiavi in ECCEZIONI):
                trovate.append((k, dove))
            trovate.extend(chiavi_trovate(v, dove))
    elif isinstance(x, list):
        for i, v in enumerate(x):
            trovate.extend(chiavi_trovate(v, f"{percorso}[{i}]"))
    return trovate


def enunciati(app) -> set[str]:
    """Enunciati (livello 1 e 2, tutte le lingue) di tutte le domande valutate dei due livelli e delle lezioni."""
    testi = set()
    for cat in (app.state.catalogo, app.state.catalogo_officina):
        domande = [d for p in cat.corso.pillole() for d in p.domande] + [d for l in cat.tutte_le_lezioni() for d in l.domande]
        for d in domande:
            for livello in (d.livello1, d.livello2):
                testi.update(t for t in livello.domanda.model_dump().values() if t and len(t) >= MINIMO)
    return testi


def valori_dei_parametri(app) -> dict[str, list]:
    l1, l2 = app.state.catalogo, app.state.catalogo_officina
    componenti = sorted({l.componente for l in l1.tutte_le_lezioni()} | {l.componente for l in l2.tutte_le_lezioni()})
    return {
        "pid": {"/api/officina": [p.id for p in l2.corso.pillole()], "/api": [p.id for p in l1.corso.pillole()]},
        "numero": {"/api/officina": sorted(app.state.esercizi_officina.esercizi), "/api": sorted(app.state.esercizi.esercizi)},
        "nome": componenti + ["kit_animazioni.js", "esercizi.js", "esercizi.css", "index.html", "app.js", "app.css"],
        "eid": sorted(app.state.guidati_officina.esercizi),
        "indice": [1], "k": [1],
    }


def indirizzi_get(app) -> list[str]:
    """Ogni rotta GET del server, con i parametri riempiti con TUTTI i valori veri (pillole, esercizi, moduli)."""
    valori = valori_dei_parametri(app)
    indirizzi = []
    for rotta in app.routes:
        if "GET" not in getattr(rotta, "methods", ()):
            continue
        modelli = [rotta.path]
        for nome in re.findall(r"\{(\w+)\}", rotta.path):
            scelta = valori[nome]  # un parametro nuovo senza valori qui ferma la prova: va aggiunto
            if isinstance(scelta, dict):
                scelta = scelta["/api/officina" if rotta.path.startswith("/api/officina") else "/api"]
            modelli = [m.replace("{" + nome + "}", str(v)) for m in modelli for v in scelta]
        indirizzi.extend(modelli)
    return indirizzi


class Percorritore:
    """Chiama gli indirizzi in italiano e in inglese al passo di una persona e raccoglie che cosa esce."""

    def __init__(self, client, orologio, app):
        self.c, self.orologio, self.app = client, orologio, app
        self.risposte: list[tuple[str, int, str]] = []

    def percorri(self) -> None:
        for indirizzo in indirizzi_get(self.app):
            for lingua in ("it", "en"):
                self.orologio.avanza(PARAMETRI["secondi_fra_richieste"] / 3600)
                r = self.c.get(f"{indirizzo}?lingua={lingua}")
                assert r.status_code != 401, f"sessione persa su {indirizzo}"
                assert r.status_code < 500, (indirizzo, r.text[:200])
                self.risposte.append((indirizzo, r.status_code, r.text if r.status_code == 200 else ""))

    def servite(self, schema: str) -> list[str]:
        return sorted({i for i, stato, _ in self.risposte if stato == 200 and re.fullmatch(schema, i)})

    def stati(self, schema: str) -> set[int]:
        return {stato for i, stato, _ in self.risposte if re.fullmatch(schema, i)}

    def controlla_contenuti(self) -> None:
        domande = enunciati(self.app)
        assert len(domande) > 1500  # il banco vero: ~980 domande, due livelli, due lingue
        errori = []
        for indirizzo, stato, testo in self.risposte:
            if stato != 200 or not testo.startswith(("{", "[")):
                continue
            dati = json.loads(testo)
            errori.extend(f"{indirizzo}: chiave {k} in {dove}" for k, dove in chiavi_trovate(dati))
            if not indirizzo.endswith("/domanda"):
                piatto = json.dumps(dati, ensure_ascii=False)
                errori.extend(f"{indirizzo}: enunciato «{d[:60]}…»" for d in domande if json.dumps(d, ensure_ascii=False)[1:-1] in piatto)
        assert not errori, f"{len(errori)} fughe, le prime: {sorted(set(errori))[:12]}"


@pytest.fixture
def lunga_sessione():
    # il giro completo dura ore di orologio finto: la sessione non deve scadere a meta' (non e' cio' che si misura)
    return {"account.durata_sessione_ore": 24 * 30}


def test_utente_appena_entrato_in_beta_non_porta_via_nulla_in_blocco(dati_config, tmp_path, orologio, lunga_sessione):
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **lunga_sessione)
    quota = cfg.prendi("protezioni", "consegna", "pillole_nuove")
    c = entra(app, EMAIL_BETA, codice)
    giro = Percorritore(c, orologio, app)
    inizio = orologio()
    giro.percorri()
    ore = (orologio() - inizio).total_seconds() / 3600
    assert len(giro.risposte) > 600 and ore < cfg.prendi("protezioni", "consegna", "finestra_ore")  # un solo «giorno»
    giro.controlla_contenuti()
    # F5: non piu' della quota di pillole (prima: 40 su 40 del livello 1 in pochi secondi)
    pillole = giro.servite(r"/api/pillole/[^/]+")
    assert len(pillole) == quota and 429 in giro.stati(r"/api/pillole/[^/]+")
    # Officina chiusa finche' il livello 1 non e' completo: niente pillole, cornice, esercizi, guidati (F2)
    assert giro.stati(r"/api/officina/.+") == {409}
    # F1: nessun riepilogo; F10: nessun rapporto; «rivedi» non disponibile
    assert giro.stati(r"/api/spicchi/[^/]+/riepilogo") == {409}
    assert giro.stati(r"/api/rapporto") == {409}
    assert 200 not in giro.stati(r"/api/spicchi/[^/]+/rivedi/1")
    # F6: solo le animazioni delle pillole ricevute (prima: 89 su 89)
    ricevute = {p.rsplit("/", 1)[1] for p in pillole}
    attese = {l.componente for pid, l in list(app.state.catalogo.lezioni.items()) + list(app.state.catalogo.laboratori.items()) if pid in ricevute}
    animazioni = {a.rsplit("/", 1)[1] for a in giro.servite(r"/protetto/animazioni/[^/]+")}
    # nell'ordine delle rotte le animazioni si chiedono PRIMA delle pillole: nessuna e' ancora ricevuta
    assert animazioni == set()
    assert {r.status_code for r in (c.get(f"/protetto/animazioni/{n}.js") for n in sorted(attese))} == {200}
    tutte = sorted({l.componente for cat in (app.state.catalogo, app.state.catalogo_officina) for l in cat.tutte_le_lezioni()})
    orologio.avanza(1)
    assert sum(c.get(f"/protetto/animazioni/{n}.js").status_code == 200 for n in tutte) == len(attese) <= quota
    # F7: schede degli esercizi solo per le unita' di cui ha ricevuto una pillola (prima: 6 su 6 + 10 su 10)
    mappa = cfg.prendi("protezioni", "consegna", "esercizi_livello1")
    unita_ricevute = {m.id for m in app.state.catalogo.corso.moduli if ricevute & {p.id for p in m.pillole}}
    schede = {s.rsplit("/", 1)[1] for s in giro.servite(r"/api/esercizi/\d+")}
    assert schede <= {n for n, unita in mappa.items() if unita in unita_ricevute} and len(schede) < len(app.state.esercizi.esercizi)
    assert giro.stati(r"/api/esercizi") == {200}  # l'elenco resta
    # fuori dalle API: nessuna documentazione, nessun file di dati
    for indirizzo in ("/docs", "/openapi.json", "/redoc", "/dati/corso_v1.json", "/config/piattaforma.json"):
        assert c.get(indirizzo).status_code == 404
    app.state.esercizi.chiudi()
    app.state.esercizi_officina.chiudi()


def test_tutti_i_contenuti_raggiungibili_senza_rispondere_sono_puliti(dati_config, tmp_path, orologio, lunga_sessione):
    """Stesso giro, ma con la quota larghissima, l'Officina aperta e le sue pillole a sblocco libero: si esaminano
    TUTTE le pillole, le schede degli esercizi e gli esercizi guidati che uno studente riceve nel tempo, alla ricerca
    di chiavi di soluzione e di enunciati (qui si misura la FORMA dei contenuti, non i cancelli: quelli sopra)."""
    app, cfg, codice = app_beta(dati_config, tmp_path, orologio, **lunga_sessione,
                                **{"protezioni.consegna.pillole_nuove": 10000,
                                   "officina.override_config.percorso.politica_sblocco": "libero",
                                   "officina.override_config.percorso.moduli_aperti_dopo_tutti": []})
    c = entra(app, EMAIL_BETA, codice)
    apri_officina(app)
    # le pillole prima degli esercizi: cosi' le schede degli esercizi delle unita' ricevute escono e si esaminano
    for cat, prefisso, livello in ((app.state.catalogo, "/api", "livello1"), (app.state.catalogo_officina, "/api/officina", "officina")):
        for p in cat.corso.pillole():
            app.state.consegna.registra_pillola(livello, EMAIL_BETA, p.id)
    giro = Percorritore(c, orologio, app)
    giro.percorri()
    giro.controlla_contenuti()
    assert len(giro.servite(r"/api/pillole/[^/]+")) == len(list(app.state.catalogo.corso.pillole()))
    assert len(giro.servite(r"/api/officina/pillole/[^/]+")) == len(list(app.state.catalogo_officina.corso.pillole()))
    assert len(giro.servite(r"/api/esercizi/\d+")) == len(app.state.esercizi.esercizi)
    assert len(giro.servite(r"/api/officina/esercizi/\d+")) == len(app.state.esercizi_officina.esercizi)
    assert len(giro.servite(r"/api/officina/guidati/[^/]+")) == len(app.state.guidati_officina.esercizi) >= 1
    assert giro.stati(r"/api(/officina)?/spicchi/[^/]+/riepilogo") == {409}
    app.state.esercizi.chiudi()
    app.state.esercizi_officina.chiudi()


def test_la_prova_vede_le_fughe_quando_ci_sono(dati_config, tmp_path, orologio):
    """Rosso/verde: gli stessi controlli, sul profilo alpha di oggi, trovano F1 (enunciati nel riepilogo)."""
    from tests.conftest import EMAIL, client_dentro_con, config_da
    c = client_dentro_con(config_da(dati_config), tmp_path, orologio)
    pid = next(iter(c.app.state.catalogo.corso.pillole())).id
    riepilogo = c.get(f"/api/spicchi/{pid}/riepilogo?lingua=it")
    assert riepilogo.status_code == 200
    giro = Percorritore(c, orologio, c.app)
    giro.risposte.append((f"/api/spicchi/{pid}/riepilogo", 200, riepilogo.text))
    with pytest.raises(AssertionError, match="fughe"):
        giro.controlla_contenuti()
    # e le chiavi di soluzione, se comparissero fuori dalle eccezioni dichiarate
    assert chiavi_trovate({"lezione": {"scenario": {"copie": [{"corretta": True, "perche": "x"}]}}}) == []
    assert chiavi_trovate({"lezione": {"segmenti": [{"corretta": True, "stato_animazione": {"perche": 1}}]}, "opzioni": [{"tipo_distrattore": "quasi"}]}) == [
        ("corretta", ".lezione.segmenti[0].corretta"), ("tipo_distrattore", ".opzioni[0].tipo_distrattore")]
    c.app.state.esercizi.chiudi()
