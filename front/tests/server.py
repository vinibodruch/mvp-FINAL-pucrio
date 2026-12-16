"""Servidor de teste E2E com banco isolado; não usa o histórico da aplicação."""
import os
import sys
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory(prefix="materna_e2e_") as pasta:
    os.environ["TRIAGEM_DB_URL"] = f"sqlite:///{Path(pasta) / 'test.sqlite3'}"
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "api"))
    from app import app

    app.run(host="127.0.0.1", port=8765, debug=False)
