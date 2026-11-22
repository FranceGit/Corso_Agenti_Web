"""Server MCP di riferimento del CRM dell'Officina (O4, PO4.3-PO4.4): DA LEGGERE e, in Codespaces, da avviare.

Config-first: tutto (strumenti esposti, schemi, descrizioni, annotazioni, trasporto, ambiti) sta in server_crm.json;
qui non ci sono valori. Nemmeno l'ora: l'istante corrente arriva da un orologio passato a crea_server (main passa
quello di sistema, i test uno fermo). Usa MCPServer dell'SDK Python ufficiale v2 (pacchetto «mcp», provato con la 2.3.0 il 20/11/2026).

Avvio, dalla radice del repo dell'Officina:
    pip install mcp==2.3.0                                              # una volta (non e' nei requisiti del kit)
    python -m officina.o4.server_crm --config officina/o4/server_crm.json             # stdio (il client lo avvia)
    CRM_MCP_TOKEN=... python -m officina.o4.server_crm --config officina/o4/server_crm.json --transport streamable-http

Che cosa fa, e perche':
  - registra SOLO gli strumenti che sa eseguire (cerca_contatto, crea_appuntamento, invia_email): uno strumento nel
    file senza implementazione (es. esegui_sql) ferma l'avvio con un errore che lo dice, mai un'esecuzione «generica»;
  - pubblica gli inputSchema e gli outputSchema del file e valida gli argomenti PRIMA di eseguire (validatore minimo
    dell'assistente): argomenti storti = risultato con isError e un messaggio che dice il formato giusto;
  - stdout porta solo messaggi MCP: i log vanno su stderr;
  - in HTTP: ascolta sull'host del file (127.0.0.1), accetta solo le origini elencate, e vuole «Authorization: Bearer»
    col token letto dalla variabile d'ambiente NOMINATA in trasporto.variabile_token (mai il valore nel file).
    Un token che non e' il suo viene rifiutato con 401 e non viene inoltrato a nessuno;
  - crea_appuntamento accetta date ISO 8601 con fuso (2026-12-01T10:00:00+01:00, confrontata cosi' com'e') e senza
    fuso (2026-12-01T10:00:00, letta come ora LOCALE della macchina del server); nel passato = errore guidato;
  - invia_email non spedisce niente: e' un esempio. I contatti vengono da officina/o4/dati/lead.csv.
Il correttore dell'esercizio 10 NON avvia questo server: legge server_crm.json come testo.
"""
from __future__ import annotations

import argparse
import csv
import hmac
import json
import os
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

from assistente.schema_minimo import errori_schema, valida_valore

CARTELLA = Path(__file__).resolve().parent
CONTATTI = CARTELLA / "dati" / "lead.csv"


def log(messaggio: str) -> None:
    print(f"[server_crm] {messaggio}", file=sys.stderr)  # mai su stdout: e' il canale dei messaggi MCP


def carica_config(percorso: Path) -> dict:
    if not percorso.is_file():
        raise SystemExit(f"configurazione non trovata: {percorso}")
    try:
        return json.loads(percorso.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise SystemExit(f"{percorso}: JSON non valido alla riga {e.lineno} ({e.msg})") from e


# ---------------------------------------------------------------- implementazioni (le uniche che il server conosce)


def _contatti() -> list[dict]:
    with CONTATTI.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def cerca_contatto(nome: str) -> dict[str, Any]:
    trovati = [c for c in _contatti() if c["nome"].strip().lower() == nome.strip().lower()]
    return {"trovato": bool(trovati), "contatti": trovati}


def orologio_di_sistema() -> datetime:
    """L'istante corrente CON fuso (quello locale della macchina): lo passa main a crea_server."""
    return datetime.now().astimezone()


def crea_appuntamento(contatto_email: str, data: str, adesso: datetime) -> dict[str, Any]:
    """Date con fuso: confrontate cosi' come sono. Date senza fuso: ora locale della macchina del server
    (datetime.astimezone() su una data senza fuso usa il fuso locale). «adesso» deve avere il fuso."""
    from mcp.server.mcpserver.exceptions import ToolError
    if adesso.tzinfo is None:
        raise ValueError("l'orologio deve dare un istante con fuso (es. datetime.now().astimezone())")
    try:
        quando = datetime.fromisoformat(data)
    except ValueError as e:
        raise ToolError(f"data '{data}' non leggibile: usa ISO 8601, per esempio 2026-12-01T10:00:00") from e
    confrontabile = quando if quando.tzinfo is not None else quando.astimezone()
    if confrontabile <= adesso:
        raise ToolError(f"data '{data}' nel passato: serve una data futura in ISO 8601 (es. 2026-12-01T10:00:00)")
    return {"creato": True, "contatto_email": contatto_email, "data": quando.isoformat()}


def invia_email(a: str, oggetto: str, testo: str) -> dict[str, Any]:
    log(f"(simulata) email a {a}: {oggetto}")
    return {"inviata": False, "simulata": True, "a": a}


def implementazioni(orologio: Callable[[], datetime]) -> dict[str, Callable[..., dict[str, Any]]]:
    """Le funzioni registrate come strumenti: firme con i soli argomenti del modello, l'orologio resta qui dentro."""
    def crea_appuntamento_ora(contatto_email: str, data: str) -> dict[str, Any]:
        return crea_appuntamento(contatto_email, data, orologio())

    return {"cerca_contatto": cerca_contatto, "crea_appuntamento": crea_appuntamento_ora, "invia_email": invia_email}


NOMI_IMPLEMENTATI = frozenset(implementazioni(orologio_di_sistema))


def controlla_config(cfg: dict) -> list[str]:
    """Problemi che impediscono l'avvio (il correttore dell'esercizio ne controlla di piu')."""
    strumenti = cfg.get("strumenti")
    if not isinstance(strumenti, dict) or not strumenti:
        return ["manca 'strumenti'"]
    out = [f"lo strumento '{n}' non ha un'implementazione nel server di riferimento: toglilo da server_crm.json"
           for n in strumenti if n not in NOMI_IMPLEMENTATI]
    for n, s in strumenti.items():
        if not isinstance(s, dict) or not isinstance(s.get("inputSchema"), dict):
            out.append(f"'{n}': manca inputSchema")
            continue
        if not isinstance(s.get("description"), str) or not s["description"].strip():
            out.append(f"'{n}': manca description (il testo con cui il modello sceglie lo strumento)")
        out += [f"'{n}'.inputSchema: {p}" for p in errori_schema(s["inputSchema"])]
        if "outputSchema" in s:
            out += [f"'{n}'.outputSchema: {p}" for p in errori_schema(s["outputSchema"])]
    t = cfg.get("trasporto")
    if not isinstance(t, dict) or t.get("tipo") not in ("stdio", "http"):
        out.append("trasporto.tipo deve essere 'stdio' o 'http'")
    return out


def crea_server(cfg: dict, orologio: Callable[[], datetime]):
    from mcp.server import MCPServer
    from mcp.server.mcpserver.exceptions import ToolError
    from mcp_types import ToolAnnotations

    definizioni = cfg["strumenti"]

    class ServerCRM(MCPServer):
        async def list_tools(self):
            """Gli schemi pubblicati sono quelli del file, non quelli dedotti dalle firme Python."""
            strumenti = await super().list_tools()
            for t in strumenti:
                d = definizioni[t.name]
                t.input_schema = d["inputSchema"]
                t.output_schema = d.get("outputSchema")
            return strumenti

        async def call_tool(self, name, arguments, context=None):
            if name in definizioni:
                errori = valida_valore(arguments or {}, definizioni[name]["inputSchema"])
                if errori:
                    raise ToolError("argomenti non validi: " + "; ".join(errori))
            return await super().call_tool(name, arguments, context)

    server = ServerCRM(name=cfg["server"]["nome"], version=cfg["server"]["versione"])
    funzioni = implementazioni(orologio)
    for nome, d in definizioni.items():
        server.add_tool(funzioni[nome], name=nome, description=d["description"],
                        annotations=ToolAnnotations(**d["annotations"]) if isinstance(d.get("annotations"), dict) else None,
                        structured_output="outputSchema" in d)
    return server


def app_http(server, t: dict):
    """Streamable HTTP con le difese del file: origini elencate, token dalla variabile nominata, 401 a chi non ce l'ha."""
    from mcp.server.transport_security import TransportSecuritySettings

    nome_variabile = t.get("variabile_token")
    if not nome_variabile:
        raise SystemExit("trasporto http senza 'variabile_token': serve il NOME della variabile col token (mai il valore nel file)")
    atteso = os.environ.get(nome_variabile, "")
    if not atteso:
        raise SystemExit(f"la variabile d'ambiente {nome_variabile} e' vuota: impostala (in Codespaces come segreto) e riavvia")
    atteso_bytes = atteso.encode("utf-8")
    sicurezza = TransportSecuritySettings(enable_dns_rebinding_protection=True,
                                          allowed_hosts=[f"{t['host']}:*", f"{t['host']}"],
                                          allowed_origins=list(t["origini_ammesse"]))
    interna = server.streamable_http_app(transport_security=sicurezza, host=t["host"])

    async def app(scope, receive, send):
        if scope["type"] == "http":
            # confronto tra BYTES: un'intestazione con caratteri non ASCII e' solo un token sbagliato (401), mai un 500
            intestazioni = {k.lower(): v for k, v in scope.get("headers", [])}
            dato = intestazioni.get(b"authorization", b"")
            if not (dato.startswith(b"Bearer ") and hmac.compare_digest(dato[7:], atteso_bytes)):
                await send({"type": "http.response.start", "status": 401,
                            "headers": [(b"content-type", b"application/json"), (b"www-authenticate", b"Bearer")]})
                await send({"type": "http.response.body", "body": b'{"errore": "token mancante o non valido"}'})
                return
        await interna(scope, receive, send)

    return app


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Server MCP di riferimento del CRM dell'Officina")
    p.add_argument("--config", default=str(CARTELLA / "server_crm.json"))
    p.add_argument("--transport", choices=["stdio", "streamable-http"], default=None,
                   help="predefinito: quello di trasporto.tipo nel file")
    a = p.parse_args(argv)
    cfg = carica_config(Path(a.config))
    problemi = controlla_config(cfg)
    if problemi:
        for x in problemi:
            log(x)
        return 2
    server = crea_server(cfg, orologio_di_sistema)
    t = cfg["trasporto"]
    scelto = a.transport or ("streamable-http" if t["tipo"] == "http" else "stdio")
    if scelto == "stdio":
        log("in ascolto su stdio")
        server.run("stdio")
        return 0
    import uvicorn
    log(f"in ascolto su http://{t['host']}:{t['porta']}/mcp")
    uvicorn.run(app_http(server, t), host=t["host"], port=t["porta"], log_level="warning")
    return 0


if __name__ == "__main__":
    sys.exit(main())
