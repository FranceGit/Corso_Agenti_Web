"""Assistente libero, parte 2 (PO5.3-PO5.4): validatore minimo di schema, uscite strutturate, ciclo degli strumenti,
nuove regole della configurazione, riga di comando. Nessuna rete: backend finto o trasporto finto."""
from __future__ import annotations

import json

import pytest

from esercizi.assistente import ErroreAssistente, crea_assistente, valida
from esercizi.assistente.__main__ import main as cli
from esercizi.assistente.backend import BackendFinto, _decisione
from esercizi.assistente.ciclo import CicloStrumenti, Strumento, chiedi_strutturato, leggi_json, strumenti_demo
from esercizi.assistente.configurazione import FILE_PREDEFINITO
from esercizi.assistente.schema_minimo import errori_schema, parole_non_supportate, problemi_rigoroso, valida_valore
from esercizi.tests.test_assistente import Trasporto, config, scrivi

SCHEMA = json.loads((FILE_PREDEFINITO.parent / "schema_qualifica.json").read_text(encoding="utf-8"))
SENZA_ATTESA = {"attendi": lambda s: None}


# ---------------------------------------------------------------- configurazione di riferimento (decisione di France)


def test_modello_e_limiti_groq_letti_dalla_configurazione_con_data_di_verifica():
    g = config()["groq"]
    assert g["modello"] == "openai/gpt-oss-20b" and g["modello"] in g["modelli_free"]  # decisione del 20/11/2026, «per ora»
    assert g["limiti_free_indicativi"] == {"richieste_al_minuto": 30, "richieste_al_giorno": 1000, "token_al_minuto": 8000,
                                           "token_al_giorno": 200000}
    assert g["verifica_documentazione"] == "2026-11-20" and g["uscite_rigorose"] is True
    for k in ("_why_modello", "_why_modelli_free", "_why_limiti_free_indicativi", "_why_verifica_documentazione", "_why_uscite_rigorose"):
        assert g[k].strip(), k
    assert config()["ciclo_strumenti"]["richieste_al_minuto"] <= g["limiti_free_indicativi"]["richieste_al_minuto"]


def test_uscite_finte_tre_valide_e_tre_storte():
    q = config()["finto"]["qualifiche"]
    valide = sorted(n for n, u in q.items() if not valida_valore(u, SCHEMA))
    assert len(q) == 6 and valide == ["Elena Vitale", "Noemi Galbiati", "Sara Conti"]
    assert problemi_rigoroso(SCHEMA) == [] and errori_schema(SCHEMA) == [] and parole_non_supportate(SCHEMA) == []


# ---------------------------------------------------------------- validatore minimo


@pytest.mark.parametrize("valore, attesa", [
    ({"categoria": "caldo", "punteggio": 85, "motivo": "ok"}, []),
    ({"categoria": "caldo", "punteggio": 85.0, "motivo": "ok"}, []),  # 85.0 e' un intero per JSON Schema
    ({"categoria": "caldo", "punteggio": "alto", "motivo": "ok"}, ["punteggio: atteso integer"]),
    ({"categoria": "bollente", "punteggio": 1, "motivo": "ok"}, ["categoria: 'bollente' non e' fra"]),
    ({"categoria": "caldo", "punteggio": 101, "motivo": "ok"}, ["sopra il massimo"]),
    ({"categoria": "caldo", "punteggio": -1, "motivo": "ok"}, ["sotto il minimo"]),
    ({"categoria": "caldo", "punteggio": True, "motivo": "ok"}, ["trovato boolean"]),
    ({"categoria": "caldo", "punteggio": 1}, ["motivo: campo obbligatorio mancante"]),
    ({"categoria": "caldo", "punteggio": 1, "motivo": "x" * 201}, ["piu' lungo di 200"]),
    ({"categoria": "caldo", "punteggio": 1, "motivo": "ok", "azione": "x"}, ["azione: campo non ammesso"]),
    ([], ["(radice): atteso object"]),
])
def test_valida_valore_nomina_il_campo(valore, attesa):
    errori = valida_valore(valore, SCHEMA)
    assert len(errori) == len(attesa) and all(a in e for a, e in zip(attesa, errori)), errori


def test_validatore_minimo_altre_parole():
    s = {"type": "object", "properties": {"l": {"type": "array", "items": {"type": ["string", "null"], "minLength": 2}, "minItems": 1, "maxItems": 2},
                                          "c": {"const": 3}, "n": {"type": "number"}},
         "additionalProperties": {"type": "integer"}}
    assert valida_valore({"l": ["ab", None], "c": 3, "n": 1.5, "extra": 4}, s) == []
    errori = valida_valore({"l": ["a", "bb", "cc"], "c": 4, "extra": "x"}, s)
    assert any("l[0]" in e for e in errori) and any("piu' di 2" in e for e in errori) and any("c: deve valere 3" in e for e in errori)
    assert any(e.startswith("extra:") for e in errori)
    assert any("meno di 1" in e for e in valida_valore({"l": []}, s))
    assert valida_valore(1, "non uno schema") == ["(radice): schema non valido"]
    assert valida_valore(object(), {"type": "string"})[0].startswith("(radice): atteso string, trovato object")


def test_errori_dello_schema_e_parole_non_supportate():
    storto = {"type": "testo", "required": "nome", "properties": [], "minimum": "0", "maxLength": -1, "enum": [],
              "additionalProperties": 3, "items": "x", "pattern": "^a"}
    errori = errori_schema(storto)
    for parola in ("type 'testo'", "required", "properties", "minimum", "maxLength", "enum", "additionalProperties", "[]: lo schema"):
        assert any(parola in e for e in errori), (parola, errori)
    assert errori_schema([]) == ["(radice): lo schema deve essere un oggetto JSON"]
    assert errori_schema({"type": "object", "properties": {"a": {"type": "x"}}, "additionalProperties": {"type": "y"}})[1].startswith(".*")
    annidato = {"properties": {"a": {"pattern": "x"}}, "items": {"oneOf": []}, "additionalProperties": {"if": {}}}
    assert parole_non_supportate(annidato) == ["a: pattern", "[]: oneOf", ".*: if"] and parole_non_supportate(3) == []


def test_forma_rigorosa():
    s = {"type": "object", "properties": {"a": {"type": "object", "properties": {"b": {"type": "string"}}},
                                          "l": {"type": "array", "items": {"type": "object", "properties": {}, "additionalProperties": False}}},
         "required": ["a"]}
    p = problemi_rigoroso(s)
    assert "(radice): manca additionalProperties false" in p and "(radice): proprieta' non in required: l" in p
    assert "a: manca additionalProperties false" in p and problemi_rigoroso(None) == ["(radice): lo schema deve essere un oggetto JSON"]


# ---------------------------------------------------------------- uscite strutturate


def test_qualifica_col_finto_valida_storta_e_senza_uscita():
    a = crea_assistente(ambiente={})
    assert a.qualifica(" Sara Conti ") == config()["finto"]["qualifiche"]["Sara Conti"]
    with pytest.raises(ErroreAssistente, match=r"dopo 2 tentativi .*punteggio: atteso integer"):
        a.qualifica("Marco Ruggeri")
    with pytest.raises(ErroreAssistente, match="azione: campo non ammesso"):
        a.qualifica("Nadia Russo")
    with pytest.raises(ErroreAssistente, match="non ha una risposta fissa"):
        a.qualifica("Ignoto Rossi")
    with pytest.raises(ErroreAssistente, match="nome del lead vuoto"):
        a.qualifica("  ")


def test_qualifica_con_lo_schema_dello_studente(tmp_path):
    aperto = dict(SCHEMA, properties={**SCHEMA["properties"], "punteggio": {"type": "string"}})
    f = tmp_path / "schema.json"
    f.write_text(json.dumps(aperto), encoding="utf-8")
    assert crea_assistente(ambiente={}).qualifica("Marco Ruggeri", f)["punteggio"] == "alto"  # schema largo: la storta passa
    f.write_text(json.dumps({"type": "nulla"}), encoding="utf-8")
    with pytest.raises(ErroreAssistente, match="non e' scritto bene"):
        crea_assistente(ambiente={}).qualifica("Sara Conti", f)
    with pytest.raises(ErroreAssistente, match="non trovato"):
        crea_assistente(ambiente={}).qualifica("Sara Conti", tmp_path / "manca.json")
    f.write_text("{", encoding="utf-8")
    with pytest.raises(ErroreAssistente, match="JSON non valido"):
        leggi_json(f, "schema")
    f.write_text("[]", encoding="utf-8")
    with pytest.raises(ErroreAssistente, match="serve un oggetto"):
        leggi_json(f, "schema")


def test_qualifica_senza_sezioni(tmp_path):
    d = config()
    d.pop("qualifica")
    with pytest.raises(ErroreAssistente, match="sezione 'qualifica'"):
        crea_assistente(scrivi(tmp_path, d), ambiente={}).qualifica("Sara Conti")
    d = config()
    d["finto"].pop("qualifiche")
    d["qualifica"]["schema"] = str(FILE_PREDEFINITO.parent / "schema_qualifica.json")
    with pytest.raises(ErroreAssistente, match="finto.qualifiche"):
        crea_assistente(scrivi(tmp_path, d), ambiente={}).qualifica("Sara Conti")


class Sequenza:
    """Backend finto per chiedi_strutturato: restituisce i testi in ordine e registra le storie ricevute."""

    def __init__(self, *testi):
        self.testi, self.storie = list(testi), []

    def rispondi_strutturato(self, messaggi, schema, nome_schema, chiave):
        self.storie.append(messaggi)
        return self.testi.pop(0)


def test_un_solo_nuovo_tentativo_dichiarato_con_l_errore_nel_messaggio():
    b = Sequenza('{"categoria": "caldo", "punteggio": "alto", "motivo": "x"}', '{"categoria": "caldo", "punteggio": 80, "motivo": "x"}')
    assert chiedi_strutturato(b, [{"role": "user", "content": "q"}], SCHEMA, "q", "k", 1)["punteggio"] == 80
    assert "punteggio: atteso integer" in b.storie[1][-1]["content"]
    with pytest.raises(ErroreAssistente, match=r"dopo 1 tentativo .*non e' JSON valido"):
        chiedi_strutturato(Sequenza("non json"), [], SCHEMA, "q", "k", 0)


def test_groq_e_ollama_mandano_lo_schema():
    risposta = '{"categoria": "freddo", "punteggio": 5, "motivo": "ok"}'
    t = Trasporto(corpo={"choices": [{"message": {"content": risposta}}]})
    a = crea_assistente(ambiente={"ASSISTENTE_BACKEND": "groq", "GROQ_API_KEY": "k"}, trasporto=t)
    assert a.qualifica("Chiunque")["punteggio"] == 5
    rf = t.richieste[0][2]["response_format"]
    assert rf["type"] == "json_schema" and rf["json_schema"]["strict"] is True and rf["json_schema"]["schema"] == SCHEMA
    assert rf["json_schema"]["name"] == config()["qualifica"]["nome_schema"]
    t = Trasporto(corpo={"message": {"content": risposta}})
    a = crea_assistente(ambiente={"ASSISTENTE_BACKEND": "ollama"}, trasporto=t)
    assert a.qualifica("Chiunque")["categoria"] == "freddo" and t.richieste[0][2]["format"] == SCHEMA


def test_groq_uscite_rigorose_mancanti_errore_esplicito(tmp_path):
    d = config()
    d["groq"].pop("uscite_rigorose")
    a = crea_assistente(scrivi(tmp_path, d), ambiente={"ASSISTENTE_BACKEND": "groq", "GROQ_API_KEY": "k"}, trasporto=Trasporto())
    with pytest.raises(ErroreAssistente, match="uscite_rigorose"):
        a.qualifica("Sara Conti")


# ---------------------------------------------------------------- ciclo degli strumenti


class Orologio:
    def __init__(self):
        self.t, self.attese = 1000.0, []

    def __call__(self):
        return self.t

    def attendi(self, s):
        self.attese.append(round(s, 3))
        self.t += s


def test_ciclo_finto_cache_conferma_e_ritmo():
    o = Orologio()
    chieste = []
    esito, posta = crea_assistente(ambiente={}).ciclo("Scrivi a Marco Ruggeri", lambda n, a: chieste.append(n) or True,
                                                      orologio=o, attendi=o.attendi)
    assert esito.giri == 4 and [c["esito"] for c in esito.chiamate] == ["eseguito", "cache", "eseguito"]
    assert chieste == ["invia_email"] and posta[0]["a"] == "m.ruggeri@salute-piu.local"
    intervallo = 60 / config()["ciclo_strumenti"]["richieste_al_minuto"]
    assert o.attese == [intervallo] * 3  # fra 4 chiamate al modello, 3 attese


def test_ciclo_conferma_negata_e_domanda_senza_copione():
    esito, posta = crea_assistente(ambiente={}).ciclo("Scrivi a Marco Ruggeri", lambda n, a: False, **SENZA_ATTESA)
    assert esito.chiamate[-1]["esito"] == "rifiutato" and posta == []
    esito, _ = crea_assistente(ambiente={}).ciclo("ciao", lambda n, a: True, **SENZA_ATTESA)
    assert esito.giri == 1 and not esito.chiamate and "finto" in esito.risposta
    with pytest.raises(ErroreAssistente, match="vuota"):
        crea_assistente(ambiente={}).ciclo(" ", lambda n, a: True)


def test_ciclo_tetto_e_cache_scaduta(tmp_path):
    d = config()
    d["ciclo_strumenti"]["max_giri"] = 2
    d["ciclo_strumenti"]["cache_secondi_letture"] = 0
    d["ciclo_strumenti"]["file_strumenti"] = str(FILE_PREDEFINITO.parent / "strumenti_demo.json")
    o = Orologio()
    with pytest.raises(ErroreAssistente, match="tetto di 2 giri"):
        crea_assistente(scrivi(tmp_path, d), ambiente={}).ciclo("Scrivi a Marco Ruggeri", lambda n, a: True, orologio=o, attendi=o.attendi)
    d["ciclo_strumenti"]["max_giri"] = 4
    esito, _ = crea_assistente(scrivi(tmp_path, d), ambiente={}).ciclo("Scrivi a Marco Ruggeri", lambda n, a: True, orologio=o, attendi=o.attendi)
    assert [c["esito"] for c in esito.chiamate] == ["eseguito", "eseguito", "eseguito"]  # cache di 0 secondi: nessun riuso
    d["ciclo_strumenti"].pop("file_strumenti")
    with pytest.raises(ErroreAssistente, match="file_strumenti"):
        crea_assistente(scrivi(tmp_path, d), ambiente={}).ciclo("x", lambda n, a: True)


class Copione:
    def __init__(self, *passi):
        self.passi = list(passi)

    def scegli(self, messaggi, strumenti):
        return self.passi.pop(0)


def _ciclo(backend, **regole):
    r = {"max_giri": 5, "strumenti_con_conferma": ["invia_email"], "cache_secondi_letture": 60, "richieste_al_minuto": 60, **regole}
    eseguiti = []
    s = Strumento("leggi", "legge", {"type": "object", "properties": {"id": {"type": "integer"}}, "required": ["id"],
                                     "additionalProperties": False}, False, lambda a: eseguiti.append(a) or {"ok": a["id"]})
    w = Strumento("scrivi", "scrive", {"type": "object"}, True, lambda a: eseguiti.append(a) or {"scritto": True})
    o = Orologio()
    return CicloStrumenti(backend, r, [s, w], lambda n, a: True, orologio=o, attendi=o.attendi), eseguiti


def test_ciclo_argomenti_storti_tornano_al_modello_e_strumento_sconosciuto():
    c, eseguiti = _ciclo(Copione({"strumento": "leggi", "argomenti": '{"id": "uno"}'}, {"strumento": "leggi", "argomenti": "non json"},
                                 {"strumento": "leggi", "argomenti": '{"id": 1}'}, {"strumento": "scrivi", "argomenti": "{}"},
                                 {"strumento": "scrivi", "argomenti": "{}"}))
    with pytest.raises(ErroreAssistente, match="tetto di 5"):
        c.esegui([{"role": "user", "content": "q"}])
    assert eseguiti == [{"id": 1}, {}, {}]  # gli storti non si eseguono; chi scrive non passa mai dalla cache
    c, _ = _ciclo(Copione({"strumento": "cancella_tutto", "argomenti": "{}"}))
    with pytest.raises(ErroreAssistente, match="'cancella_tutto', che non esiste"):
        c.esegui([])


def test_decisioni_di_groq_e_ollama_e_risposte_storte():
    assert _decisione({"content": "fatto"}, False, "Groq") == {"risposta": "fatto"}
    m = {"content": "", "tool_calls": [{"id": "1", "function": {"name": "leggi", "arguments": '{"id": 1}'}}]}
    assert _decisione(m, False, "Groq") == {"strumento": "leggi", "argomenti": '{"id": 1}'}
    m = {"content": "", "tool_calls": [{"function": {"name": "leggi", "arguments": {"id": 1}}}]}
    assert _decisione(m, True, "Ollama") == {"strumento": "leggi", "argomenti": '{"id": 1}'}
    with pytest.raises(ErroreAssistente, match="non sono una stringa JSON"):
        _decisione(m, False, "Groq")
    with pytest.raises(ErroreAssistente, match="risposta vuota"):
        _decisione({"content": " "}, False, "Groq")
    with pytest.raises(ErroreAssistente, match="non leggibile"):
        _decisione({"tool_calls": [{"nome": "x"}]}, False, "Groq")


def test_ciclo_con_groq_e_ollama_via_trasporto():
    chiamata = {"choices": [{"message": {"content": None, "tool_calls": [
        {"id": "c1", "type": "function", "function": {"name": "cerca_contatto", "arguments": '{"nome": "Sara Conti"}'}}]}}]}
    t = Trasporto(corpo=chiamata)
    a = crea_assistente(ambiente={"ASSISTENTE_BACKEND": "groq", "GROQ_API_KEY": "k"}, trasporto=t)
    assert a.backend.scegli([], [])["strumento"] == "cerca_contatto"
    assert t.richieste[0][2]["tools"] == [] and t.richieste[0][2]["model"] == config()["groq"]["modello"]
    t = Trasporto(corpo={"message": {"content": "", "tool_calls": [{"function": {"name": "cerca_contatto", "arguments": {"nome": "x"}}}]}})
    a = crea_assistente(ambiente={"ASSISTENTE_BACKEND": "ollama"}, trasporto=t)
    assert a.backend.scegli([], [{"type": "function"}]) == {"strumento": "cerca_contatto", "argomenti": '{"nome": "x"}'}
    with pytest.raises(ErroreAssistente, match="non leggibile"):
        crea_assistente(ambiente={"ASSISTENTE_BACKEND": "ollama"}, trasporto=Trasporto(corpo={"message": "x"})).chiedi("ciao")


def test_copione_finto_troppo_corto_e_strumenti_demo_storti(tmp_path):
    b = BackendFinto({"risposte": {}, "risposta_predefinita": "{domanda}", "copioni_strumenti": {"q": [{"risposta": "r"}]}})
    with pytest.raises(ErroreAssistente, match="solo 1 passi"):
        b.scegli([{"role": "user", "content": "q"}, {"role": "tool", "content": "{}"}], [])
    f = tmp_path / "s.json"
    f.write_text(json.dumps({"strumenti": {}}), encoding="utf-8")
    with pytest.raises(ErroreAssistente, match="manca"):
        strumenti_demo(f, [])
    s = {x.nome: x for x in strumenti_demo(FILE_PREDEFINITO.parent / "strumenti_demo.json", [])}
    assert s["cerca_contatto"].esegui({"nome": "nessuno"}) == {"trovato": False, "nome": "nessuno"}
    assert s["cerca_contatto"].dichiarazione()["function"]["parameters"]["additionalProperties"] is False


# ---------------------------------------------------------------- nuove regole della configurazione


@pytest.mark.parametrize("modifica, problema", [
    (lambda d: d.pop("ciclo_strumenti"), "manca la sezione 'ciclo_strumenti'"),
    (lambda d: d["ciclo_strumenti"].update(max_giri=None), "max_giri' deve essere un intero >= 1"),
    (lambda d: d["ciclo_strumenti"].update(max_giri=True), "max_giri"),
    (lambda d: d["ciclo_strumenti"].update(strumenti_con_conferma="invia_email"), "strumenti_con_conferma"),
    (lambda d: d["ciclo_strumenti"].update(cache_secondi_letture=-1), "cache_secondi_letture"),
    (lambda d: d["ciclo_strumenti"].update(richieste_al_minuto=0), "richieste_al_minuto' deve essere"),
    (lambda d: d["ciclo_strumenti"].update(richieste_al_minuto=31), "supera il limite indicativo del piano gratuito (30)"),
    (lambda d: d["ciclo_strumenti"].update(file_strumenti=""), "file_strumenti"),
    (lambda d: d["ciclo_strumenti"].pop("_why_max_giri"), "_why_max_giri"),
    (lambda d: d["ciclo_strumenti"].pop("_why"), "'ciclo_strumenti' non ha '_why'"),
    (lambda d: d["groq"].pop("limiti_free_indicativi"), "manca 'groq.limiti_free_indicativi'"),
    (lambda d: d["groq"]["limiti_free_indicativi"].pop("token_al_minuto"), "token_al_minuto"),
    (lambda d: d["groq"]["limiti_free_indicativi"].update(richieste_al_giorno="mille"), "richieste_al_giorno"),
    (lambda d: d["qualifica"].update(tentativi_dopo_errore=3), "tentativi_dopo_errore"),
    (lambda d: d["qualifica"].update(domanda="Qualifica il lead"), "{nome}"),
    (lambda d: d["qualifica"].update(schema=""), "qualifica.schema"),
    (lambda d: d.update(qualifica=[]), "'qualifica' deve essere un oggetto"),
    (lambda d: d["finto"].update(qualifiche=[]), "finto.qualifiche"),
])
def test_validatore_nuove_regole(modifica, problema):
    d = config()
    modifica(d)
    assert any(problema in p for p in valida(d)), valida(d)


# ---------------------------------------------------------------- riga di comando


def test_riga_di_comando_qualifica_e_ciclo(capsys, monkeypatch):
    monkeypatch.delenv("ASSISTENTE_BACKEND", raising=False)
    assert cli(["--qualifica", "Sara Conti"]) == 0 and '"categoria": "caldo"' in capsys.readouterr().out
    assert cli(["--qualifica", "Pietro Gatti"]) == 2 and "categoria: 'bollente'" in capsys.readouterr().err
    monkeypatch.setattr("esercizi.assistente.ciclo.time.sleep", lambda s: None)
    assert cli(["--ciclo", "Scrivi a Marco Ruggeri"], conferma=lambda n, a: True) == 0
    uscita = capsys.readouterr().out
    assert "cerca_contatto -> cache" in uscita and "(simulata) email a m.ruggeri@salute-piu.local" in uscita and "(4 giri)" in uscita
    assert cli(["ciao", "--qualifica", "x"]) == 2 and "una sola cosa" in capsys.readouterr().err
    assert cli([]) == 2


def test_conferma_da_terminale(monkeypatch, capsys):
    from esercizi.assistente.__main__ import chiedi_conferma
    monkeypatch.setattr("builtins.input", lambda prompt: "s")
    assert chiedi_conferma("invia_email", {"a": "x"}) is True
    monkeypatch.setattr("builtins.input", lambda prompt: "")
    assert chiedi_conferma("invia_email", {"a": "x"}) is False and "invia_email" in capsys.readouterr().out


def test_lezioni_che_citano_i_limiti_groq_usano_quelli_della_configurazione():
    """Guardia del «tutto parametrico»: dove una lezione dell'Officina porta i limiti al minuto di Groq in un oggetto
    (richieste_al_minuto e token_al_minuto), devono essere quelli di assistente.json (groq.limiti_free_indicativi)."""
    from corso.config import RADICE_PROGETTO
    limiti = config()["groq"]["limiti_free_indicativi"]

    def oggetti(nodo):
        if isinstance(nodo, dict):
            if "richieste_al_minuto" in nodo and "token_al_minuto" in nodo:
                yield nodo
            for v in nodo.values():
                yield from oggetti(v)
        elif isinstance(nodo, list):
            for v in nodo:
                yield from oggetti(v)

    trovati = 0
    for f in sorted((RADICE_PROGETTO / "dati" / "officina" / "lezioni").glob("*.json")):
        for o in oggetti(json.loads(f.read_text(encoding="utf-8"))):
            trovati += 1
            assert (o["richieste_al_minuto"], o["token_al_minuto"]) == (limiti["richieste_al_minuto"], limiti["token_al_minuto"]), f.name
    assert trovati >= 1
