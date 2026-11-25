"""Il finale pieno scatta quando l'esercizio 16 e' superato DAVVERO (LOTTO 3, pacchetto D del progetto O10).

Diversamente da tests/test_finali_officina.py (che passa a corso/finale.py un insieme di esercizi superati scritto a
mano), qui il progetto pratico passa dal motore vero degli esercizi dell'Officina: i file della soluzione di chi ha
fatto SOLO i nuclei (i pezzi pronti restano come arrivano) vengono salvati e verificati, e l'elenco degli esercizi
superati del motore alimenta il finale, come fa corso/app.py.
"""
from __future__ import annotations

import json

from conftest import EMAIL
from corso.config import RADICE_PROGETTO
from esercizi.motore.configurazione import carica_laboratorio
from esercizi.motore.esecutore import MotoreEsercizi
from esercizi.tests import soluzioni_officina_v2 as SOL
from esercizi.tests.conftest import orologio as orologio_esercizi
from test_finali_officina import costruisci, teoria_completa


def motore_esercizi(tmp_path) -> MotoreEsercizi:
    cfg = carica_laboratorio(RADICE_PROGETTO / "esercizi" / "config" / "officina.json",
                             sostituzioni={"cartella_stato": str(tmp_path / "officina")}, ambiente={})
    return MotoreEsercizi(cfg, orologio_esercizi)


def test_esercizio_16_superato_dal_correttore_porta_al_finale_pieno(dati_config, tmp_path, orologio):
    numero = dati_config["officina"]["esercizi_per_unita"]["O10"]
    me = motore_esercizi(tmp_path)
    try:
        superati = lambda email: {v["numero"] for v in me.elenco(email, "it") if v["superato"]}  # noqa: E731 (come corso/app.py)
        f, m, g = costruisci(dati_config, tmp_path, orologio, superati)
        teoria_completa(m, g, f)
        # partenza: il correttore non lo supera, il finale e' quello ridotto
        assert not me.verifica(EMAIL, numero)["superato"]
        assert f.stato(EMAIL, "it")["tipo"] == "ridotto"
        # solo pezzi di nucleo, senza nemmeno il comando pronto dell'impronta: sopra la soglia, finale pieno
        versioni = json.loads(SOL.versioni_o10())
        versioni["impronta"] = "0" * 64
        consegna = json.loads(SOL.consegna_o10())
        next(x for x in consegna["voci"] if x["controllo"] == "t3_impronta")["spuntata"] = False
        SOL.risolvi_v2(me, EMAIL, numero, file={"versioni.json": json.dumps(versioni), "CONSEGNA.json": json.dumps(consegna)})
        v = me.verifica(EMAIL, numero)
        assert v["superato"] and v["voto"] < 100, v["voto"]
        stato = f.stato(EMAIL, "it")
        assert stato["tipo"] == "pieno" and stato["pratico"] == {"esercizio": numero, "disponibile": True, "superato": True}
    finally:
        me.chiudi()
