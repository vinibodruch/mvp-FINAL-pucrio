"""Camada de modelo: banco SQLite (SQLAlchemy) e componentes de Machine Learning.

A URL do banco pode ser sobrescrita pela variável de ambiente `TRIAGEM_DB_URL`
(usada pelos testes para isolar um banco temporário).
"""
import os
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from model.avaliador import Avaliador
from model.base import Base
from model.carregador import FEATURES, TARGET, Carregador
from model.pipeline import IntegridadeModeloError, PipelineLoader
from model.preditor import FAIXAS_TREINO, LIMIAR_CONFIANCA, Preditor, ResultadoPredicao
from model.preprocessador import PreProcessador
from model.triagem import ROTULOS_RISCO, Triagem

PASTA_DB = Path(__file__).resolve().parent.parent / "database"
DB_URL = os.getenv("TRIAGEM_DB_URL", f"sqlite:///{PASTA_DB / 'db.sqlite3'}")

if DB_URL.startswith("sqlite:///") and "TRIAGEM_DB_URL" not in os.environ:
    PASTA_DB.mkdir(exist_ok=True)

engine = create_engine(DB_URL, echo=False)
Session = sessionmaker(bind=engine, expire_on_commit=False)
Base.metadata.create_all(engine)

__all__ = [
    "FAIXAS_TREINO",
    "FEATURES",
    "LIMIAR_CONFIANCA",
    "ROTULOS_RISCO",
    "TARGET",
    "Avaliador",
    "Carregador",
    "IntegridadeModeloError",
    "PipelineLoader",
    "PreProcessador",
    "Preditor",
    "ResultadoPredicao",
    "Session",
    "Triagem",
]
