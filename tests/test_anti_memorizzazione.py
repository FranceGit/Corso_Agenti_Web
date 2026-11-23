"""Anti-memorizzazione nel motore (AUDIT §3.5, §3.10): ripasso sullo stesso concetto con un'altra domanda,
nuovo tentativo con domande non viste, riscontro 'solo_perche' senza la risposta giusta. Vale per i due livelli."""
from __future__ import annotations

import copy

import pytest

from conftest import EMAIL, config_da, posizione, rispondi_errore
from corso.catalogo import Catalogo
from corso.errori import ErroreConfigurazione, ErroreDati
from corso.motore import Motore
from corso.officina import config_officina
from corso.percorsi import genera_strisce
from corso.stato import Archivio, DaRivedere, StatoSpicchio

ALTRA = "stesso_concetto_altra_domanda"


def motore_da(dati_config, tmp_path, orologio, livello=1, nome="stato", **modifiche) -> Motore:
    dati = copy.deepcopy(dati_config)
    for percorso, valore in modifiche.items():
        sezione, chiave = percorso.split(".")
        dati[sezione][chiave] = valore
    cfg = config_da(dati)
    cat = Catalogo(config_officina(cfg) if livello == 2 else cfg)
    return Motore(cat, Archivio(tmp_path / nome), orologio)


def sbaglia_prima_striscia(m: Motore, pid: str) -> str:
    """Inizia lo spicchio, sbaglia il livello 1 della prima striscia (poi il livello 2, se arriva: A.3.3): la domanda va
    fra le cose da rivedere."""
    m.inizia_spicchio(EMAIL, pid)
    m.domanda_spicchio(EMAIL, pid, "it")
    did = m.stato(EMAIL).in_corso.domanda
    rispondi_errore(m, EMAIL, "quasi")
    assert [x.domanda for x in m.stato(EMAIL).da_rivedere] == [did]
    return did


def apri_ripasso(m: Motore, orologio) -> dict:
    orologio.avanza(25)
    m.inizia_debriefing(EMAIL)
    return m.domanda_debriefing(EMAIL, "it")


# ---------------------------------------------------------------- ripasso


@pytest.mark.parametrize("livello, pid", [(1, "P1.3"), (2, "PO2.2")])
def test_ripasso_altra_domanda_stesso_concetto(dati_config, tmp_path, orologio, livello, pid):
    m = motore_da(dati_config, tmp_path, orologio, livello)
    assert m.politica_ripasso == ALTRA  # default della config
    did = sbaglia_prima_striscia(m, pid)
    m.assumi_superato(EMAIL, pid)  # spicchio chiuso: le sue domande non sono piu' "da fare" (vedi prove sotto)
    vista = apri_ripasso(m, orologio)
    st = m.stato(EMAIL)
    presentata = st.in_corso.domanda
    originale, alternativa = m.cat.domanda(did), m.cat.domanda(presentata)
    assert presentata != did and vista["stessa_domanda"] is False
    assert alternativa.concetto_principale == originale.concetto_principale and alternativa.pillola == originale.pillola
    assert m.cat.erogabile(presentata)
    assert m.domanda_debriefing(EMAIL, "it") == vista  # rivista: stessa domanda, stesso ordine
    m.rispondi(EMAIL, posizione(m, EMAIL, True), "it")  # livello 1 dell'alternativa
    r = m.rispondi(EMAIL, posizione(m, EMAIL, True), "it")  # livello 2
    assert r["imparato"] is False and r["recuperato"] > 0
    voci = m.stato(EMAIL).da_rivedere
    assert [(x.domanda, x.gradino) for x in voci] == [(did, 1)]  # la voce resta quella d'origine
    assert m.concludi_debriefing(EMAIL)["rivisti"] == 1


def test_ripasso_politica_stessa_domanda(dati_config, tmp_path, orologio):
    m = motore_da(dati_config, tmp_path, orologio, **{"ripasso.politica_domanda": "stessa_domanda"})
    did = sbaglia_prima_striscia(m, "P1.3")
    vista = apri_ripasso(m, orologio)
    assert m.stato(EMAIL).in_corso.domanda == did and vista["stessa_domanda"] is False
    _, r = rispondi_errore(m, EMAIL, "errata", l2_giusta=False)
    assert r["prossimo"] == "debriefing_finito" and m.stato(EMAIL).da_rivedere[0].gradino == 0


def test_ripasso_senza_alternativa_dichiara_stessa_domanda(dati_config, tmp_path, orologio):
    m = motore_da(dati_config, tmp_path, orologio)
    did = sbaglia_prima_striscia(m, "P1.3")
    d = m.cat.domanda(did)
    for altra in m.cat.domande_erogabili(d.pillola):
        if altra.concetto_principale == d.concetto_principale and altra.id != did:
            m.cat.motivi_non_erogabile[altra.id] = ["resa non erogabile dalla prova"]
    vista = apri_ripasso(m, orologio)
    assert m.stato(EMAIL).in_corso.domanda == did and vista["stessa_domanda"] is True
    assert m.domanda_debriefing(EMAIL, "it")["stessa_domanda"] is True


def test_ripasso_riproducibile_dal_seme(dati_config, tmp_path, orologio):
    scelte = []
    for nome in ("a", "b"):
        m = motore_da(dati_config, tmp_path, orologio, nome=nome)
        sbaglia_prima_striscia(m, "P1.3")
        orologio.avanza(25)
        m.inizia_debriefing(EMAIL)
        m.domanda_debriefing(EMAIL, "it")
        scelte.append(m.stato(EMAIL).in_corso.domanda)
        orologio.avanza(-25)
    assert scelte[0] == scelte[1]


def test_ripasso_preferisce_domande_non_gia_da_rivedere(dati_config, tmp_path, orologio):
    """Due voci sullo stesso concetto: l'alternativa della prima non e' la domanda della seconda (finche' ce ne sono altre)."""
    m = motore_da(dati_config, tmp_path, orologio, livello=2)
    pid = "PO2.2"
    concetto = m.cat.pillola(pid).concetti[0]
    bacino = sorted(d.id for d in m.cat.domande_erogabili(pid) if d.concetto_principale == concetto)
    assert len(bacino) >= 3, "servono almeno 3 domande sul concetto per la prova"
    provati = 0
    for i in range(12):
        email = f"s{i}@esempio.it"
        st = m.stato(email)
        st.da_rivedere = [DaRivedere(domanda=bacino[0], concetto=concetto, pillola=pid, gradino=0, scadenza=orologio()),
                          DaRivedere(domanda=bacino[1], concetto=concetto, pillola=pid, gradino=0, scadenza=orologio())]
        m.archivio.salva(st)
        m.inizia_debriefing(email)
        m.domanda_debriefing(email, "it")
        assert m.stato(email).in_corso.domanda not in (bacino[0], bacino[1])
        provati += 1
    assert provati == 12


def test_ripasso_voce_scomparsa_errore_esplicito(dati_config, tmp_path, orologio):
    m = motore_da(dati_config, tmp_path, orologio)
    sbaglia_prima_striscia(m, "P1.3")
    orologio.avanza(25)
    m.inizia_debriefing(EMAIL)
    st = m.stato(EMAIL)
    st.da_rivedere = []
    m.archivio.salva(st)
    with pytest.raises(ErroreDati, match="assente dalle cose da rivedere"):
        m.domanda_debriefing(EMAIL, "it")


# ---------------------------------------------------------------- nuovo tentativo


def _tentativo_precedente(m: Motore, email: str, pid: str) -> list[str]:
    st = m.stato(email)
    precedenti = m._strisce(st, pid, 1).domande
    st.spicchi[pid] = StatoSpicchio(pillola=pid, tentativo=1, strisce=precedenti, stato="non_superato")
    m.archivio.salva(st)
    return precedenti


@pytest.mark.parametrize("livello", [1, 2])
def test_nuovo_tentativo_preferisce_le_non_viste(dati_config, tmp_path, orologio, livello):
    m = motore_da(dati_config, tmp_path, orologio, livello)
    assert m.preferisci_non_viste is True
    minimo = m.cfg.prendi("percorso", "strisce_per_concetto", "minimo")
    pillole = [p.id for p in m.cat.corso.pillole() if genera_strisce(m.cat, p.id, "x", 1).erogabile]
    controlli = 0
    for pid in pillole:
        email = f"{pid}@esempio.it"
        viste = _tentativo_precedente(m, email, pid)
        nuove = m.inizia_spicchio(email, pid)
        assert nuove["tentativo"] == 2
        seconde = m.stato(email).spicchi[pid].strisce
        for concetto in m.cat.pillola(pid).concetti:
            bacino = {d.id for d in m.cat.domande_erogabili(pid) if d.concetto_principale == concetto}
            mie = [d for d in seconde if d in bacino]
            non_viste = bacino - set(viste)
            if len(non_viste) >= minimo:
                assert not set(mie) & set(viste), (pid, concetto)
            else:
                assert non_viste <= set(mie) and len(mie) == minimo, (pid, concetto)
            controlli += 1
    assert controlli > len(pillole)


def test_nuovo_tentativo_riproducibile_e_storico_se_spento(dati_config, tmp_path, orologio):
    acceso = motore_da(dati_config, tmp_path, orologio, livello=2, nome="acceso")
    spento = motore_da(dati_config, tmp_path, orologio, livello=2, nome="spento",
                       **{"percorso.nuovo_tentativo_preferisce_non_viste": False})
    pid = "PO2.2"
    _tentativo_precedente(acceso, EMAIL, pid)
    _tentativo_precedente(spento, EMAIL, pid)
    st_a, st_s = acceso.stato(EMAIL), spento.stato(EMAIL)
    a1, a2 = acceso._strisce(st_a, pid, 2).domande, acceso._strisce(st_a, pid, 2).domande
    assert a1 == a2  # deterministico per seme e tentativo
    storico = genera_strisce(spento.cat, pid, spento._seme_giro(st_s), 2)
    assert spento._strisce(st_s, pid, 2).domande == storico.domande
    # primo tentativo: nessuna domanda vista, risultato identico allo storico anche da acceso
    assert acceso._strisce(st_a, pid, 1).domande == genera_strisce(acceso.cat, pid, acceso._seme_giro(st_a), 1).domande


def test_genera_strisce_completa_il_minimo_con_le_viste(catalogo_vero):
    pid = "P1.3"
    minimo = catalogo_vero.cfg.prendi("percorso", "strisce_per_concetto", "minimo")
    tutte = [d.id for d in catalogo_vero.domande_erogabili(pid)]
    s = genera_strisce(catalogo_vero, pid, "x", 2, viste=tutte)
    assert s.erogabile
    for concetto in catalogo_vero.pillola(pid).concetti:
        assert sum(1 for d in s.domande if catalogo_vero.domanda(d).concetto_principale == concetto) == minimo
    assert s.domande == genera_strisce(catalogo_vero, pid, "x", 2, viste=tutte).domande


# ---------------------------------------------------------------- riscontro dopo l'errore


@pytest.mark.parametrize("livello, pid", [(1, "P1.3"), (2, "PO1.1")])
def test_riscontro_solo_perche(dati_config, tmp_path, orologio, livello, pid):
    m = motore_da(dati_config, tmp_path, orologio, livello, **{"domande.riscontro_dopo_errore": "solo_perche"})
    m.inizia_spicchio(EMAIL, pid)
    m.domanda_spicchio(EMAIL, pid, "it")
    e, e2 = rispondi_errore(m, EMAIL, "quasi", l2_giusta=False)
    assert e["corretta"] is False
    assert "risposta_corretta" not in e and "posizione_corretta" not in e
    # A.3.3: segue il livello 2; il perche' del livello 1 arriva con l'esito del livello 2
    assert e["prossimo"] == "livello2" and e["scelta"]["spiegazione"] and e["scelta"]["tipo_distrattore"] == "quasi"
    assert e2["livello"] == 2 and e2["corretta"] is False and e2["perche"] and e2["perche_livello1"]
    assert "risposta_corretta" not in e2 and "posizione_corretta" not in e2
    m.domanda_spicchio(EMAIL, pid, "it")
    giusta = m.rispondi(EMAIL, posizione(m, EMAIL, True), "it")
    assert giusta["corretta"] is True and "risposta_corretta" in giusta and "posizione_corretta" in giusta


def test_riscontro_opzione_e_perche_storico(dati_config, tmp_path, orologio):
    # V4-REGOLE: il default e' ora "solo_perche" (A.1.1); il comportamento storico si prova impostandolo
    assert dati_config["domande"]["riscontro_dopo_errore"] == "solo_perche"
    motore = motore_da(dati_config, tmp_path, orologio, **{"domande.riscontro_dopo_errore": "opzione_e_perche"})
    assert motore.riscontro == "opzione_e_perche"
    motore.inizia_spicchio(EMAIL, "P1.3")
    motore.domanda_spicchio(EMAIL, "P1.3", "it")
    e, e2 = rispondi_errore(motore, EMAIL, "quasi")
    assert e["risposta_corretta"]["testo"] and e["posizione_corretta"] >= 1 and e2["perche_livello1"]


# ---------------------------------------------------------------- valori non ammessi


@pytest.mark.parametrize("percorso, valore, atteso", [
    ("ripasso.politica_domanda", "altra", "ripasso.politica_domanda 'altra' non prevista: valori ammessi"),
    ("domande.riscontro_dopo_errore", "niente", "domande.riscontro_dopo_errore 'niente' non prevista"),
    ("percorso.nuovo_tentativo_preferisce_non_viste", "si", "nuovo_tentativo_preferisce_non_viste"),
])
def test_valori_non_ammessi_fermano_l_avvio(dati_config, tmp_path, orologio, percorso, valore, atteso):
    with pytest.raises(ErroreConfigurazione, match=atteso):
        motore_da(dati_config, tmp_path, orologio, **{percorso: valore})


def test_chiave_mancante_ferma_l_avvio(dati_config, tmp_path, orologio):
    dati = copy.deepcopy(dati_config)
    del dati["ripasso"]["politica_domanda"]
    with pytest.raises(ErroreConfigurazione, match="ripasso.politica_domanda"):
        Motore(Catalogo(config_da(dati)), Archivio(tmp_path / "x"), orologio)


# ---------------------------------------------------------------- revisione: candidate del ripasso


def _bacino(m: Motore, pid: str, quante: int | None = None) -> tuple[str, list[str]]:
    """Primo concetto della pillola e le sue domande erogabili; con `quante` le altre diventano non erogabili."""
    concetto = m.cat.pillola(pid).concetti[0]
    bacino = sorted(d.id for d in m.cat.domande_erogabili(pid) if d.concetto_principale == concetto)
    if quante is not None:
        assert len(bacino) >= quante
        for did in bacino[quante:]:
            m.cat.motivi_non_erogabile[did] = ["tolta dalla prova"]
        bacino = bacino[:quante]
    return concetto, bacino


def _stato_con_voci(m: Motore, email: str, pid: str, concetto: str, voci: list[str], orologio,
                    spicchio: StatoSpicchio | None = None, convalescenza: bool = False):
    st = m.stato(email)
    st.da_rivedere = [DaRivedere(domanda=v, concetto=concetto, pillola=pid, gradino=0, scadenza=orologio())
                      for v in voci]
    if spicchio is not None:
        st.spicchi[pid] = spicchio
    st.convalescenza = convalescenza
    m.archivio.salva(st)
    m.inizia_debriefing(email)


def test_ripasso_non_usa_le_domande_ancora_da_fare_nello_spicchio(dati_config, tmp_path, orologio):
    """Convalescenza a meta' spicchio: l'alternativa non anticipa le strisce che lo studente deve ancora fare."""
    m = motore_da(dati_config, tmp_path, orologio, livello=2)
    pid = "PO2.2"
    concetto, bacino = _bacino(m, pid)
    assert len(bacino) >= 3
    for i in range(10):
        email = f"conv{i}@esempio.it"
        sp = StatoSpicchio(pillola=pid, tentativo=1, strisce=[bacino[0]] + bacino[1:-1], indice=1)
        _stato_con_voci(m, email, pid, concetto, [bacino[0]], orologio, spicchio=sp, convalescenza=True)
        v = m.domanda_debriefing(email, "it")
        assert m.stato(email).in_corso.domanda == bacino[-1] and v["stessa_domanda"] is False


def test_ripasso_senza_candidate_fuori_dallo_spicchio_dichiara_stessa_domanda(dati_config, tmp_path, orologio):
    m = motore_da(dati_config, tmp_path, orologio, livello=2)
    pid = "PO2.2"
    concetto, bacino = _bacino(m, pid)
    sp = StatoSpicchio(pillola=pid, tentativo=1, strisce=bacino, indice=1)
    _stato_con_voci(m, EMAIL, pid, concetto, [bacino[0]], orologio, spicchio=sp, convalescenza=True)
    v = m.domanda_debriefing(EMAIL, "it")
    assert m.stato(EMAIL).in_corso.domanda == bacino[0] and v["stessa_domanda"] is True


def test_ripasso_preferisce_domande_fuori_dal_tentativo_corrente(dati_config, tmp_path, orologio):
    m = motore_da(dati_config, tmp_path, orologio, livello=2)
    pid = "PO2.2"
    concetto, bacino = _bacino(m, pid)
    for i in range(10):
        email = f"tent{i}@esempio.it"
        sp = StatoSpicchio(pillola=pid, tentativo=1, strisce=bacino[:-1], indice=len(bacino) - 1, stato="non_superato")
        _stato_con_voci(m, email, pid, concetto, [bacino[0]], orologio, spicchio=sp)
        m.domanda_debriefing(email, "it")
        assert m.stato(email).in_corso.domanda == bacino[-1]


def test_due_voci_dello_stesso_concetto_non_ricevono_la_stessa_alternativa(dati_config, tmp_path, orologio):
    m = motore_da(dati_config, tmp_path, orologio, livello=2)
    pid = "PO2.2"
    concetto, bacino = _bacino(m, pid, quante=3)
    _stato_con_voci(m, EMAIL, pid, concetto, bacino[:2], orologio)
    presentate = []
    for _ in range(2):
        m.domanda_debriefing(EMAIL, "it")
        presentate.append(m.stato(EMAIL).in_corso.domanda)
        rispondi_errore(m, EMAIL)
    assert presentate == [bacino[2], bacino[0]]
    assert m.stato(EMAIL).debriefing.alternative == {bacino[0]: bacino[2], bacino[1]: bacino[0]}


def test_stessa_domanda_falso_per_un_ripasso_salvato_prima_della_politica(dati_config, tmp_path, orologio):
    """Ripasso iniziato con la politica storica (in corso c'e' la domanda d'origine): ci sono alternative, quindi
    stessa_domanda resta false anche se la domanda mostrata e' quella d'origine."""
    vecchio = motore_da(dati_config, tmp_path, orologio, **{"ripasso.politica_domanda": "stessa_domanda"})
    did = sbaglia_prima_striscia(vecchio, "P1.3")
    apri_ripasso(vecchio, orologio)
    nuovo = Motore(vecchio.cat.__class__(config_da(dati_config)), vecchio.archivio, orologio)
    v = nuovo.domanda_debriefing(EMAIL, "it")
    assert nuovo.stato(EMAIL).in_corso.domanda == did and v["stessa_domanda"] is False


# ---------------------------------------------------------------- revisione: solo_perche ovunque


def test_solo_perche_vale_anche_per_riepilogo_e_rivedi(dati_config, tmp_path, orologio):
    m = motore_da(dati_config, tmp_path, orologio, **{"domande.riscontro_dopo_errore": "solo_perche"})
    assert m.modalita_alpha()
    m.inizia_spicchio(EMAIL, "P1.3")
    m.domanda_spicchio(EMAIL, "P1.3", "it")
    rispondi_errore(m, EMAIL, "quasi", l2_giusta=False)  # prima striscia: livello 1 e (A.3.3) livello 2 sbagliati
    m.domanda_spicchio(EMAIL, "P1.3", "it")
    m.rispondi(EMAIL, posizione(m, EMAIL, True), "it")  # seconda striscia: livello 1 giusto, livello 2 non risposto
    sbagliata = m.rivedi_risposta(EMAIL, "P1.3", 0, "it")
    sbagliata_l2 = m.rivedi_risposta(EMAIL, "P1.3", 1, "it")
    giusta = m.rivedi_risposta(EMAIL, "P1.3", 2, "it")
    assert "posizione_corretta" not in sbagliata and "posizione_corretta" not in sbagliata_l2
    assert giusta["posizione_corretta"] == giusta["posizione_scelta"]
    voci = m.riepilogo_spicchio(EMAIL, "P1.3", "it")["voci"]
    for voce in voci:
        for liv in voce["livelli"]:
            assert ("risposta_giusta" in liv) == (liv["corretta"] is True), (voce["domanda"], liv["livello"])
    assert voci[1]["livelli"][0]["corretta"] is True and "risposta_giusta" not in voci[1]["livelli"][1]


def test_opzione_e_perche_riepilogo_e_rivedi_invariati(dati_config, tmp_path, orologio):
    # V4-REGOLE: con il default nuovo ("solo_perche") il comportamento storico si prova impostandolo
    motore = motore_da(dati_config, tmp_path, orologio, **{"domande.riscontro_dopo_errore": "opzione_e_perche"})
    motore.inizia_spicchio(EMAIL, "P1.3")
    motore.domanda_spicchio(EMAIL, "P1.3", "it")
    motore.rispondi(EMAIL, posizione(motore, EMAIL, False, "quasi"), "it")
    assert "posizione_corretta" in motore.rivedi_risposta(EMAIL, "P1.3", 0, "it")
    assert all("risposta_giusta" in liv for v in motore.riepilogo_spicchio(EMAIL, "P1.3", "it")["voci"]
               for liv in v["livelli"])
