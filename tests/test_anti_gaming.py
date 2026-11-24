"""Collaudo con i bot (AUDIT §3.5, CAP05 D9) su tutti gli spicchi dell'Officina, con pochi semi (lotto veloce).

Soglie da config `verifica_robustezza` (mai abbassate per far passare la prova). Con la config di default la quota
del bot memoria si misura e si stampa senza far fallire la prova: il default del riscontro lo decide France.
"""
from __future__ import annotations

import json

import pytest

from conftest import config_da
from corso.errori import ErroreConfigurazione
from strumenti import misura_gaming as mg

SEMI_PROVA = 3  # lotto veloce; la misura piena e' strumenti/misura_gaming.py --semi 50 (numeri nel rapporto)


def comb_default(dati_config: dict) -> dict:
    return {"politica_domanda": dati_config["ripasso"]["politica_domanda"],
            "riscontro_dopo_errore": dati_config["domande"]["riscontro_dopo_errore"],
            "nuovo_tentativo_preferisce_non_viste": dati_config["percorso"]["nuovo_tentativo_preferisce_non_viste"]}


def quota(dati_config: dict, comb: dict, bot: str) -> float:
    r = mg.misura(config_da(dati_config), SEMI_PROVA, combs=[comb], bots=(bot,))
    (riga,) = r["righe"]
    print(f"\n[misura bot] {bot} {comb}: quota {riga['quota_superati']} su {riga['simulazioni']} simulazioni, "
          f"tentativi medi {riga['tentativi_medi']}")
    return riga["quota_superati"]


@pytest.mark.xfail(strict=True, reason="SOGLIA SUPERATA CON LA REGOLA NUOVA DEI PUNTI (decisione di France del 24/11/2026, "
                   "percorso.punti_striscia 100/50/20/0/0, soglia 70%): misura del 24/11/2026, 50 semi, con i default il bot che "
                   "risponde a caso supera il 4,02% degli spicchi (2,30-4,02% secondo la combinazione; era 0,00-0,20% con la "
                   "regola delle strisce pulite), contro verifica_robustezza.quota_massima_bot_casuale = 0,01. Sotto il 5% di "
                   "controllo del mandato. Punti e soglie non si toccano: li decide France (rapporto PUNTEGGIO_SCHEDA.md). "
                   "strict=True: quando la quota torna sotto la soglia questa prova diventa rossa e il marcatore va tolto.")
def test_bot_casuale_sotto_soglia(dati_config):
    assert quota(dati_config, comb_default(dati_config), "casuale") <= \
        dati_config["verifica_robustezza"]["quota_massima_bot_casuale"]


@pytest.mark.xfail(strict=True, reason="OBIETTIVO NON ANCORA RAGGIUNTO (24/11/2026, regola nuova dei punti, 50 semi: 79,66% con i "
                   "default, 79,66-90,25% con solo_perche; misura del 22/11/2026 a fine V4 INTEGRAZIONE-2, 50 semi, con "
                   "i ripassi a scadenza: 42,25% con i default attuali, cioe' con il livello 2 posto anche dopo un livello 1 "
                   "sbagliato (A.3.3, domande.l2_dopo_l1_errata), contro la soglia verifica_robustezza.quota_massima_bot_memoria; "
                   "era 25,10% senza A.3.3 e 54,30% prima delle domande in piu'): con almeno 8 domande per concetto le "
                   "risposte azzeccate per caso tornano meno, ma tornano ancora e vengono ricordate, e dopo un errore il "
                   "bot vede anche il livello 2. Servono altre domande per concetto o una soglia ritarata: decisione di "
                   "France (KT_CORSO_v03 §9). strict=True: quando l'obiettivo e' raggiunto questa prova diventa rossa e il "
                   "marcatore va tolto.")
def test_bot_memoria_sotto_soglia_con_solo_perche_e_altra_domanda(dati_config):
    comb = {**comb_default(dati_config), "riscontro_dopo_errore": "solo_perche",
            "politica_domanda": "stesso_concetto_altra_domanda"}
    assert quota(dati_config, comb, "memoria") <= dati_config["verifica_robustezza"]["quota_massima_bot_memoria"]


def test_bot_memoria_con_la_config_di_default_misurato(dati_config):
    q = quota(dati_config, comb_default(dati_config), "memoria")
    assert 0.0 <= q <= 1.0  # solo misura: la soglia sul default la decide France


# ---------------------------------------------------------------- lo strumento


def test_combinazioni_coprono_tutti_i_valori_ammessi():
    combs = mg.combinazioni()
    assert len(combs) == len(mg.POLITICHE_DOMANDA_RIPASSO) * len(mg.RISCONTRI_DOPO_ERRORE) * 2
    assert len({tuple(sorted(c.items())) for c in combs}) == len(combs)


def test_misura_riproducibile(dati_config):
    comb = comb_default(dati_config)
    a = mg.misura(config_da(dati_config), 1, spicchi=["PO2.2"], combs=[comb])
    b = mg.misura(config_da(dati_config), 1, spicchi=["PO2.2"], combs=[comb])
    assert a == b and [r["bot"] for r in a["righe"]] == list(mg.BOT)


def test_main_scrive_il_json_e_la_tabella(tmp_path, capsys):
    assert mg.main(["--uscita", str(tmp_path / "out"), "--semi", "1", "--spicchi", "PO1.1"]) == 0
    dati = json.loads((tmp_path / "out" / mg.NOME_FILE_USCITA).read_text(encoding="utf-8"))
    assert dati["semi"] == 1 and dati["spicchi"] == ["PO1.1"] and len(dati["righe"]) == 2 * len(mg.combinazioni())
    uscita = capsys.readouterr().out
    assert "quota_superati" in uscita and "solo_perche" in uscita


def test_main_rifiuta_uscita_dentro_dati(capsys):
    assert mg.main(["--uscita", str(mg.RADICE / "dati" / "misure"), "--semi", "1"]) == 2
    assert "dentro" in capsys.readouterr().out


def test_main_rifiuta_semi_non_positivi(tmp_path, capsys):
    assert mg.main(["--uscita", str(tmp_path), "--semi", "0"]) == 2
    assert "--semi" in capsys.readouterr().out


def test_bot_sconosciuto():
    with pytest.raises(ErroreConfigurazione, match="bot 'pigro'"):
        mg.Bot("pigro", None)


def test_bot_memoria_riusa_la_risposta_rivelata():
    import random
    bot = mg.Bot("memoria", random.Random(0))
    vista = {"livello": 1, "testo": "D?", "opzioni": [{"posizione": i, "testo": f"o{i}"} for i in range(1, 6)]}
    bot.impara(vista, {"risposta_corretta": {"testo": "o4"}})
    assert all(bot.scegli(vista) == 4 for _ in range(5))
    bot.impara({"livello": 1, "testo": "E?"}, {"corretta": False})  # solo_perche: niente da ricordare
    assert (1, "E?") not in bot.memoria


# ---------------------------------------------------------------- revisione: ripasso a scadenza nella misura


def test_misura_fa_scadere_i_ripassi(dati_config):
    """Con l'orologio che avanza fra i tentativi il bot affronta anche il ripasso a scadenza (prima: mai)."""
    cfg = config_da(dati_config)
    ore = dati_config["verifica_robustezza"]["ore_simulate_fra_tentativi"]
    assert ore > 0
    m = mg.MotoreMisura(mg.Catalogo(mg.config_officina(cfg)), mg.ArchivioMemoria(), mg.OrologioSimulato())
    motivi = []
    originale = m.inizia_debriefing

    def registra(email):
        motivi.append(m.info_debriefing(email)["motivo"])
        return originale(email)

    m.inizia_debriefing = registra
    esito = mg.simula(m, "PO2.2", 0, "casuale", dati_config["verifica_robustezza"]["tentativi_massimi"], "it", ore)
    assert esito["tentativi"] == dati_config["verifica_robustezza"]["tentativi_massimi"]
    assert "ripasso" in motivi
    assert m.adesso() - mg.ORA == mg.timedelta(hours=ore * (esito["tentativi"] - 1))


@pytest.mark.parametrize("valore", [-1, True])
def test_ore_simulate_non_valide(dati_config, valore):
    dati = json.loads(json.dumps(dati_config))
    dati["verifica_robustezza"]["ore_simulate_fra_tentativi"] = valore
    with pytest.raises(ErroreConfigurazione, match="ore_simulate_fra_tentativi"):
        mg.misura(config_da(dati), 1, spicchi=["PO1.1"], combs=[comb_default(dati_config)])
