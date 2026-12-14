"""DP-3 — API contract drift guard.

Fingerprints every concrete Pydantic response model defined in ``app/schemas/**``
into a stable, human-diffable JSON structure ({ModelName: {field: rendered-type}})
and compares it against the committed baseline snapshot.

Usage (from anywhere):
    python scripts/check_api_contract.py             # check vs baseline; exit 1 on drift
    python scripts/check_api_contract.py --write     # regenerate baseline after an intentional change

The checker is import-safe for tests too: see backend/tests/test_api_contract.py.
"""

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List

_BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

# Hermetic defaults so Settings() validates without a real .env in CI or fresh clones.
os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("JWT_SECRET_KEY", "contract-check-" + "k9" * 16)

_DEFAULT_SNAPSHOT = _BACKEND_ROOT / "scripts" / "api_snapshot.json"


def _render(node: Any, depth: int = 0) -> str:
    """Render one OpenAPI-ish schema node to a short stable string."""
    if depth > 4:
        return "…"
    if isinstance(node, dict):
        ref = node.get("$ref")
        if isinstance(ref, str):
            return ref.rsplit("/", 1)[-1]
        if "const" in node:
            return repr(node["const"])
        enum = node.get("enum")
        if isinstance(enum, list) and enum:
            return "|".join(sorted(repr(v) for v in enum))
        any_of = node.get("anyOf") or node.get("oneOf") or node.get("allOf")
        if isinstance(any_of, list) and any_of:
            parts = sorted({_render(item, depth + 1) for item in any_of})
            inner = " | ".join(parts)
            nullable = node.get("nullable") or node.get("type") == "null"
            type_ = node.get("type")
            if isinstance(type_, str) and type_:
                inner = f"{inner}|{type_}" if not (node.get("type") in ("array", "object")) else inner
            return f"({inner})" if len(parts) > 1 else inner
        items = node.get("items")
        if node.get("type") == "array" or items is not None:
            prefix = "tuple" if isinstance(node.get("minItems"), int) and node.get("maxItems") == node.get("minItems") else "list"
            child = _render(items, depth + 1) if items is not None else "?"
            return f"{prefix}[{child}]"
        props = node.get("properties")
        if isinstance(props, dict):
            rendered = {k: _render(v, depth + 1) for k, v in props.items()}
            return "{" + ",".join(f"{k}:{v}" for k, v in sorted(rendered.items())) + "}"
        extra = node.get("additionalProperties")
        if isinstance(extra, dict):
            return f"dict[str,{_render(extra, depth + 1)}]"
        type_ = node.get("type")
        if isinstance(type_, str):
            return type_
    return json.dumps(node, sort_keys=True, default=str)


def collect_signature() -> Dict[str, Dict[str, str]]:
    """Build {ModelName: {field: renderedType}} for every concrete schema model."""
    from pydantic import BaseModel

    import app.schemas as schemas_pkg
    import importlib
    import pkgutil

    signature: Dict[str, Dict[str, str]] = {}
    seen_cls: set[type] = set()

    for _finder, mod_name, _ispkg in pkgutil.iter_modules(schemas_pkg.__path__):  # type: ignore[attr-defined]
        importlib.import_module(f"app.schemas.{mod_name}")

    for mod in list(sys.modules.values()):
        name = getattr(mod, "__name__", "") or ""
        if not name.startswith("app.schemas."):
            continue
        for attr_name in dir(mod):
            obj = getattr(mod, attr_name)
            if (
                isinstance(obj, type)
                and issubclass(obj, BaseModel)
                and obj.__module__ == name
                and obj not in seen_cls
                and not getattr(obj, "__parameters__", ())
            ):
                seen_cls.add(obj)
                schema = obj.model_json_schema()
                props = schema.get("properties")
                fields: Dict[str, str] = {}
                if isinstance(props, dict):
                    for field, node in props.items():
                        required = field in (schema.get("required") or [])
                        fields[field] = ("!" if required else "?") + _render(node)
                signature[obj.__name__] = fields
    return {k: v for k, v in sorted(signature.items())}


def format_diff(live: Dict[str, Dict[str, str]], baseline: Dict[str, Dict[str, str]]) -> List[str]:
    lines: List[str] = []
    for model, fields in live.items():
        base_fields = baseline.get(model)
        if base_fields is None:
            lines.append(f"+ model {model} ({len(fields)} fields)")
            continue
        for field, rendered in sorted(fields.items()):
            if field not in base_fields:
                lines.append(f"+ {model}.{field}: {rendered}")
            elif base_fields[field] != rendered:
                lines.append(f"~ {model}.{field}: was {base_fields[field]} now {rendered}")
        for field in sorted(set(base_fields) - set(fields)):
            lines.append(f"- {model}.{field}: removed (was {base_fields[field]})")
    for model in sorted(set(baseline) - set(live)):
        lines.append(f"- model {model}")
    return lines


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path, default=_DEFAULT_SNAPSHOT, help="baseline JSON path")
    parser.add_argument("--write", action="store_true", help="regenerate the baseline and exit 0")
    args = parser.parse_args(argv)

    live = collect_signature()
    if args.write or not args.snapshot.exists():
        args.snapshot.write_text(json.dumps(live, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"wrote {len(live)} models to {args.snapshot}")
        return 0

    try:
        baseline = json.loads(args.snapshot.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        print(f"snapshot file is corrupt: {exc}", file=sys.stderr)
        return 2

    diff = format_diff(live, baseline)
    if diff:
        print("\n".join(diff))
        print(f"\n{len(diff)} contract drift(s). Update intentionally with --write.", file=sys.stderr)
        return 1
    print(f"contract OK — {len(live)} models match baseline {args.snapshot.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())