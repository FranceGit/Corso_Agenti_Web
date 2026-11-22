"""Validatore MINIMO di JSON Schema, solo libreria standard (jsonschema non e' fra le dipendenze, per scelta).

Copre il sottoinsieme che serve all'Officina (uscite strutturate dell'assistente, PO5.3, e schemi degli strumenti MCP,
PO4.3): type (anche elenco di tipi), properties, required, additionalProperties (false, true o schema), enum, const,
minimum, maximum, minLength, maxLength, items, minItems, maxItems. Tutto il resto viene DICHIARATO non supportato
(`parole_non_supportate`): mai ignorato in silenzio.

Funzioni pure, deterministiche, che non sollevano su dati storti: restituiscono l'elenco degli errori, ognuno con
il percorso del campo («punteggio», «contatto.email», «[2]»), cosi' l'errore nomina il campo.
"""
from __future__ import annotations

TIPI = {"string", "integer", "number", "boolean", "object", "array", "null"}
SUPPORTATE = {"$schema", "$id", "title", "description", "type", "properties", "required", "additionalProperties",
              "enum", "const", "minimum", "maximum", "minLength", "maxLength", "items", "minItems", "maxItems",
              "format", "default", "examples"}
# «format» e' solo un'annotazione (come nella specifica, salvo opt-in): non si valida e lo si dichiara qui.


def _tipo_di(valore) -> str:
    if valore is None:
        return "null"
    if isinstance(valore, bool):
        return "boolean"
    if isinstance(valore, int):
        return "integer"
    if isinstance(valore, float):
        return "integer" if valore.is_integer() else "number"
    if isinstance(valore, str):
        return "string"
    if isinstance(valore, list):
        return "array"
    if isinstance(valore, dict):
        return "object"
    return type(valore).__name__


def _tipo_ok(valore, atteso) -> bool:
    attesi = atteso if isinstance(atteso, list) else [atteso]
    t = _tipo_di(valore)
    return t in attesi or (t == "integer" and "number" in attesi)


def _dove(percorso: str) -> str:
    return percorso or "(radice)"


def parole_non_supportate(schema, percorso: str = "") -> list[str]:
    """Parole chiave che questo validatore non sa controllare (dichiarate, mai ignorate in silenzio)."""
    if not isinstance(schema, dict):
        return []
    out = [f"{_dove(percorso)}: {k}" for k in schema if k not in SUPPORTATE]
    for nome, sotto in (schema.get("properties") or {}).items() if isinstance(schema.get("properties"), dict) else []:
        out += parole_non_supportate(sotto, f"{percorso}.{nome}" if percorso else nome)
    if isinstance(schema.get("items"), dict):
        out += parole_non_supportate(schema["items"], f"{percorso}[]")
    if isinstance(schema.get("additionalProperties"), dict):
        out += parole_non_supportate(schema["additionalProperties"], f"{percorso}.*")
    return out


def errori_schema(schema, percorso: str = "") -> list[str]:
    """Lo schema stesso e' scritto bene (per quanto serve qui)? Elenco dei problemi."""
    if not isinstance(schema, dict):
        return [f"{_dove(percorso)}: lo schema deve essere un oggetto JSON"]
    out = []
    t = schema.get("type")
    if t is not None:
        tipi = t if isinstance(t, list) else [t]
        if not tipi or any(x not in TIPI for x in tipi):
            out.append(f"{_dove(percorso)}: type {t!r} non valido (ammessi {sorted(TIPI)})")
    req = schema.get("required")
    if req is not None and not (isinstance(req, list) and all(isinstance(x, str) for x in req)):
        out.append(f"{_dove(percorso)}: required deve essere un elenco di nomi")
    props = schema.get("properties")
    if props is not None and not isinstance(props, dict):
        out.append(f"{_dove(percorso)}: properties deve essere un oggetto")
    for chiave in ("minimum", "maximum"):
        if chiave in schema and _tipo_di(schema[chiave]) not in ("integer", "number"):
            out.append(f"{_dove(percorso)}: {chiave} deve essere un numero")
    for chiave in ("minLength", "maxLength", "minItems", "maxItems"):
        if chiave in schema and not (_tipo_di(schema[chiave]) == "integer" and schema[chiave] >= 0):
            out.append(f"{_dove(percorso)}: {chiave} deve essere un intero >= 0")
    if "enum" in schema and not (isinstance(schema["enum"], list) and schema["enum"]):
        out.append(f"{_dove(percorso)}: enum deve essere un elenco non vuoto")
    ap = schema.get("additionalProperties")
    if ap is not None and not isinstance(ap, (bool, dict)):
        out.append(f"{_dove(percorso)}: additionalProperties deve essere true, false o uno schema")
    for nome, sotto in (props or {}).items() if isinstance(props, dict) else []:
        out += errori_schema(sotto, f"{percorso}.{nome}" if percorso else nome)
    if "items" in schema:
        out += errori_schema(schema["items"], f"{percorso}[]")
    if isinstance(ap, dict):
        out += errori_schema(ap, f"{percorso}.*")
    return out


def valida_valore(valore, schema, percorso: str = "") -> list[str]:
    """Errori del valore rispetto allo schema (vuoto = valido). Ogni errore comincia con il campo."""
    if not isinstance(schema, dict):
        return [f"{_dove(percorso)}: schema non valido"]
    dove = _dove(percorso)
    if "type" in schema and not _tipo_ok(valore, schema["type"]):
        return [f"{dove}: atteso {schema['type']}, trovato {_tipo_di(valore)} {valore!r}"]
    out = []
    if "const" in schema and valore != schema["const"]:
        out.append(f"{dove}: deve valere {schema['const']!r}")
    if isinstance(schema.get("enum"), list) and valore not in schema["enum"]:
        out.append(f"{dove}: {valore!r} non e' fra {schema['enum']}")
    if _tipo_di(valore) in ("integer", "number"):
        if _tipo_di(schema.get("minimum")) in ("integer", "number") and valore < schema["minimum"]:
            out.append(f"{dove}: {valore} sotto il minimo {schema['minimum']}")
        if _tipo_di(schema.get("maximum")) in ("integer", "number") and valore > schema["maximum"]:
            out.append(f"{dove}: {valore} sopra il massimo {schema['maximum']}")
    if isinstance(valore, str):
        if isinstance(schema.get("minLength"), int) and len(valore) < schema["minLength"]:
            out.append(f"{dove}: piu' corto di {schema['minLength']} caratteri")
        if isinstance(schema.get("maxLength"), int) and len(valore) > schema["maxLength"]:
            out.append(f"{dove}: piu' lungo di {schema['maxLength']} caratteri")
    if isinstance(valore, list):
        if isinstance(schema.get("minItems"), int) and len(valore) < schema["minItems"]:
            out.append(f"{dove}: meno di {schema['minItems']} elementi")
        if isinstance(schema.get("maxItems"), int) and len(valore) > schema["maxItems"]:
            out.append(f"{dove}: piu' di {schema['maxItems']} elementi")
        if isinstance(schema.get("items"), dict):
            for i, v in enumerate(valore):
                out += valida_valore(v, schema["items"], f"{percorso}[{i}]")
    if isinstance(valore, dict):
        props = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
        for nome in schema.get("required") or []:
            if nome not in valore:
                out.append(f"{percorso + '.' if percorso else ''}{nome}: campo obbligatorio mancante")
        ap = schema.get("additionalProperties", True)
        for nome, v in valore.items():
            figlio = f"{percorso}.{nome}" if percorso else nome
            if nome in props:
                out += valida_valore(v, props[nome], figlio)
            elif ap is False:
                out.append(f"{figlio}: campo non ammesso (additionalProperties false)")
            elif isinstance(ap, dict):
                out += valida_valore(v, ap, figlio)
    return out


def problemi_rigoroso(schema, percorso: str = "") -> list[str]:
    """Forma richiesta dalla modalita' rigorosa delle uscite strutturate: ogni oggetto con additionalProperties false
    e TUTTE le proprieta' in required (un campo facoltativo si scrive con il tipo ["...", "null"])."""
    if not isinstance(schema, dict):
        return [f"{_dove(percorso)}: lo schema deve essere un oggetto JSON"]
    out = []
    tipi = schema.get("type") if isinstance(schema.get("type"), list) else [schema.get("type")]
    if "object" in tipi:
        props = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
        if schema.get("additionalProperties") is not False:
            out.append(f"{_dove(percorso)}: manca additionalProperties false")
        req = schema.get("required") if isinstance(schema.get("required"), list) else []
        fuori = [n for n in props if n not in req]
        if fuori:
            out.append(f"{_dove(percorso)}: proprieta' non in required: {', '.join(fuori)}")
        for nome, sotto in props.items():
            out += problemi_rigoroso(sotto, f"{percorso}.{nome}" if percorso else nome)
    if "array" in tipi and isinstance(schema.get("items"), dict):
        out += problemi_rigoroso(schema["items"], f"{percorso}[]")
    return out
