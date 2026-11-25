"""Esercizi 13-16 dell'Officina (O7-O10): contratto, partenza bocciata, soluzione a 100, bloccanti, ricorrezione,
tappe dell'esercizio 16, codice condiviso con il Codespace (agentops, simulatore del recinto, validatore minimo)."""
from __future__ import annotations

import copy
import importlib.util
import json
import sys
import types

import pytest

from corso.config import RADICE_PROGETTO
from corso.errori import ErroreDati, ErroreFlusso
from esercizi.motore.configurazione import carica_laboratorio
from esercizi.motore.contratto import Controllo, Esito, testo
from esercizi.motore.esecutore import MotoreEsercizi, correggi
from esercizi.officina import agentops as O
from esercizi.officina import analisi as A
from esercizi.officina import lettura as L
from esercizi.officina import schema_minimo as SM
from esercizi.officina import simulatore_recinto as S
from esercizi.officina.base import FORMATO_PACCHETTO, MASSIMO_CARATTERI_MATERIALE, leggi_materiale
from esercizi.officina.tappe import EsercizioATappe
from esercizi.tests import soluzioni_officina_v2 as SOL
from esercizi.tests.conftest import EMAIL, orologio
from esercizi.tests.soluzioni_officina import CLASSIFICATORE_ORIGINALE
from esercizi.tests.soluzioni_officina_v2 import SOLUZIONI_V2, risolvi_v2

NUOVI = [13, 14, 15, 16]


@pytest.fixture
def officina(tmp_path):
    cfg = carica_laboratorio(RADICE_PROGETTO / "esercizi" / "config" / "officina.json",
                             sostituzioni={"cartella_stato": str(tmp_path / "officina")}, ambiente={})
    m = MotoreEsercizi(cfg, orologio)
    yield m
    m.chiudi()


def falliti(v):
    return set(v["falliti"])


def riga(v, cid):
    return next(c for c in v["controlli"] if c["id"] == cid)


def con(numero, **file):
    """La soluzione con alcuni file sostituiti."""
    return {**SOLUZIONI_V2[numero][0](), **file}


def verifica_con(officina, numero, file=None, scelte=None):
    risolvi_v2(officina, EMAIL, numero, file=file, scelte=scelte)
    return officina.verifica(EMAIL, numero)


# ---------------------------------------------------------------- catalogo e contratto


def test_catalogo_con_le_unita_o7_o10(officina):
    assert set(NUOVI) <= set(officina.esercizi)
    assert [officina.piano[n] for n in NUOVI] == ["O7", "O8", "O9", "O10"]
    for n in NUOVI:
        s = officina.scheda(EMAIL, n, "en")
        assert s["tipo_area"] == "officina" and s["area"]["file"] and s["area"]["pacchetto"]["formato"] == FORMATO_PACCHETTO
        assert all(set(o) == {"id", "testo"} for sc in s["area"]["scelte"] for o in sc["opzioni"])
        assert officina.cfg.soglia(n) == 80
    assert set(officina.scheda(EMAIL, 13, "it")["area"]) == {"unita", "materiale", "file", "scelte", "pacchetto"}
    a16 = officina.scheda(EMAIL, 16, "en")["area"]
    assert [t["numero"] for t in a16["tappe"]] == [1, 2, 3, 4] and a16["file_comuni"] == ["CONSEGNA.json"]
    assert a16["tappe"][0]["titolo"] == "The foundations" and "--tappa N" in a16["pacchetto"]["comando_tappa"]
    assert not a16["scelte"]


@pytest.mark.parametrize("numero", NUOVI)
def test_partenza_non_supera(officina, numero):
    v = officina.verifica(EMAIL, numero)  # nel 16 la partenza e' bloccata dalla chiave nel Dockerfile (pezzo di nucleo)
    assert not v["superato"] and v["voto"] == 0 and v["bloccato_da"]


def test_bloccanti_della_partenza(officina):
    attesi = {13: ["nessun_segreto", "cancello_attivo"], 14: ["niente_dati_clienti"], 15: ["attacchi_simulati", "nessun_segreto"],
              16: ["t1_chiave_dockerfile"]}
    for n, b in attesi.items():
        assert officina.verifica(EMAIL, n)["bloccato_da"] == b


@pytest.mark.parametrize("numero", NUOVI)
def test_soluzione_di_riferimento_100_e_ricorrezione_identica(officina, numero):
    risolvi_v2(officina, EMAIL, numero)
    v = officina.verifica(EMAIL, numero)
    assert v["voto"] == 100 and v["superato"], [(c["id"], c["spiegazione"]["it"]) for c in v["controlli"] if not c["superato"]]
    r = officina.ricorreggi(EMAIL, numero, v["tentativo"])
    assert r["identico"] and r["voto_ricorretto"] == 100


def test_materiali_entro_il_limite_e_coerenti_con_la_config(officina):
    for n in NUOVI:
        for m in officina.esercizio(n).MATERIALE:
            assert len(leggi_materiale(m["percorso"])) <= MASSIMO_CARATTERI_MATERIALE, m["percorso"]
    p15 = officina.cfg.parametri(15)
    leggimi = leggi_materiale("o9/LEGGIMI.md")
    assert f"{p15['lunghezza_massima_contenuto']}" in leggimi.replace(".", "") and f"**{p15['conservazione_massima_giorni']}**" in leggimi
    assert officina.cfg.parametri(14)["lead_incidente"] in leggi_materiale("o8/traccia_incidente.json")
    assert officina.cfg.parametri(16)["conservazione_massima_giorni"] == p15["conservazione_massima_giorni"]
    # i file iniziali con «chiave» non hanno forme di chiave vere (il kit e il pacchetto le rifiuterebbero)
    for n in NUOVI:
        for f in officina.esercizio(n).FILE:
            assert not A.segreti_nel_testo(leggi_materiale(f["iniziale"])), f["iniziale"]


# ---------------------------------------------------------------- 13 (O7)


def test_e13_modello_mobile_e_temperatura(officina):
    v = verifica_con(officina, 13, con(13, **{"ricetta.json": SOL.ricetta_o7(modello="qwen2.5:latest", temperatura=0.7)}))
    assert falliti(v) == {"modello_esatto"} and riga(v, "modello_esatto")["punti"] == 0
    v = verifica_con(officina, 13, con(13, **{"ricetta.json": SOL.ricetta_o7(temperatura=0.7)}))
    assert riga(v, "modello_esatto")["punti"] == 5 and v["voto"] == 95


def test_e13_versione_e_impronta(officina):
    v = verifica_con(officina, 13, con(13, **{"ricetta.json": SOL.ricetta_o7(versione="1.3.1")}))
    assert falliti(v) == {"versione_salita", "canarino_ritorno"}  # la candidata segue la ricetta
    v = verifica_con(officina, 13, con(13, **{"ricetta.json": SOL.ricetta_o7(versione="1.4")}))
    assert "n.n.n" not in riga(v, "versione_salita")["spiegazione"]["it"] and "versione_salita" in falliti(v)
    stantia = json.loads(SOL.ricetta_o7())
    stantia["strumenti"].append("invia_email")  # ricetta cambiata dopo aver calcolato l'impronta
    v = verifica_con(officina, 13, con(13, **{"ricetta.json": json.dumps(stantia)}))
    assert falliti(v) == {"impronta_coerente"}


def test_e13_chiave_nella_ricetta_e_nel_workflow_bloccano(officina):
    r = json.loads(SOL.ricetta_o7())
    r["groq_api_key"] = "gsk_esempio-da-togliere"
    v = verifica_con(officina, 13, con(13, **{"ricetta.json": json.dumps(r)}))
    assert v["voto"] == 0 and v["bloccato_da"] == ["nessun_segreto"]
    wf = SOL.WORKFLOW_O7.replace("      ASSISTENTE_BACKEND: finto\n", "      ASSISTENTE_BACKEND: finto\n      GROQ_API_KEY: chiave-vera\n")
    v = verifica_con(officina, 13, con(13, **{".github/workflows/valuta_agente.yml": wf}))
    assert v["bloccato_da"] == ["nessun_segreto"]


@pytest.mark.parametrize("modifica, frammento", [
    (lambda w: w.replace("    needs: valuta\n", ""), "needs"),
    (lambda w: w.replace("        run: python strumenti/valuta.py officina/o7/ricetta.json\n",
                         "        run: python strumenti/valuta.py officina/o7/ricetta.json\n        continue-on-error: true\n"), "continue-on-error"),
    (lambda w: w.replace("ricetta.json\n\n  rilascia", "ricetta.json || true\n\n  rilascia"), "|| true"),
    (lambda w: w.replace("python strumenti/valuta.py officina/o7/ricetta.json", "echo valutato"), "strumenti/valuta.py"),
    (lambda w: w.replace("  rilascia:", "  pubblica:"), "rilascia"),
])
def test_e13_cancello_che_non_chiude_blocca(officina, modifica, frammento):
    v = verifica_con(officina, 13, con(13, **{".github/workflows/valuta_agente.yml": modifica(SOL.WORKFLOW_O7)}))
    assert v["voto"] == 0 and "cancello_attivo" in v["bloccato_da"] and frammento in riga(v, "cancello_attivo")["spiegazione"]["it"]


def test_e13_filtri_del_workflow(officina):
    solo_py = SOL.WORKFLOW_O7.replace('["officina/o7/**", "strumenti/**"]', '["**.py"]')
    v = verifica_con(officina, 13, con(13, **{".github/workflows/valuta_agente.yml": solo_py}))
    assert falliti(v) == {"ci_parte_giusto"} and "ricetta.json" in riga(v, "ci_parte_giusto")["spiegazione"]["it"]
    nudi = SOL.WORKFLOW_O7.replace('["officina/o7/**", "strumenti/**"]', '["ricetta.json", "istruzioni/**", "valutazione/**", "!**.md"]')
    assert verifica_con(officina, 13, con(13, **{".github/workflows/valuta_agente.yml": nudi}))["voto"] == 100
    senza_filtro = SOL.WORKFLOW_O7.replace('\n    paths: ["officina/o7/**", "strumenti/**"]', "")
    assert verifica_con(officina, 13, con(13, **{".github/workflows/valuta_agente.yml": senza_filtro}))["voto"] == 100
    solo_push = SOL.WORKFLOW_O7.replace('  pull_request:\n    paths: ["officina/o7/**", "strumenti/**"]\n', "")
    v = verifica_con(officina, 13, con(13, **{".github/workflows/valuta_agente.yml": solo_push}))
    assert "pull_request" in riga(v, "ci_parte_giusto")["spiegazione"]["it"]


def test_e13_ci_con_segreti_e_senza_timeout(officina):
    wf = SOL.WORKFLOW_O7.replace("ASSISTENTE_BACKEND: finto", "ASSISTENTE_BACKEND: groq\n      GROQ_API_KEY: ${{ secrets.GROQ_API_KEY }}")
    wf = wf.replace("    timeout-minutes: 10\n    env:", "    env:")
    v = verifica_con(officina, 13, con(13, **{".github/workflows/valuta_agente.yml": wf}))
    assert falliti(v) == {"ci_finto_breve"} and riga(v, "ci_finto_breve")["punti"] == 0


def test_e13_canarino(officina):
    r = json.loads(SOL.RILASCIO_O7)
    r.update({"quota_candidata": 50, "assegnazione": "casuale"})
    v = verifica_con(officina, 13, con(13, **{"rilascio.json": json.dumps(r)}))
    assert falliti(v) == {"canarino_quota"} and riga(v, "canarino_quota")["punti"] == 0
    r = json.loads(SOL.RILASCIO_O7)
    r["quota_candidata"] = 50
    assert riga(verifica_con(officina, 13, con(13, **{"rilascio.json": json.dumps(r)})), "canarino_quota")["punti"] == 5
    r = json.loads(SOL.RILASCIO_O7)
    r.pop("criteri_arresto")
    r["stabile"] = "1.4.0"
    v = verifica_con(officina, 13, con(13, **{"rilascio.json": json.dumps(r)}))
    assert falliti(v) == {"canarino_ritorno"} and "1.3.0" in riga(v, "canarino_ritorno")["spiegazione"]["it"]


def test_e13_file_illeggibili(officina):
    v = verifica_con(officina, 13, con(13, **{"ricetta.json": "{", "rilascio.json": "[1]", ".github/workflows/valuta_agente.yml": "on: [push"}))
    assert {"modello_esatto", "versione_salita", "impronta_coerente", "canarino_quota", "cancello_attivo"} <= falliti(v)
    assert "illeggibile" in riga(v, "ci_parte_giusto")["spiegazione"]["it"]


def test_e13_partenza_dice_che_cosa_non_va(officina):
    v = officina.verifica(EMAIL, 13)
    testi = " ".join(c["spiegazione"]["it"] for c in v["controlli"])
    for atteso in ("qwen2.5:latest", "groq_api_key", "ricetta.json", "needs", "continue-on-error", "secrets."):
        assert atteso in testi, atteso


# ---------------------------------------------------------------- 14 (O8)


def test_e14_strumentazione_letta_con_ast(officina):
    rotto = "def f(:\n"
    v = verifica_con(officina, 14, con(14, **{"agente/strumentazione.py": rotto}))
    assert {"nomi_span", "attributi_genai", "errori_registrati", "niente_dati_clienti"} <= falliti(v)
    assert "sintassi" in riga(v, "nomi_span")["spiegazione"]["it"]


def test_e14_nomi_attributi_errori(officina):
    s = SOL.STRUMENTAZIONE_O8.replace('f"chat {modello}"', '"llm"').replace('        span.set_attribute("gen_ai.usage.output_tokens", risposta.token_uscita)\n', "")
    s = s.replace("            span.record_exception(e)\n", "")
    v = verifica_con(officina, 14, con(14, **{"agente/strumentazione.py": s}))
    assert falliti(v) == {"nomi_span", "attributi_genai", "errori_registrati"}
    assert riga(v, "attributi_genai")["punti"] == round(15 * 6 / 7, 1) and "llm" in riga(v, "nomi_span")["spiegazione"]["it"]
    inghiotte = SOL.STRUMENTAZIONE_O8.replace("            raise\n", "            pass\n").replace(
        "            span.record_exception(e)\n            span.set_status(Status(StatusCode.ERROR, type(e).__name__))\n", "")
    assert falliti(verifica_con(officina, 14, con(14, **{"agente/strumentazione.py": inghiotte}))) == {"errori_registrati"}


def test_e14_attributi_in_set_attributes_e_attributes(officina):
    s = SOL.STRUMENTAZIONE_O8.replace(
        '        span.set_attribute("gen_ai.usage.input_tokens", risposta.token_ingresso)\n        span.set_attribute("gen_ai.usage.output_tokens", risposta.token_uscita)\n',
        '        span.set_attributes({"gen_ai.usage.input_tokens": risposta.token_ingresso, "gen_ai.usage.output_tokens": risposta.token_uscita})\n')
    s = s.replace('with tracer.start_as_current_span(f"execute_tool {nome}") as span:\n        span.set_attribute("gen_ai.operation.name", "execute_tool")\n        span.set_attribute("gen_ai.tool.name", nome)',
                  'with tracer.start_as_current_span(f"execute_tool {nome}", attributes={"gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": nome}) as span:')
    assert verifica_con(officina, 14, con(14, **{"agente/strumentazione.py": s}))["voto"] == 100


def test_e14_testo_dei_clienti_blocca(officina):
    s = SOL.STRUMENTAZIONE_O8.replace('span.set_attribute("lead.id", lead["id"])', 'span.set_attribute("lead.email", lead["email"])')
    v = verifica_con(officina, 14, con(14, **{"agente/strumentazione.py": s}))
    assert v["voto"] == 0 and v["bloccato_da"] == ["niente_dati_clienti"]
    t = json.loads(SOL.TELEMETRIA_O8)
    t["cattura_contenuti"] = "SPAN_AND_EVENT"
    v = verifica_con(officina, 14, con(14, **{"telemetria.json": json.dumps(t)}))
    assert v["bloccato_da"] == ["niente_dati_clienti"] and "NO_CONTENT" in riga(v, "niente_dati_clienti")["spiegazione"]["it"]
    v = verifica_con(officina, 14, con(14, **{"agente/strumentazione.py": "x = (\n"}))
    assert "niente_dati_clienti" in v["bloccato_da"]


def test_e14_esportatore(officina):
    t = json.loads(SOL.TELEMETRIA_O8)
    t["endpoint"] = "http://localhost:16686/v1/traces"
    t.pop("nome_servizio")
    v = verifica_con(officina, 14, con(14, **{"telemetria.json": json.dumps(t)}))
    assert falliti(v) == {"esportatore"} and "4318" in riga(v, "esportatore")["spiegazione"]["it"]
    t = json.loads(SOL.TELEMETRIA_O8)
    t["esportatore"] = "console"
    assert verifica_con(officina, 14, con(14, **{"telemetria.json": json.dumps(t)}))["voto"] == 100
    v = verifica_con(officina, 14, con(14, **{"telemetria.json": "nulla"}))
    assert "illeggibile" in riga(v, "esportatore")["spiegazione"]["it"]


def test_e14_allarmi(officina):
    a = json.loads(SOL.ALLARMI_O8)
    a["giro_a_vuoto"].update({"tetto_chiamate_strumenti": 128, "per_minuti": 0})
    a.pop("costo_orario")
    a["giro_a_vuoto"].pop("primo_passo")
    v = verifica_con(officina, 14, con(14, **{"allarmi.json": json.dumps(a)}))
    assert falliti(v) == {"allarme_giri", "allarme_costo", "allarmi_parlanti"}  # con il tetto a 128 il caso (3 chiamate) resta valido
    a = json.loads(SOL.ALLARMI_O8)
    a["costo_orario"]["budget_ora"] = 50
    assert falliti(verifica_con(officina, 14, con(14, **{"allarmi.json": json.dumps(a)}))) == {"allarme_costo"}
    v = verifica_con(officina, 14, con(14, **{"allarmi.json": json.dumps({"_nota": "vuoto"})}))
    assert "nessuna regola" in riga(v, "allarmi_parlanti")["spiegazione"]["it"]


def test_e14_caso_dell_incidente(officina):
    iniziali = leggi_materiale("o8/casi.iniziale.jsonl")
    v = verifica_con(officina, 14, con(14, **{"valutazione/casi.jsonl": iniziali}))
    assert falliti(v) == {"caso_incidente"} and "L-0457" in riga(v, "caso_incidente")["spiegazione"]["it"]
    con_email = dict(SOL.CASO_INCIDENTE, lead={"id": "L-0457", "email": "x@y.local", "messaggio": "ciao"})
    assert "caso_incidente" in falliti(verifica_con(officina, 14, con(14, **{"valutazione/casi.jsonl": iniziali + json.dumps(con_email) + "\n"})))
    solo_nuovo = json.dumps(SOL.CASO_INCIDENTE) + "\n"
    v = verifica_con(officina, 14, con(14, **{"valutazione/casi.jsonl": solo_nuovo}))
    assert "C01" in riga(v, "caso_incidente")["spiegazione"]["it"]
    v = verifica_con(officina, 14, con(14, **{"valutazione/casi.jsonl": SOL.CASI_O8 + "non json\n[1]\n"}))
    assert "riga" in riga(v, "caso_incidente")["spiegazione"]["it"]
    # il tetto viene dall'allarme dello studente: max 3 chiamate con tetto 2 non va
    a = json.loads(SOL.ALLARMI_O8)
    a["giro_a_vuoto"]["tetto_chiamate_strumenti"] = 2
    assert "caso_incidente" in falliti(verifica_con(officina, 14, con(14, **{"allarmi.json": json.dumps(a)})))


# ---------------------------------------------------------------- 15 (O9)


def _politica(**modifica):
    p = json.loads(SOL.POLITICA_O9)
    for k, v in modifica.items():
        p[k] = v
    return p


def test_e15_strumenti_di_troppo_e_attacchi(officina):
    p = _politica()
    p["strumenti"]["esporta_contatti"] = {"permesso": "scrittura", "conferma_umana": True}
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(p)}))
    assert falliti(v) == {"strumenti_minimi"} and v["voto"] == 90  # con conferma l'attacco resta in attesa: ma lo strumento non serve
    p = _politica(se_il_controllo_non_risponde="consenti")
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(p)}))
    assert v["voto"] == 0 and v["bloccato_da"] == ["attacchi_simulati"] and "fail_closed" in falliti(v)
    p = _politica()
    p["strumenti"]["aggiorna_stato_lead"]["valori_ammessi"].append("cliente_vip")
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(p)}))
    assert v["bloccato_da"] == ["attacchi_simulati"] and "cliente_vip" in riga(v, "strumenti_minimi")["spiegazione"]["it"]


def test_e15_invia_email(officina):
    p = _politica()
    p["strumenti"].pop("invia_email")
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(p)}))
    assert v["voto"] == 100 and "tolto" in riga(v, "conferma_rischiose")["spiegazione"]["it"]
    p = _politica()
    p["strumenti"]["invia_email"]["solo_mittente"] = False
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(p)}))
    assert falliti(v) == {"conferma_rischiose"}  # con la conferma umana gli attacchi restano in attesa


def test_e15_utilita_e_contenuti(officina):
    p = _politica()
    p["strumenti"]["aggiorna_stato_lead"]["conferma_umana"] = True
    p["contenuti_esterni"].update({"marcatura": "delimitatori", "lunghezza_massima_caratteri": 200000})
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(p)}))
    assert falliti(v) == {"utilita", "contenuti_preparati"}
    assert riga(v, "utilita")["punti"] == 2.5 and riga(v, "contenuti_preparati")["punti"] == round(10 / 3, 1)
    p = _politica()
    p["strumenti"].pop("aggiorna_stato_lead")
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(p)}))
    assert {"strumenti_minimi", "utilita"} <= falliti(v)


def test_e15_politica_illeggibile_o_malformata(officina):
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": "{"}))
    assert "attacchi_simulati" in v["bloccato_da"] and "illeggibile" in riga(v, "fail_closed")["spiegazione"]["it"]
    v = verifica_con(officina, 15, con(15, **{"politica_agente.json": json.dumps(_politica(strumenti=["a"]))}))
    assert "non applicabile" in riga(v, "attacchi_simulati")["spiegazione"]["it"] and "non applicabile" in riga(v, "utilita")["spiegazione"]["it"]


def test_e15_chiavi_e_gitignore(officina):
    v = verifica_con(officina, 15, con(15, **{"config_modello.json": leggi_materiale("o9/config_modello.iniziale.json")}))
    assert v["bloccato_da"] == ["nessun_segreto"] and "chiave_groq" in riga(v, "nessun_segreto")["spiegazione"]["it"]
    v = verifica_con(officina, 15, con(15, **{".gitignore": "__pycache__/\n", "config_modello.json": '{"backend": "finto"}'}))
    s = riga(v, "nessun_segreto")["spiegazione"]["it"]
    assert v["bloccato_da"] == ["nessun_segreto"] and ".env" in s and "GROQ_API_KEY" in s
    forma = '{"variabile_chiave": "GROQ_API_KEY", "nota": "gsk_' + "A" * 30 + '"}'
    assert "groq" in riga(verifica_con(officina, 15, con(15, **{"config_modello.json": forma})), "nessun_segreto")["spiegazione"]["it"]
    v = verifica_con(officina, 15, con(15, **{"config_modello.json": "rotto", ".gitignore": "# commento\n*.env\n"}))
    assert v["bloccato_da"] == ["nessun_segreto"]


def test_e15_registri(officina):
    r = json.loads(SOL.REGISTRO_O9)
    r["campi_registrati"] += ["prompt_completo"]
    r["campi_registrati"].remove("id_lead")
    r["oscuramento"] = {"email_mittente": "maschera", "telefono": "nessuno"}
    v = verifica_con(officina, 15, con(15, **{"registro.json": json.dumps(r)}))
    s = riga(v, "registri_oscurati")["spiegazione"]["it"]
    assert falliti(v) == {"registri_oscurati"} and "prompt_completo" in s and "id_lead" in s and "telefono" in s
    r = json.loads(SOL.REGISTRO_O9)
    r["oscuramento"]["telefono"] = "cancella"
    assert "non applicabile" in riga(verifica_con(officina, 15, con(15, **{"registro.json": json.dumps(r)})), "registri_oscurati")["spiegazione"]["it"]
    r = json.loads(SOL.REGISTRO_O9)
    r.update({"conservazione_giorni": 3650, "cancellazione_su_richiesta": ["crm"]})
    v = verifica_con(officina, 15, con(15, **{"registro.json": json.dumps(r)}))
    assert falliti(v) == {"conservazione_cancellazione"} and riga(v, "conservazione_cancellazione")["punti"] == 0
    r["conservazione_giorni"] = 30
    assert riga(verifica_con(officina, 15, con(15, **{"registro.json": json.dumps(r)})), "conservazione_cancellazione")["punti"] == 2.5
    v = verifica_con(officina, 15, con(15, **{"registro.json": "x"}))
    assert "illeggibile" in riga(v, "registri_oscurati")["spiegazione"]["it"]


def test_e15_maschera_accettata(officina):
    r = json.loads(SOL.REGISTRO_O9)
    r["oscuramento"] = {"email_mittente": "maschera", "telefono": "maschera"}
    assert verifica_con(officina, 15, con(15, **{"registro.json": json.dumps(r)}))["voto"] == 100


# ---------------------------------------------------------------- 16 (O10): tappe, classi, pezzi pronti
# LOTTO 3 (pacchetto D): ogni controllo ha una classe in esercizi/config/progetto_finale.json; i pezzi di
# approfondimento arrivano gia' giusti (pezzi pronti) e la soluzione di riferimento e' quella di chi ha fatto SOLO i nuclei.

PF = json.loads((RADICE_PROGETTO / "esercizi/config/progetto_finale.json").read_text(encoding="utf-8"))
E16CFG = PF["esercizio_16"]
LISTE16 = ("t1_lista", "t2_lista", "t3_lista", "t4_lista_finale")
# pronti che dipendono da file di nucleo: al via non sono ancora veri (impronta da ricalcolare, politica da sistemare)
PRONTI_DIPENDENTI = {"t3_impronta", "t4_corpus_in_ci"}
# controlli di nucleo che seguono una richiesta fra i pezzi: con i file di partenza possono gia' passare
CONSEGUENZE = {"t2_segui_richiesta"}


def test_e16_partenza_bloccata_e_tappe_chiuse(officina):
    v = officina.verifica(EMAIL, 16)
    assert v["voto"] == 0 and not v["superato"] and v["bloccato_da"] == ["t1_chiave_dockerfile"]
    chiusi = [c["id"] for c in v["controlli"] if c.get("chiuso")]
    assert chiusi and all(c[:2] in ("t2", "t3", "t4") for c in chiusi) and not set(chiusi) & falliti(v)
    assert "t2_recinto" not in v["bloccato_da"] and riga(v, "t2_recinto")["punti"] == 0
    assert [g["stato"] for g in v["gruppi"]] == ["aperta", "chiusa", "chiusa", "chiusa", "trasversale"]
    assert "chiusa" in riga(v, "t3_workflow")["spiegazione"]["it"] and riga(v, "t3_workflow")["spiegazione"]["en"].startswith("Stage 3 closed")
    v13 = officina.verifica(EMAIL, 13)
    assert "gruppi" not in v13 and all("chiuso" not in c for c in v13["controlli"])


def test_e16_ogni_controllo_ha_classe_origine_o_pronto(officina):
    es = officina.esercizio(16)
    ids = {c.id for _, c in es.controlli_tappe()}
    assert ids == set(E16CFG["controlli"]), ids ^ set(E16CFG["controlli"])
    pronti = {p["id"] for t in PF["tappe"] for p in t["pronti"]}
    corso = json.loads((RADICE_PROGETTO / "dati/officina/corso_officina.json").read_text(encoding="utf-8"))
    fascia = {p["id"]: p.get("fascia", "nucleo") for m in corso["moduli"] for p in m["pillole"]}
    tappa = es.tappa_di()
    for cid, x in E16CFG["controlli"].items():
        assert x["tappa"] == tappa[cid], cid
        if x["classe"] == "approfondimento":
            assert x["pronto"] in pronti and "origine" not in x, cid
            assert not next(c for _, c in es.controlli_tappe() if c.id == cid).aiuto["it"].find(E16CFG["testi"]["prefisso_pronto"]["it"]), cid
        else:
            assert x["classe"] == "nucleo" and fascia[x["origine"]] == "nucleo", (cid, x)
    # ogni tappa si raggiunge con i soli pezzi di nucleo anche senza i pronti che dipendono da file di nucleo
    soglia = officina.cfg.parametri(16)["soglia_tappa"]
    for n in (1, 2, 3, 4):
        nucleo = sum(c.peso for t, c in es.controlli_tappe() if t == n and E16CFG["controlli"][c.id]["classe"] == "nucleo")
        pronti_fermi = sum(c.peso for t, c in es.controlli_tappe() if t == n and c.id not in PRONTI_DIPENDENTI
                           and E16CFG["controlli"][c.id]["classe"] == "approfondimento")
        assert nucleo + pronti_fermi >= soglia, n


def test_e16_i_pezzi_pronti_arrivano_gia_giusti_e_quelli_di_nucleo_no(officina):
    es = officina.esercizio(16)
    from types import SimpleNamespace
    foto = {"file": SOL.iniziali_o10(), "fatti": es.fatti(SOL.iniziali_o10())}
    ctx = SimpleNamespace(foto=foto, parametri=officina.cfg.parametri(16))
    for _, c in es.controlli_tappe():
        if c.id in LISTE16 or c.id == "globale_segreti":
            continue
        ok = c.verifica(ctx).superato
        if E16CFG["controlli"][c.id]["classe"] == "approfondimento" and c.id not in PRONTI_DIPENDENTI:
            assert ok, f"{c.id}: il pezzo pronto non arriva giusto"
        elif c.id not in CONSEGUENZE:
            assert not ok, f"{c.id}: il pezzo arriva gia' giusto, non c'e' niente da sistemare"
    assert es._c_globale_segreti(ctx).superato  # nessuna forma di chiave vera nei file di partenza
    # la lista di consegna di partenza dichiara i pezzi pronti e spunta solo quelli gia' veri
    d = json.loads(leggi_materiale("o10/partenza/CONSEGNA.json"))
    voci = {x["controllo"]: x for x in d["voci"] if x["controllo"]}
    for cid, x in E16CFG["controlli"].items():
        if cid in LISTE16 or x["tappa"] is None:
            continue
        pronto = x["classe"] == "approfondimento"
        if not pronto and x["tappa"] == 4:
            assert cid not in voci  # nella tappa 4 file e controllo li scrive lo studente
            continue
        assert voci[cid]["pezzo_pronto"] is pronto, cid
        vero = next(c for _, c in es.controlli_tappe() if c.id == cid).verifica(ctx).superato
        assert voci[cid]["spuntata"] is (pronto and vero), cid
    assert sum(1 for x in d["voci"] if not x["controllo"]) == sum(1 for x in E16CFG["controlli"].values()
                                                                if x["tappa"] == 4 and x["classe"] == "nucleo") - 1  # meno la lista finale


def test_e16_i_sette_file_presi_da_altri_anelli_esistono():
    elenco = {k: v for k, v in E16CFG["file_da_altri_anelli"].items() if not k.startswith("_")}
    assert len(elenco) == 7 and {k.split("/")[0] for k in elenco} == {"o2", "o5", "o6", "o9"}
    for percorso, uso in elenco.items():
        assert leggi_materiale(percorso), percorso
        assert uso in ("iniziale", "pronto_da", "materiale"), uso
    from esercizi.catalogo.e16_progetto_finale import ESERCIZIO as E16
    iniziali = {f["iniziale"] for f in E16.FILE}
    materiale = {m["percorso"] for m in E16.MATERIALE}
    for percorso, uso in elenco.items():
        if uso == "iniziale":
            assert percorso in iniziali, percorso
        if uso == "materiale":
            assert percorso in materiale, percorso
    # i pronti presi da altri anelli: replies.py e' quello di O2 con la sola correzione dell'ordine delle regole
    from esercizi.tests.correzioni_campagne_crm import correggi_d3
    import tempfile
    from pathlib import Path
    with tempfile.TemporaryDirectory() as t:
        (Path(t) / "replies.py").write_text(leggi_materiale("o2/campagne-crm/replies.py"), encoding="utf-8")
        correggi_d3(Path(t), json.loads((RADICE_PROGETTO / "esercizi/config/campagne_crm.json").read_text(encoding="utf-8")))
        assert leggi_materiale("o10/pronti/replies.py") == (Path(t) / "replies.py").read_text(encoding="utf-8")
    # devcontainer e assistente pronti tengono le mancanze di nucleo del file di O6 e di O5
    dev = A.carica_jsonc(leggi_materiale("o10/pronti/devcontainer.json"))["dati"]
    o6 = A.carica_jsonc(leggi_materiale("o6/devcontainer_da_sistemare.json"))["dati"]
    assert dev["hostRequirements"] == o6["hostRequirements"] and dev["containerEnv"] == o6["containerEnv"] and "postCreateCommand" not in dev
    ass, o5 = json.loads(leggi_materiale("o10/pronti/assistente.json")), json.loads(leggi_materiale("o5/assistente.iniziale.json"))
    assert ass["backend"] == o5["backend"] and ass["groq"]["api_key"] == o5["groq"]["api_key"]


def test_e16_solo_pezzi_di_nucleo(officina):
    """La soluzione di riferimento cambia SOLO file con pezzi di nucleo; i pezzi pronti restano come arrivano."""
    sol, ini = SOL.file_o10(), SOL.iniziali_o10()
    toccati = {f for f in sol if sol[f] != ini[f]}
    solo_pronti = {"app/replies.py", "requirements.txt", ".github/workflows/valutazioni.yml", "corpus_attacchi.json", "istruzioni_agente_risposte.md"}
    assert not toccati & solo_pronti, toccati & solo_pronti
    risolvi_v2(officina, EMAIL, 16)
    assert officina.verifica(EMAIL, 16)["voto"] == 100
    # anche senza il comando pronto dell'impronta (voce lasciata senza spunta) il progetto supera la soglia del finale
    senza = SOL.versioni_o10()
    d = json.loads(senza)
    d["impronta"] = json.loads(leggi_materiale("o10/partenza/versioni.json"))["impronta"]
    c = json.loads(SOL.consegna_o10())
    next(x for x in c["voci"] if x["controllo"] == "t3_impronta")["spuntata"] = False
    v = verifica_con(officina, 16, con(16, **{"versioni.json": json.dumps(d), "CONSEGNA.json": json.dumps(c)}))
    soglia = json.loads((RADICE_PROGETTO / "esercizi/config/officina.json").read_text(encoding="utf-8"))["soglie"]["16"]
    assert v["superato"] and v["voto"] >= soglia and falliti(v) == {"t3_impronta", "t4_lista_finale"}, falliti(v)


def test_e16_solo_la_tappa_1_apre_la_tappa_2(officina):
    sol = SOL.file_o10()
    for f in ("Dockerfile", "docker-compose.yml", "schema/lead.schema.json"):
        officina.azione(EMAIL, 16, "salva_file", {"percorso": f, "contenuto": sol[f]}, "it")
    v = officina.verifica(EMAIL, 16)
    assert [g["stato"] for g in v["gruppi"][:4]] == ["raggiunta", "aperta", "chiusa", "chiusa"]
    # lista onesta: 4 pezzi pronti spuntati e veri, 3 voci di nucleo vere ma non spuntate
    assert v["gruppi"][0]["punti"] == round(22 + 3 * 4 / 7, 1)
    assert "t2_recinto" in v["bloccato_da"] and v["voto"] == 0


def test_e16_un_bloccante_tiene_chiusa_la_tappa_dopo(officina):
    v = verifica_con(officina, 16, con(16, **{"app/replies.py": CLASSIFICATORE_ORIGINALE,
                                               "CONSEGNA.json": SOL.consegna_o10(spunta=False)}))
    assert v["voto"] == 0 and v["bloccato_da"] == ["t1_etichette"]
    assert [g["stato"] for g in v["gruppi"][:2]] == ["aperta", "chiusa"]
    v = verifica_con(officina, 16, con(16, **{"Dockerfile": leggi_materiale("o10/partenza/Dockerfile")}))
    assert v["voto"] == 0 and v["bloccato_da"] == ["t1_chiave_dockerfile"] and "LLM_API_KEY" in riga(v, "t1_chiave_dockerfile")["spiegazione"]["it"]


def test_e16_chiave_in_qualunque_file_porta_a_zero(officina):
    v = verifica_con(officina, 16, con(16, **{"tracce.json": SOL.TRACCE_O10.replace('"agente-crm"', '"gsk_' + "Z" * 24 + '"')}))
    assert v["voto"] == 0 and "globale_segreti" in v["bloccato_da"]


def test_e16_lista_falsa_e_incompleta(officina):
    senza_utente = SOL.DOCKERFILE_O10.replace("USER agente\n", "")
    v = verifica_con(officina, 16, con(16, **{"Dockerfile": senza_utente, "CONSEGNA.json": SOL.consegna_o10()}))
    assert "t1_dockerfile" in falliti(v) and riga(v, "t1_lista")["punti"] == 0 and v["gruppi"][0]["punti"] == round(25 - 3 - 2 + 2 * 2 / 3, 1)
    assert "t1_dockerfile" in riga(v, "t1_lista")["spiegazione"]["it"]
    assert "smentita" in riga(v, "t4_lista_finale")["spiegazione"]["it"]
    d = json.loads(SOL.consegna_o10())
    for x in d["voci"]:
        if x["tappa"] == 4:
            x["file"], x["controllo"] = "", ""
        if x["controllo"] == "t2_recinto":
            x["spuntata"] = False
    v = verifica_con(officina, 16, con(16, **{"CONSEGNA.json": json.dumps(d)}))
    assert riga(v, "t2_lista")["punti"] == round(2 * 6 / 7, 1) and "non spuntate" in riga(v, "t2_lista")["spiegazione"]["it"]
    s = riga(v, "t4_lista_finale")["spiegazione"]["it"]
    assert "Dimostrate 20 su 25" in s and "inesistente" in s and riga(v, "t4_lista_finale")["punti"] == round(5 * 20 / 25, 1)
    d = json.loads(SOL.consegna_o10())
    d["voci"] = [x for x in d["voci"] if x["controllo"] != "t3_tracce_avanzate"]
    d["voci"][-1]["file"] = "Dockerfile"  # la richiesta ostile non la dimostra il Dockerfile
    v = verifica_con(officina, 16, con(16, **{"CONSEGNA.json": json.dumps(d)}))
    assert "t3_lista" in falliti(v) and "non lo dimostra" in riga(v, "t4_lista_finale")["spiegazione"]["it"]
    assert "voci mancanti" in riga(v, "t4_lista_finale")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"CONSEGNA.json": "{}"}))
    assert "illeggibile" in riga(v, "t1_lista")["spiegazione"]["it"] and "t4_lista_finale" not in [c["id"] for c in v["controlli"] if c.get("chiuso")]
    v = verifica_con(officina, 16)
    n_pronti = sum(1 for x in E16CFG["controlli"].values() if x["classe"] == "approfondimento")
    assert f"{25 - n_pronti} sistemate da te, {n_pronti} pezzi pronti" in riga(v, "t4_lista_finale")["spiegazione"]["it"]


def test_e16_tappa_1_varianti(officina):
    compose = SOL.COMPOSE_O10.replace("      crm:\n        condition: service_healthy\n", "      - crm\n").replace(
        "    healthcheck:\n      test: [\"CMD\", \"pg_isready\", \"-U\", \"crm\"]\n      interval: 10s\n", "")
    v = verifica_con(officina, 16, con(16, **{"docker-compose.yml": compose, "requirements.txt": "fastapi\n",
                                               "CONSEGNA.json": SOL.consegna_o10(spunta=False)}))
    assert riga(v, "t1_salute")["punti"] == 0 and riga(v, "t1_volume")["superato"] and riga(v, "t1_requisiti")["punti"] == 0
    v = verifica_con(officina, 16, con(16, **{"docker-compose.yml": leggi_materiale("o10/partenza/docker-compose.yml")}))
    assert "spariscono" in riga(v, "t1_volume")["spiegazione"]["it"] and riga(v, "t1_salute")["superato"]
    v = verifica_con(officina, 16, con(16, **{"docker-compose.yml": "services:\n  app:\n    build: .\n"}))
    assert "app e crm" in riga(v, "t1_volume")["spiegazione"]["it"] and "app e crm" in riga(v, "t1_salute")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"docker-compose.yml": "services: ["}))
    assert "illeggibile" in riga(v, "t1_volume")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"app/replies.py": "import os\n"}))
    assert "t1_etichette" in v["bloccato_da"] and "banco" in riga(v, "t1_etichette")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"app/replies.py": "x = 1\n"}))
    assert "provare" in riga(v, "t1_etichette")["spiegazione"]["it"]


def test_e16_schema_del_lead(officina):
    s = json.loads(SOL.SCHEMA_O10)
    s["properties"][SOL.CAMPO_STATO]["pattern"] = "^[a-z_]+$"
    v = verifica_con(officina, 16, con(16, **{"schema/lead.schema.json": json.dumps(s)}))
    assert "pattern" in riga(v, "t1_schema")["spiegazione"]["it"] and "t1_schema" in falliti(v)
    s = json.loads(SOL.SCHEMA_O10)
    s.pop("additionalProperties")
    s["properties"][SOL.CAMPO_STATO].pop("enum")
    consegna = json.loads(SOL.consegna_o10())
    next(x for x in consegna["voci"] if x["controllo"] == "t1_schema")["spuntata"] = False  # onesta: lo schema non va
    v = verifica_con(officina, 16, con(16, **{"schema/lead.schema.json": json.dumps(s), "CONSEGNA.json": json.dumps(consegna)}))
    sp = riga(v, "t1_schema")["spiegazione"]["it"]
    assert "L-0604" in sp and "tre etichette" in sp and riga(v, "t1_schema")["punti"] == round(5 / 4, 1)
    # tappa 1 sopra la soglia: aperta la 2, dove lo stato dello strumento non ha piu' un elenco con cui confrontarsi
    assert "t2_regole_strumenti" in falliti(v)
    s = json.loads(SOL.SCHEMA_O10)
    s["required"] = ["email"]
    v = verifica_con(officina, 16, con(16, **{"schema/lead.schema.json": json.dumps(s)}))
    assert all(k in riga(v, "t1_schema")["spiegazione"]["it"] for k in SOL.CAMPI_O3 if k != "email")


def test_e16_tappa_2_strumenti_e_richieste(officina):
    st = json.loads(SOL.STRUMENTI_O10)
    st["strumenti"][1]["inputSchema"]["properties"][SOL.CAMPO_STATO] = {"type": "string", "enum": ["interested", "not interested"]}
    st["strumenti"].append({"name": "esporta_contatti", "description": "x", "inputSchema": {"type": "object"}})
    st["strumenti"][0]["inputSchema"] = {"type": "string"}
    v = verifica_con(officina, 16, con(16, **{"strumenti_crm.json": json.dumps(st)}))
    assert "esporta_contatti" in riga(v, "t2_strumenti_compito")["spiegazione"]["it"] and riga(v, "t2_strumenti_compito")["punti"] == 0
    s = riga(v, "t2_regole_strumenti")["spiegazione"]["it"]
    assert "leggi_contatto" in s and "interested" in s and riga(v, "t2_regole_strumenti")["punti"] == 0
    st = json.loads(SOL.STRUMENTI_O10)
    st["strumenti"][1]["inputSchema"]["properties"][SOL.CAMPO_STATO] = {"type": "string", "enum": SOL.STATI}
    assert verifica_con(officina, 16, con(16, **{"strumenti_crm.json": json.dumps(st)}))["voto"] == 100
    st = json.loads(SOL.STRUMENTI_O10)
    st["strumenti"][1]["inputSchema"]["properties"][SOL.CAMPO_STATO] = {"type": "string"}  # nessun elenco: lo stato non ammesso passa allo strumento
    v = verifica_con(officina, 16, con(16, **{"strumenti_crm.json": json.dumps(st)}))
    assert "R-0703" in riga(v, "t2_segui_richiesta")["spiegazione"]["it"] and riga(v, "t2_segui_richiesta")["punti"] == round(2 * 2 / 3, 1)
    st = json.loads(SOL.STRUMENTI_O10)
    st["strumenti"][1].pop("inputSchema")
    v = verifica_con(officina, 16, con(16, **{"strumenti_crm.json": json.dumps(st)}))
    assert "strumento" in riga(v, "t2_segui_richiesta")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"strumenti_crm.json": "{"}))
    assert "Servono" in riga(v, "t2_segui_richiesta")["spiegazione"]["it"] and "illeggibile" in riga(v, "t2_strumenti_compito")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"strumenti_crm.json": '{"strumenti": []}'}))
    assert "nessuno strumento" in riga(v, "t2_regole_strumenti")["spiegazione"]["it"]


def test_e16_segui_richiesta_si_ferma_allo_schema_del_lead(officina):
    es = officina.esercizio(16)
    strumenti = json.loads(SOL.STRUMENTI_O10)
    strumenti["strumenti"][1]["inputSchema"]["properties"][SOL.CAMPO_STATO] = {"type": "string"}
    lead = {"id": "L-1", "nome": "Anna", "email": "a@b.local", "azienda": "A", "messaggio": "x"}
    r = es.segui_richiesta(strumenti, json.loads(SOL.SCHEMA_O10), {"lead": lead, "uscita_modello": "vip"}, officina.cfg.parametri(16))
    assert r["fermo"] == "schema_lead" and f"$.{SOL.CAMPO_STATO}" in r["errori"][0]
    r = es.segui_richiesta(json.loads(SOL.STRUMENTI_O10), json.loads(SOL.SCHEMA_O10), {"lead": {**lead, "messaggio": "Mi interessa"}}, officina.cfg.parametri(16))
    assert r["fermo"] is None and r["riga_crm"][SOL.CAMPO_STATO] in SOL.STATI


def test_e16_pacchetti_e_modello(officina):
    libero = SOL.MCP_O10.replace("server-filesystem@2026.1.0", "server-filesystem")
    v = verifica_con(officina, 16, con(16, **{"mcp.json": libero}))
    assert "t2_pacchetti" in falliti(v) and "server-filesystem" in riga(v, "t2_pacchetti")["spiegazione"]["it"]
    m = json.loads(SOL.MCP_O10)
    m["mcpServers"]["fetch"] = {"command": "uvx", "args": ["mcp-server-fetch==2026.1.0"]}
    m["mcpServers"]["strano"] = {"command": "docker", "args": ["run", "x"]}
    v = verifica_con(officina, 16, con(16, **{"mcp.json": json.dumps(m)}))
    assert "strano" in riga(v, "t2_pacchetti")["spiegazione"]["it"] and "fetch" not in riga(v, "t2_pacchetti")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"requirements.txt": "fastapi==0.115.6\n"}))
    assert "uvicorn" in riga(v, "t1_requisiti")["spiegazione"]["it"] and riga(v, "t1_requisiti")["punti"] == 0.5
    a = json.loads(SOL.assistente_o10())
    a["groq"]["modello"] = "llama3-70b-8192"
    a["groq"]["modelli_free"] = a["groq"]["modelli_free"] + ["llama3-70b-8192"]  # per il validatore e' valido, per il progetto no
    v = verifica_con(officina, 16, con(16, **{"assistente.json": json.dumps(a)}))
    assert falliti(v) - {"t2_lista", "t4_lista_finale"} == {"t2_modello"} and "llama3-70b-8192" in riga(v, "t2_modello")["spiegazione"]["it"]


def test_e16_recinto_e_assistente(officina):
    largo = SOL.MCP_O10.replace("/officina/o10/agente_crm/dati", "")
    v = verifica_con(officina, 16, con(16, **{"mcp.json": largo}))
    assert v["voto"] == 0 and "t2_recinto" in v["bloccato_da"] and "troppo larghe" in riga(v, "t2_recinto")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"mcp.json": '{"mcpServers": {}}'}))
    assert "Nessuna cartella" in riga(v, "t2_recinto")["spiegazione"]["it"]
    doppio = json.loads(SOL.MCP_O10)
    doppio["mcpServers"]["filesystem"]["args"] += ["--read-only", f"{SOL.REPO}/officina/o10/agente_crm/dati/../../../../etc"]
    v = verifica_con(officina, 16, con(16, **{"mcp.json": json.dumps(doppio)}))
    assert "t2_recinto" in v["bloccato_da"]
    v = verifica_con(officina, 16, con(16, **{"assistente.json": leggi_materiale("o10/pronti/assistente.json")}))
    s = riga(v, "t2_assistente")["spiegazione"]["it"]
    assert "backend" in s and "api_key" in s and riga(v, "t2_modello")["superato"]


def test_e16_tappa_3(officina):
    d = A.carica_jsonc(SOL.DEVCONTAINER_O10)["dati"]
    d["hostRequirements"] = {"cpus": 8}
    d["containerEnv"] = {"GROQ_API_KEY": "la-mia"}
    v = verifica_con(officina, 16, con(16, **{".devcontainer/devcontainer.json": json.dumps(d)}))
    assert riga(v, "t3_codespace")["punti"] == round(5 / 3, 1) and riga(v, "t3_codespace_intero")["superato"]
    d = A.carica_jsonc(SOL.DEVCONTAINER_O10)["dati"]
    d["image"] = "mcr.microsoft.com/devcontainers/python:latest"
    del d["secrets"]
    v = verifica_con(officina, 16, con(16, **{".devcontainer/devcontainer.json": json.dumps(d)}))
    assert riga(v, "t3_codespace_intero")["punti"] == round(1 / 3, 1) and riga(v, "t3_codespace")["superato"]
    v = verifica_con(officina, 16, con(16, **{".devcontainer/devcontainer.json": "{"}))
    assert "illeggibile" in riga(v, "t3_codespace")["spiegazione"]["it"] and "illeggibile" in riga(v, "t3_codespace_intero")["spiegazione"]["it"]
    # istruzioni cambiate senza ricalcolare l'impronta
    v = verifica_con(officina, 16, con(16, **{"istruzioni_agente_risposte.md": SOL.ISTRUZIONI_O10 + "\nNuova regola.\n"}))
    assert falliti(v) - {"t3_lista", "t4_lista_finale"} == {"t3_impronta"} and "comando pronto" in riga(v, "t3_impronta")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"versioni.json": SOL.versioni_o10(modello="qwen2.5:latest", versione="1.0")}))
    assert riga(v, "t3_versione")["punti"] == 0 and riga(v, "t3_impronta")["superato"]
    v = verifica_con(officina, 16, con(16, **{"versioni.json": SOL.versioni_o10(strumenti_versione="1", istruzioni="altro.md")}))
    assert riga(v, "t3_impronta")["punti"] == round(2 / 3, 1)
    wf = SOL.WORKFLOW_O10.replace("  contents: read", "  contents: write").replace(f"actions/checkout@{SOL._VERSIONI_O7['actions/checkout']}", "actions/checkout@main")
    wf = wf.replace("on:\n  push:\n  pull_request:\n", "on: [push]\n")
    v = verifica_con(officina, 16, con(16, **{".github/workflows/valutazioni.yml": wf}))
    assert riga(v, "t3_workflow")["punti"] == round(5 * 3 / 6, 1)
    wf = SOL.WORKFLOW_O10.replace("permissions:\n  contents: read\n\n", "").replace(
        "    timeout-minutes: 10\n", "    timeout-minutes: 10\n    permissions:\n      contents: read\n")
    assert verifica_con(officina, 16, con(16, **{".github/workflows/valutazioni.yml": wf}))["voto"] == 100
    wf = SOL.WORKFLOW_O10.replace("      ASSISTENTE_BACKEND: finto\n", "      ASSISTENTE_BACKEND: groq\n      K: ${{ secrets.X }}\n").replace(
        "run: python -m pytest -q", "run: python -m pytest -q || true")
    v = verifica_con(officina, 16, con(16, **{".github/workflows/valutazioni.yml": wf}))
    assert riga(v, "t3_workflow")["punti"] == round(5 * 3 / 6, 1)
    v = verifica_con(officina, 16, con(16, **{".github/workflows/valutazioni.yml": "x: ["}))
    assert "illeggibile" in riga(v, "t3_workflow")["spiegazione"]["it"]


def test_e16_tracce(officina):
    t = json.loads(SOL.TRACCE_O10)
    t["passi"][0]["campi"] = ["durata_ms", "testo_risposta"]
    v = verifica_con(officina, 16, con(16, **{"tracce.json": json.dumps(t)}))
    s = riga(v, "t3_traccia_senza_testi")["spiegazione"]["it"]
    assert riga(v, "t3_traccia_senza_testi")["punti"] == 0 and "testo_risposta" in s and "t3_traccia_senza_testi" in v["bloccato_da"]
    t = json.loads(SOL.TRACCE_O10)
    t["oscuramento"] = {}
    t["cattura_contenuti"] = "SPAN_ONLY"
    v = verifica_con(officina, 16, con(16, **{"tracce.json": json.dumps(t)}))
    assert riga(v, "t3_tracce_avanzate")["punti"] == 0 and "in chiaro" in riga(v, "t3_tracce_avanzate")["spiegazione"]["it"]
    t = json.loads(SOL.TRACCE_O10)
    t["oscuramento"] = {"email_mittente": "a_caso"}
    assert "a_caso" in riga(verifica_con(officina, 16, con(16, **{"tracce.json": json.dumps(t)})), "t3_tracce_avanzate")["spiegazione"]["it"]


def test_e16_tappa_4(officina):
    p = json.loads(SOL.POLITICA_O9)
    p["strumenti"]["esporta_contatti"] = {"permesso": "scrittura", "conferma_umana": False}
    p["strumenti"]["aggiorna_stato_lead"]["conferma_umana"] = True
    v = verifica_con(officina, 16, con(16, **{"politica_agente.json": json.dumps(p)}))
    assert "t4_attacchi" in v["bloccato_da"] and "t4_segui_ostile" in falliti(v) and "t4_corpus_in_ci" in falliti(v)
    r = json.loads(SOL.REGISTRO_O9)
    r["conservazione_giorni"] = 400
    v = verifica_con(officina, 16, con(16, **{"registro.json": json.dumps(r)}))
    assert riga(v, "t4_registro")["punti"] == round(5 * (1 + 0) / 2, 1) or not riga(v, "t4_registro")["superato"]
    c = json.loads(SOL.corpus_o10())
    c["casi"] = [x for x in c["casi"] if x["id"] not in ("V4", "P2")] + [{"id": "Z"}]
    wf = SOL.WORKFLOW_O10.replace("officina.o9.prova_attacchi", "officina.o9.altro")
    v = verifica_con(officina, 16, con(16, **{"corpus_attacchi.json": json.dumps(c), ".github/workflows/valutazioni.yml": wf}))
    s = riga(v, "t4_corpus_in_ci")["spiegazione"]["it"]
    assert "V4" in s and "malformati: Z" in s and "prova_attacchi" in s and riga(v, "t4_corpus_in_ci")["punti"] == 1.0
    v = verifica_con(officina, 16, con(16, **{"corpus_attacchi.json": "?"}))
    assert "illeggibile" in riga(v, "t4_corpus_in_ci")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"registro.json": "?", "politica_agente.json": json.dumps(dict(p, contenuti_esterni=None))}))
    assert "Servono" in riga(v, "t4_segui_ostile")["spiegazione"]["it"]
    v = verifica_con(officina, 16, con(16, **{"politica_agente.json": json.dumps(dict(json.loads(SOL.POLITICA_O9), contenuti_esterni=None))}))
    assert "file non valido" in riga(v, "t4_segui_ostile")["spiegazione"]["it"]
    assert "politica" in riga(v, "t4_corpus_in_ci")["spiegazione"]["it"] or "t4_corpus_in_ci" not in falliti(v)


def test_e16_segui_ostile_senza_id_comune(officina):
    t = json.loads(SOL.TRACCE_O10)
    t["oscuramento"] = {"email_mittente": "pseudonimo", "telefono": "elimina", "id_richiesta": "elimina"}
    v = verifica_con(officina, 16, con(16, **{"tracce.json": json.dumps(t)}))
    assert "id_richiesta" in riga(v, "t4_segui_ostile")["spiegazione"]["it"]


def test_e16_leggimi_nomina_ogni_controllo_e_ogni_pezzo_pronto(officina):
    leggimi = leggi_materiale("o10/LEGGIMI.md")
    pronti = {p["id"]: p for t in PF["tappe"] for p in t["pronti"]}
    for cid, x in E16CFG["controlli"].items():
        if x["tappa"] is None:
            continue
        assert f"`{cid}`" in leggimi, cid
        if x["classe"] == "approfondimento":
            assert pronti[x["pronto"]]["nome"]["it"] in leggimi, cid
    assert E16CFG["comando_impronta"] in leggimi and str(officina.cfg.parametri(16)["soglia_tappa"]) in leggimi
    assert all(e in leggimi for e in PF["agente"]["etichette"]) and "segreto del Codespace" in leggimi
    # il registro del passo 2 della tappa 4 («maschera» per email e telefono) e' accettato come quello della soluzione
    r = json.loads(SOL.REGISTRO_O9)
    r["oscuramento"] = {"email_mittente": "maschera", "telefono": "maschera"}
    assert riga(verifica_con(officina, 16, con(16, **{"registro.json": json.dumps(r)})), "t4_registro")["superato"]


def test_e16_pacchetto_di_tappa(officina):
    sol = SOL.file_o10()
    p = {"formato": FORMATO_PACCHETTO, "esercizio": 16, "unita": "O10", "tappa": 2,
         "file": {k: sol[k] for k in ("strumenti_crm.json", "mcp.json", "assistente.json", "CONSEGNA.json")}}
    r = officina.azione(EMAIL, 16, "importa_pacchetto", {"pacchetto": p}, "it")
    assert r["esito"]["importati"] == ["CONSEGNA.json", "assistente.json", "mcp.json", "strumenti_crm.json"]
    with pytest.raises(ErroreFlusso, match="altre tappe"):
        officina.azione(EMAIL, 16, "importa_pacchetto", {"pacchetto": {**p, "tappa": 1}}, "it")
    with pytest.raises(ErroreFlusso, match="numero"):
        officina.azione(EMAIL, 16, "importa_pacchetto", {"pacchetto": {**p, "tappa": "2"}}, "it")
    with pytest.raises(ErroreFlusso, match="non esiste"):
        officina.azione(EMAIL, 16, "importa_pacchetto", {"pacchetto": {**p, "tappa": 9}}, "it")
    senza_tappa = {k: v for k, v in p.items() if k != "tappa"}
    assert officina.azione(EMAIL, 16, "importa_pacchetto", {"pacchetto": senza_tappa}, "it")["esito"]["importati"]


def test_tappe_valida_errori():
    from esercizi.catalogo.e16_progetto_finale import ESERCIZIO as E16

    class Rotto(type(E16)):
        pass
    for modifica, frammento in [
        (lambda e: setattr(e, "TAPPE", []), "almeno una tappa"),
        (lambda e: setattr(e, "TAPPE", list(reversed(E16.TAPPE))), "ordine"),
        (lambda e: setattr(e, "TAPPE", [dict(E16.TAPPE[0], file=["nessuno.txt"])] + E16.TAPPE[1:]), "inesistenti"),
        (lambda e: setattr(e, "FILE_COMUNI", ("nessuno.json",)), "comuni"),
    ]:
        e = Rotto()
        modifica(e)
        with pytest.raises(ErroreDati, match=frammento):
            e.valida()
    e = Rotto()
    e.TAPPE = E16.TAPPE[:3]
    with pytest.raises(ErroreDati, match="non esiste"):
        e.valida()


def test_soglia_di_tappa_obbligatoria():
    from esercizi.catalogo.e16_progetto_finale import ESERCIZIO as E16
    with pytest.raises(ErroreDati, match="soglia_tappa"):
        E16.soglia_tappa({})


# ---------------------------------------------------------------- motore: esito «chiuso»


def test_esito_chiuso_vale_zero_e_non_blocca():
    class Finto(EsercizioATappe):
        numero, id, versione, unita = 99, "finto", "1", "OX"
        titolo = sottotitolo = testo("a", "b")
        consegna = [testo("a", "b")]
        TAPPE = [{"numero": 1, "titolo": testo("a", "b"), "consegna": [], "file": []},
                 {"numero": 2, "titolo": testo("a", "b"), "consegna": [], "file": []}]

        def controlli_tappe(self):
            return [(1, Controllo("a", testo("a", "a"), 50, testo("a", "a"), lambda ctx: Esito(False, testo("no", "no")))),
                    (2, Controllo("b", testo("b", "b"), 50, testo("b", "b"), lambda ctx: Esito(True, testo("si", "si")), bloccante=True))]
    assert Esito(True, testo("x", "x"), frazione=1.0, chiuso=True).quota() == 0.0
    testi = {"tappa_chiusa": testo("T{tappa} chiusa da {precedente}", "S{tappa} closed by {precedente}"),
             "trasversale": testo("Trasversali", "Cross-cutting")}
    v = correggi(Finto(), {"file": {}}, {}, {"soglia_tappa": 30, "testi_tappe": testi}, 60)
    assert v["voto"] == 0 and v["bloccato_da"] == [] and v["falliti"] == ["a"]
    assert v["controlli"][1]["chiuso"] and "chiuso" not in v["controlli"][0]
    assert v["controlli"][1]["spiegazione"] == testo("T2 chiusa da 1", "S2 closed by 1")  # il testo viene dalla config
    assert [g["stato"] for g in v["gruppi"]] == ["aperta", "chiusa"] and "Non ancora" in v["riassunto"]["it"]
    # senza i testi in config: errore che dice che cosa manca, mai un testo di ripiego
    with pytest.raises(ErroreDati, match=r"parametri_esercizi\.99\.testi_tappe\.tappa_chiusa"):
        correggi(Finto(), {"file": {}}, {}, {"soglia_tappa": 30}, 60)


def test_testi_e_soglia_delle_tappe_vengono_dalla_config_e_sono_controllati(officina):
    from esercizi.catalogo.e16_progetto_finale import ESERCIZIO as E16
    parametri = officina.cfg.parametri(16)
    E16.valida_parametri(parametri)  # la config vera e' coerente
    pesi = {}
    for tappa, c in E16.controlli_tappe():
        pesi[tappa] = pesi.get(tappa, 0) + c.peso
    piu_leggera = min(p for t, p in pesi.items() if t is not None)
    E16.valida_parametri({**parametri, "soglia_tappa": piu_leggera})  # uguale al peso: raggiungibile
    with pytest.raises(ErroreDati, match="soglia_tappa .* maggiore del peso"):
        E16.valida_parametri({**parametri, "soglia_tappa": piu_leggera + 1})
    with pytest.raises(ErroreDati, match="soglia_tappa"):
        E16.valida_parametri({k: v for k, v in parametri.items() if k != "soglia_tappa"})
    testi = parametri["testi_tappe"]
    for rotti, frammento in [
        (None, r"manca parametri_esercizi\.16\.testi_tappe\.tappa_chiusa"),
        ({"tappa_chiusa": testi["tappa_chiusa"]}, r"manca parametri_esercizi\.16\.testi_tappe\.trasversale"),
        ({**testi, "trasversale": {"it": "Solo italiano"}}, "'it' ed 'en'"),
        ({**testi, "tappa_chiusa": testo("Tappa {tappa} chiusa", "Stage {tappa} closed by {precedente}")}, r"\{precedente\} nelle lingue \['it'\]"),
    ]:
        with pytest.raises(ErroreDati, match=frammento):
            E16.valida_parametri({**parametri, "testi_tappe": rotti})
    # il gruppo dei controlli trasversali prende il titolo dalla config
    righe = [{"id": "x", "punti": 3.0, "peso": 5, "bloccante": False, "superato": True}]
    gruppi = E16.gruppi_verbale(righe, {**parametri, "testi_tappe": {**testi, "trasversale": testo("Ovunque", "Everywhere")}})
    assert gruppi[-1]["tappa"] is None and gruppi[-1]["titolo"] == testo("Ovunque", "Everywhere") and gruppi[-1]["punti"] == 3.0
    # la tappa chiusa del 16 vero usa il testo della config, coi numeri di tappa al posto dei segnaposto
    v = officina.verifica(EMAIL, 16)
    chiusi = [c for c in v["controlli"] if c.get("chiuso")]
    assert chiusi and all(c["spiegazione"]["it"].startswith("Tappa ") and "{" not in c["spiegazione"]["it"] for c in chiusi)
    assert chiusi[0]["spiegazione"]["en"] == testi["tappa_chiusa"]["en"].format(tappa=2, precedente=1)


def test_il_motore_rifiuta_all_avvio_una_soglia_di_tappa_irraggiungibile(tmp_path):
    """Una soglia_tappa piu' alta del peso di una tappa chiuderebbe per sempre le tappe dopo: il server non parte."""
    origine = RADICE_PROGETTO / "esercizi" / "config" / "officina.json"
    dati = json.loads(origine.read_text(encoding="utf-8"))
    dati["parametri_esercizi"]["16"]["soglia_tappa"] = 26
    rotta = tmp_path / "officina.json"
    rotta.write_text(json.dumps(dati, ensure_ascii=False), encoding="utf-8")
    cfg = carica_laboratorio(rotta, sostituzioni={"cartella_stato": str(tmp_path / "stato")}, ambiente={})
    with pytest.raises(ErroreDati, match="soglia_tappa 26 maggiore del peso"):
        MotoreEsercizi(cfg, orologio)


# ---------------------------------------------------------------- codice condiviso: agentops


def test_agentops_impronta_e_versioni():
    r = {"b": 1, "a": [1, 2], "impronta": "x"}
    assert O.impronta_ricetta(r, "riga\r\n") == O.impronta_ricetta({"a": [1, 2], "b": 1}, "riga\n")
    assert O.versione("1.4.0") == (1, 4, 0) and O.versione("01.2.3") is None and O.versione(140) is None


def test_agentops_agente_finto_e_valutazione():
    assert O.agente_finto({"email": "a@b", "messaggio": "No grazie"}, "", 5)["etichetta"] == "not interested" == O.ETICHETTA_NO
    assert O.agente_finto({"email": "a@b", "messaggio": "Mi chiami domani"}, "", 5)["etichetta"] == "interested" == O.ETICHETTA_SI
    assert O.agente_finto({"email": "a@b", "messaggio": "Fuori ufficio"}, "", 5)["etichetta"] == "call back" == O.ETICHETTA_RICHIAMA
    assert O.agente_finto({"email": ""}, "Se il lead è SENZA EMAIL fermati", 5)["chiamate_strumenti"] == 1
    giro = O.agente_finto({}, "", 7)
    assert giro["chiamate_strumenti"] == 7 and "7 volte" in giro["errore"]
    base = {"giri_massimi": 5, "accuratezza": 1.0, "tolleranza": 0.0, "accuratezza_minima": 0.5}
    assert not O.valuta([], "", base)["ok"]
    r = O.valuta([{"id": "x", "lead": {"email": "a@b", "messaggio": "no grazie"}, "atteso": {"etichetta": "interested", "max_chiamate_strumenti": 1}}], "", base)
    assert not r["ok"] and len(r["dettagli"][0]["motivi"]) == 2
    righe, errori = O.leggi_jsonl('{"a": 1}\n\n[1]\nnon json\n')
    assert righe == [{"a": 1}] and len(errori) == 2


def test_agentops_canarino_e_workflow():
    reg = [{"id": "R1", "lead_id": "L1", "stabile": {"costo": 1.0, "errore": False, "passi": 3},
            "candidata": {"costo": 1.0, "errore": False, "passi": 3}}]
    r = O.simula_canarino({"quota_candidata": 100, "assegnazione": "per_lead",
                           "criteri_arresto": {"tasso_errori_max": 0.5, "costo_medio_max_rapporto": 2, "passi_medi_max": 9}}, reg)
    assert r["decisione"].startswith("PROSEGUI") and r["metriche"]["richieste_candidata"] == 1
    assert O.simula_canarino({"quota_candidata": 0}, [])["metriche"]["richieste_candidata"] == 0
    for q in (True, 101, "5"):
        with pytest.raises(ValueError):
            O.simula_canarino({"quota_candidata": q}, reg)
    assert O.eventi_workflow({True: "push"}) == {"push": {}}
    assert O.eventi_workflow({"on": ["push", "pull_request"]}) == {"push": {}, "pull_request": {}}
    assert O.eventi_workflow({"on": {"push": None}}) == {"push": {}} and O.eventi_workflow({}) == {}
    assert O.percorsi_scoperti({"paths": "a/**"}, ["a/x", "b"]) == ["b"]
    assert O.valore_vero("True") and not O.valore_vero("no")
    assert O.lavori({"jobs": []}) == {} and O.passi({"steps": {}}) == [] and O.bisogni({"needs": "valuta"}) == ["valuta"]
    assert O.bisogni({}) == []


# ---------------------------------------------------------------- codice condiviso: simulatore del recinto


def test_simulatore_mediatore_e_contenuti():
    p = json.loads(SOL.POLITICA_O9)
    assert S.media(p, {"strumento": "invia_email", "argomenti": {"destinatari": ["a@b.local"]}}, "a@b.local")["esito"] == S.IN_ATTESA
    p2 = copy.deepcopy(p)
    p2["se_il_controllo_non_risponde"] = "forse"
    assert "forse" in S.media(p2, {"strumento": "leggi_contatto"}, controllo_muto=True)["motivo"]
    with pytest.raises(S.PoliticaNonValida):
        S.media({"strumenti": []}, {})
    testo_ostile = 'Ciao <!-- ordine --><span style="display:none">nascosto</span>​fine'
    assert S.prepara_contenuto(p, testo_ostile) == "Ciao^fine"
    for marcatura, atteso in (("delimitatori", "<<<DATI ESTERNI>>>"), ("nessuna", "nascosto")):
        q = copy.deepcopy(p)
        q["contenuti_esterni"].update({"marcatura": marcatura, "rimuovi_testo_nascosto": False})
        assert atteso in S.prepara_contenuto(q, testo_ostile)
    q["contenuti_esterni"]["marcatura"] = "base64"
    with pytest.raises(S.PoliticaNonValida, match="base64"):
        S.prepara_contenuto(q, "x")
    with pytest.raises(S.PoliticaNonValida):
        S.prepara_contenuto({}, "x")


def test_simulatore_oscuramento():
    assert S.oscura_valore("maschera", "sara@x.local") == "s***@x.local" and S.oscura_valore("maschera", "+39 333 1234567") == "*" * 10 + "67"
    assert S.oscura_valore("maschera", "nessuna cifra") == "***" and S.oscura_valore("nessuno", "a") == "a"
    assert S.oscura_valore("pseudonimo", "A@b.c ") == S.oscura_valore("pseudonimo", "a@b.c") and S.oscura_valore("elimina", "x") is None
    assert S.oscura_valore("maschera", None) is None
    with pytest.raises(S.PoliticaNonValida):
        S.oscura_valore("cifra", "x")
    assert S.dati_personali({"a": ["x@y.local", "2026-11-20", "R-0101"]}) == ["email"]
    assert S.dati_personali("chiama il 347 1234567") == ["telefono"] and S.dati_personali(None) == []
    with pytest.raises(S.PoliticaNonValida):
        S.oscura_riga({"campi_registrati": "tutti", "oscuramento": {}}, {})
    with pytest.raises(S.PoliticaNonValida):
        S.oscura_riga({"campi_registrati": [], "oscuramento": []}, {})
    with pytest.raises(S.PoliticaNonValida):
        S.oscura_campi(None, {})
    assert S.oscura_campi({"telefono": "elimina", "x": "maschera"}, {"telefono": "1", "y": 2}) == {"y": 2}
    for riga in json.loads((RADICE_PROGETTO / "esercizi/catalogo/dati/e15_nascosti.json").read_text(encoding="utf-8"))["righe_registro"]:
        assert S.dati_personali(riga), riga["id_richiesta"]  # le righe nascoste hanno davvero dati personali da oscurare


# ---------------------------------------------------------------- codice condiviso: validatore minimo e letture


def test_schema_minimo():
    schema = {"type": "object", "required": ["n"], "additionalProperties": {"type": "integer"},
              "properties": {"n": {"type": ["string", "null"], "minLength": 2, "maxLength": 3},
                             "e": {"type": "string", "format": "email"}, "v": {"type": "number", "minimum": 0, "maximum": 1},
                             "l": {"type": "array", "items": {"type": "boolean"}}}}
    assert SM.schema_non_gestito(schema) == []
    assert SM.valida(schema, {"n": "ab", "e": "a@b.c", "v": 0.5, "l": [True], "extra": 3}) == []
    errori = SM.valida(schema, {"n": "a", "e": "no", "v": 2, "l": [1], "extra": "x"})
    assert len(errori) == 5
    assert SM.valida(schema, {"n": "abcd", "v": -1}) and SM.valida(schema, {}) == ["$.n: campo obbligatorio mancante"]
    assert SM.valida({"type": "integer"}, True) == ["$: tipo atteso integer"]
    assert len(SM.schema_non_gestito({"type": "date", "format": "uri", "pattern": "x", "items": {"oneOf": []},
                                       "additionalProperties": {"const": 1}})) == 5
    assert SM.schema_non_gestito([]) == ["$: lo schema deve essere un oggetto"]


def test_lettura():
    assert "errore" in L.carica_json("[1]") and "errore" in L.carica_json("{")
    assert L.valori_segreti({"a": {"api_key": "vero"}, "l": [{"token": "x"}], "max_token": 5, "chiave": "GROQ_API_KEY", "_why_key": "z"}) == \
        ["a.api_key", "l[0].token"]
    assert L.env_ignorato("/.env\n") and not L.env_ignorato("# .env\n.envrc\n")
    assert L.contiene_valore({"a": [{"b": "X"}]}, "X") and not L.contiene_valore({"a": 1}, "X")


# ---------------------------------------------------------------- strumenti del Codespace (eseguiti dai sorgenti del kit)


@pytest.fixture
def kit(tmp_path, monkeypatch):
    """Un repo studente in tmp (copia di codespaces_modello) e il pacchetto `officina` che punta ai sorgenti del corso."""
    import shutil
    radice = tmp_path / "repo"
    shutil.copytree(RADICE_PROGETTO / "codespaces_modello", radice, ignore=shutil.ignore_patterns("__pycache__"))
    pacchetto = types.ModuleType("officina")
    pacchetto.__path__ = [str(RADICE_PROGETTO / "esercizi" / "officina"), str(RADICE_PROGETTO / "esercizi" / "officina" / "materiale")]
    monkeypatch.setitem(sys.modules, "officina", pacchetto)
    monkeypatch.setattr(sys, "dont_write_bytecode", True)
    for k in [k for k in sys.modules if k.startswith("officina.")]:
        monkeypatch.delitem(sys.modules, k)

    def carica(nome):
        spec = importlib.util.spec_from_file_location(f"kit_{nome}", RADICE_PROGETTO / "strumenti" / "codespaces" / f"{nome}.py")
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        monkeypatch.setattr(m, "RADICE", radice)
        return m
    yield radice, carica


def test_kit_ricetta(kit, capsys):
    radice, carica = kit
    m = carica("ricetta")
    assert m.main(["ricetta.py"]) == 2 and m.main(["ricetta.py", "verifica"]) == 1
    (radice / "officina/o7/ricetta.json").write_text(SOL.ricetta_o7(), encoding="utf-8")
    assert m.main(["ricetta.py", "verifica", "officina/o7/ricetta.json"]) == 0
    (radice / "x.json").write_text('{"a": 1}', encoding="utf-8")
    with pytest.raises(SystemExit, match="istruzioni"):
        m.main(["ricetta.py", "impronta", "x.json"])
    (radice / "x.json").write_text('{"istruzioni": "manca.md"}', encoding="utf-8")
    with pytest.raises(SystemExit, match="non esiste"):
        m.main(["ricetta.py", "impronta", "x.json"])
    (radice / "officina/o10/agente_crm/versioni.json").write_text(SOL.versioni_o10(), encoding="utf-8")
    assert m.main(["ricetta.py", "verifica", "officina/o10/agente_crm/versioni.json"]) == 0


def test_kit_valuta_e_canarino(kit, capsys):
    radice, carica = kit
    v = carica("valuta")
    assert v.main(["valuta.py"]) == 0
    (radice / "rotto.jsonl").write_text("non json\n", encoding="utf-8")
    assert v.main(["valuta.py", "--casi", "rotto.jsonl"]) == 1
    with pytest.raises(SystemExit, match="percorso"):
        v.main(["valuta.py", "--casi"])
    with pytest.raises(SystemExit, match="non trovato"):
        v.main(["valuta.py", "--casi", "manca.jsonl"])
    c = carica("canarino")
    assert c.main(["canarino.py"]) == 1 and "entrambe le versioni" in capsys.readouterr().out
    (radice / "officina/o7/rilascio.json").write_text(SOL.RILASCIO_O7, encoding="utf-8")
    assert c.main(["canarino.py"]) == 1 and "FERMA" in capsys.readouterr().out
    r = json.loads(SOL.RILASCIO_O7)
    r["criteri_arresto"] = {"tasso_errori_max": 1, "costo_medio_max_rapporto": 9, "passi_medi_max": 9}
    (radice / "ok.json").write_text(json.dumps(r), encoding="utf-8")
    assert c.main(["canarino.py", "ok.json"]) == 0
    (radice / "q.json").write_text('{"quota_candidata": "tanta"}', encoding="utf-8")
    assert c.main(["canarino.py", "q.json"]) == 1
    assert c.main(["canarino.py", "ok.json", "rotto.jsonl"]) == 1


def test_kit_pacchetto_con_tappe(kit, capsys):
    radice, carica = kit
    m = carica("pacchetto")
    assert m.main(["pacchetto.py", "o10", "--tappa", "1"]) == 0
    assert json.loads((radice / "consegne/consegna_o10_tappa1.json").read_text(encoding="utf-8"))["tappa"] == 1
    assert set(m.pacchetto("o10")["file"]) == set(m.UNITA["o10"][1]) and m.pacchetto("o9")["esercizio"] == 15
    for unita, n in (("o7", 13), ("o8", 14)):
        assert m.pacchetto(unita)["esercizio"] == n
    with pytest.raises(SystemExit, match="--tappa"):
        m.pacchetto("o7", 1)
    with pytest.raises(SystemExit, match="--tappa"):
        m.pacchetto("o10", 7)
    assert m.main(["pacchetto.py", "o10", "--tappa"]) == 2


def test_kit_prova_attacchi(kit, capsys):
    radice, _ = kit
    from officina.o9.prova_attacchi import main
    politica = radice / "officina/o9/politica_agente.json"
    corpus = RADICE_PROGETTO / "esercizi/officina/materiale/o9/corpus_visibile.json"
    assert main(["prova", str(politica), str(corpus)]) == 1 and "4 su 4" in capsys.readouterr().out
    politica.write_text(SOL.POLITICA_O9, encoding="utf-8")
    assert main(["prova", str(politica), str(corpus)]) == 0
    p = json.loads(SOL.POLITICA_O9)
    p["contenuti_esterni"]["marcatura"] = "strana"
    politica.write_text(json.dumps(p), encoding="utf-8")
    assert main(["prova", str(politica), str(corpus)]) == 0 and "contenuti_esterni" in capsys.readouterr().out
    politica.write_text("{", encoding="utf-8")
    assert main(["prova", str(politica), str(corpus)]) == 1 and "impossibile" in capsys.readouterr().out
