# Convenzioni GenAI di OpenTelemetry in breve

OpenTelemetry è lo standard più usato per le tracce; le sue convenzioni GenAI dicono come chiamare le righe (span) di un
agente. Riassunto scritto per il corso. Le convenzioni sono ancora in sviluppo: nomi e attributi possono cambiare, per questo l'elenco usato dal correttore sta nella configurazione.

## Nomi degli span: operazione + oggetto
- `invoke_agent <nome dell'agente>` — tutta la richiesta (il primo span, che contiene gli altri);
- `chat <modello>` — una chiamata al modello;
- `execute_tool <nome dello strumento>` — una chiamata a uno strumento.

Un nome come `passo`, `llm` o `tool` non dice né l'operazione né l'oggetto: in un albero di 50 span non si trova niente.

## Attributi da mettere sempre
| Attributo | Che cosa dice |
|---|---|
| `gen_ai.operation.name` | l'operazione: invoke_agent, chat, execute_tool |
| `gen_ai.provider.name` | chi serve il modello (es. ollama, groq) |
| `gen_ai.request.model` | il modello chiesto |
| `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens` | token di input e di output: il costo |
| `gen_ai.tool.name` | lo strumento chiamato |
| `ricetta.versione` | attributo **nostro** (O7): quale ricetta ha prodotto la traccia |

## Contenuti: solo su consenso esplicito
I messaggi (`gen_ai.input.messages`, `gen_ai.output.messages`), le istruzioni di sistema (`gen_ai.system_instructions`),
gli argomenti e i risultati degli strumenti (`gen_ai.tool.call.arguments`, `gen_ai.tool.call.result`) si registrano solo se
qualcuno lo decide esplicitamente. Con i dati dei clienti di un CRM restano **fuori**: niente prompt, niente email negli attributi.
Nel file `telemetria.json` del corso la scelta si scrive in `cattura_contenuti`: `NO_CONTENT` (niente), `SPAN_ONLY`, `EVENT_ONLY`, `SPAN_AND_EVENT`.

## Errori
Un errore resta sullo span: `span.record_exception(e)` e `span.set_status(Status(StatusCode.ERROR))`, poi si rilancia
(o si restituisce un errore esplicito). Un `except Exception: pass` cancella proprio il segnale che serviva stanotte.

## Dove vanno le tracce
- OTLP via HTTP: porta **4318**, percorso `/v1/traces`. OTLP via gRPC: porta 4317.
- Jaeger, uno dei programmi gratuiti che mostrano le tracce, ha l'interfaccia sulla porta **16686**: lì si guardano le
  tracce, non si mandano.
