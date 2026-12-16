"""Versionado compartido con el archivo VERSION de la raíz del repositorio."""

from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[3]
try:
    VERSION = (PROJECT_ROOT / "VERSION").read_text(encoding="utf-8").strip()
except FileNotFoundError:
    # Los wheels no incluyen el archivo raíz; usan la metadata de pyproject.toml.
    try:
        VERSION = version("backend")
    except PackageNotFoundError:
        VERSION = "0.1.3"
