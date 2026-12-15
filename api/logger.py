"""Logging da aplicação (console + arquivo rotativo).

Por privacidade, os logs registram apenas o identificador pseudonimizado e o
resultado da predição — nunca os valores clínicos informados.
"""
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

PASTA_LOG = Path(__file__).resolve().parent / "log"
PASTA_LOG.mkdir(exist_ok=True)

FORMATO = "%(asctime)s | %(levelname)s | %(name)s | %(message)s"

logger = logging.getLogger("triagem_materna")
logger.setLevel(logging.INFO)

if not logger.handlers:
    console = logging.StreamHandler()
    console.setFormatter(logging.Formatter(FORMATO))
    arquivo = RotatingFileHandler(
        PASTA_LOG / "triagem.log", maxBytes=1_000_000, backupCount=3, encoding="utf-8"
    )
    arquivo.setFormatter(logging.Formatter(FORMATO))
    logger.addHandler(console)
    logger.addHandler(arquivo)
