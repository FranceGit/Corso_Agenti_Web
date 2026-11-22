"""Validatore MINIMO di JSON Schema per il correttore dell'Officina (jsonschema non e' una dipendenza del progetto).

Gestisce solo le parole chiave elencate in GESTITE; le annotazioni ($schema, title, description...) si ignorano
perche' non cambiano la validazione. Una parola chiave diversa NON viene ignorata in silenzio: compare fra i
problemi dello schema (schema_non_gestito), cosi' il verbale dice che cosa il validatore non sa controllare.
Ogni errore nomina il campo (percorso stile $.campo.sotto).
"""
from __future__ import annotations

import re

GESTITE = {"type", "required", "enum", "properties", "additionalProperties", "items", "minLength", "maxLength",
           "minimum", "maximum", "format"}
ANNOTAZIONI = {"$schema", "$id", "$comment", "title", "description", "examples", "default"}
FORMATO_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
TIPI = {
    "object": lambda v: isinstance(v, dict),
    "array": lambda v: isinstance(v, list),
    "string": lambda v: isinstance(v, str),
    "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
    "number": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
    "boolean": lambda v: isinstance(v, bool),
    "null": lambda v: v is None,
}


def schema_non_gestito(schema, percorso: str = "$") -> list[str]:
    """Parole chiave che il validatore minimo non sa controllare (o tipi sconosciuti), con il punto dello schema."""
    if not isinstance(schema, dict):
        return [f"{percorso}: lo schema deve essere un oggetto"]
    out = [f"{percorso}: parola chiave «{k}» non gestita" for k in schema if k not in GESTITE | ANNOTAZIONI]
    tipi = schema.get("type")
    for t in (tipi if isinstance(tipi, list) else [tipi] if tipi is not None else []):
        if t not in TIPI:
            out.append(f"{percorso}: tipo «{t}» sconosciuto")
    if "format" in schema and schema["format"] != "email":
        out.append(f"{percorso}: formato «{schema['format']}» non gestito (solo email)")
    for nome, sotto in (schema.get("properties") or {}).items() if isinstance(schema.get("properties"), dict) else []:
        out += schema_non_gestito(sotto, f"{percorso}.{nome}")
    if isinstance(schema.get("items"), dict):
        out += schema_non_gestito(schema["items"], f"{percorso}[]")
    if isinstance(schema.get("additionalProperties"), dict):
        out += schema_non_gestito(schema["additionalProperties"], f"{percorso}.*")
    return out


def valida(schema: dict, dato, percorso: str = "$") -> list[str]:
    """Errori di validazione di `dato` rispetto a `schema` (lista vuota = valido)."""
    errori: list[str] = []
    tipi = schema.get("type")
    if tipi is not None:
        elenco = tipi if isinstance(tipi, list) else [tipi]
        if not any(TIPI.get(t, lambda v: False)(dato) for t in elenco):
            return [f"{percorso}: tipo atteso {'/'.join(map(str, elenco))}"]
    if "enum" in schema and dato not in (schema["enum"] or []):
        errori.append(f"{percorso}: valore {dato!r} non fra {schema['enum']}")
    if isinstance(dato, str):
        if isinstance(schema.get("minLength"), int) and len(dato) < schema["minLength"]:
            errori.append(f"{percorso}: piu' corto di {schema['minLength']} caratteri")
        if isinstance(schema.get("maxLength"), int) and len(dato) > schema["maxLength"]:
            errori.append(f"{percorso}: piu' lungo di {schema['maxLength']} caratteri")
        if schema.get("format") == "email" and not FORMATO_EMAIL.match(dato):
            errori.append(f"{percorso}: non e' un'email")
    if isinstance(dato, (int, float)) and not isinstance(dato, bool):
        if isinstance(schema.get("minimum"), (int, float)) and dato < schema["minimum"]:
            errori.append(f"{percorso}: minore di {schema['minimum']}")
        if isinstance(schema.get("maximum"), (int, float)) and dato > schema["maximum"]:
            errori.append(f"{percorso}: maggiore di {schema['maximum']}")
    if isinstance(dato, dict):
        proprieta = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
        for campo in schema.get("required") or []:
            if campo not in dato:
                errori.append(f"{percorso}.{campo}: campo obbligatorio mancante")
        for campo, valore in dato.items():
            if campo in proprieta:
                errori += valida(proprieta[campo], valore, f"{percorso}.{campo}")
            elif schema.get("additionalProperties") is False:
                errori.append(f"{percorso}.{campo}: campo non previsto")
            elif isinstance(schema.get("additionalProperties"), dict):
                errori += valida(schema["additionalProperties"], valore, f"{percorso}.{campo}")
    if isinstance(dato, list) and isinstance(schema.get("items"), dict):
        for i, v in enumerate(dato):
            errori += valida(schema["items"], v, f"{percorso}[{i}]")
    return errori
