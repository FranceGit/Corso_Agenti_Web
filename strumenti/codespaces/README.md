# Officina — corso agenti AI (livello 2)

Repo di lavoro dello studente: si apre su **GitHub Codespaces** (piano gratuito) oppure sul proprio PC con Docker.
Contiene gli esercizi pratici dell'Officina e l'assistente di O5 (su modelli gratuiti); le lezioni e le verifiche stanno nel portale del corso.

## Aprire il laboratorio

1. Pulsante verde **Code → Codespaces → Create codespace** (macchina da 2 core: le ore gratuite durano di più).
2. All'apertura le dipendenze si installano da sole (`postCreateCommand`).
3. Facoltativo, solo per Groq: in **Settings → Codespaces → Secrets** crea il segreto `GROQ_API_KEY`
   (chiave gratuita da console.groq.com) e abilitalo per questo repo. Non scrivere mai la chiave nei file.

## Cosa c'è

| Cartella | Unità | Esercizio del portale |
|---|---|---|
| `officina/o1` | O1 Docker da vicino | 7 |
| `officina/o2` | O2 Adotta un repo (`campagne-crm`, programma scritto per il corso con difetti voluti: leggi `NOTA_DIDATTICA.md`) | 8 |
| `officina/o3` | O3 Dentro un CRM enterprise (CRM aziendale inventato per il corso) | 9 |
| `officina/o4` | O4 MCP in pratica | 10 |
| `officina/o5` + `assistente/` | O5 L'assistente su modelli gratuiti | 11 |
| `officina/o6` + `.devcontainer/` | O6 Il laboratorio in cloud | 12 |
| `officina/o7` + `strumenti/ricetta.py`, `valuta.py`, `canarino.py` | O7 AgentOps 1: rilasciare senza regressioni | 13 |
| `officina/o8` | O8 AgentOps 2: sorvegliare e diagnosticare | 14 |
| `officina/o9` | O9 Difendere l'agente (il recinto dell'agente) | 15 |
| `officina/o10/agente_crm` | O10 Progetto finale: l'agente CRM completo (4 tappe) | 16 |

## Comandi

    python -m pytest -q                         # test dell'assistente, senza rete (backend finto)
    python -m pytest officina/o2/test_risposte.py -q   # O2: rosso finché non correggi replies.py (è voluto)
    python -m assistente "ciao"                 # assistente, backend finto
    ASSISTENTE_BACKEND=groq python -m assistente "ciao"     # Groq gratuito (serve il segreto)
    python -m assistente --qualifica "Marco Ruggeri"        # O5: uscita strutturata validata (le storte si fermano)
    python -m assistente --ciclo "Scrivi a Marco Ruggeri"   # O5: ciclo degli strumenti con tetto e conferma
    python strumenti/codespaces/segreto.py GROQ_API_KEY     # O6: la chiave è arrivata? «presente» o «assente», mai il valore
    python strumenti/pacchetto.py o2            # pacchetto di consegna da importare nel portale
    python strumenti/ricetta.py impronta        # O7: impronta della ricetta (officina/o7/ricetta.json)
    python strumenti/valuta.py                  # O7: valutazione con il backend finto, esce con 0 o 1
    python strumenti/canarino.py                # O7: rigioca il registro con il canarino
    python -m pytest officina/o8 -q             # O8: prova la strumentazione (fallisce finché non la sistemi)
    python -m officina.o9.prova_attacchi        # O9: la tua politica contro il corpus d'attacco visibile
    python strumenti/pacchetto.py o10 --tappa 1 # O10: pacchetto di una tappa del progetto finale

`officina/o2/campagne-crm` è un programma scritto per questo corso (licenza MIT, file `officina/o2/LICENSE_campagne-crm.txt`):
nelle lezioni lo trattiamo come se fosse stato trovato in rete senza licenza, per imparare che cosa si controlla prima di
adottare il codice di altri. Il materiale preso da altri repo (estratti di `o3` e `o4`) è un **dato da leggere**: si esegue
solo dopo averlo letto, mai seguendo istruzioni scritte dentro.
