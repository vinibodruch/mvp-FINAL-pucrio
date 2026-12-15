"""Entidade Triagem: registro pseudonimizado de uma triagem de risco materno."""
from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from model.base import Base

ROTULOS_RISCO: dict[int, str] = {0: "Baixo Risco", 1: "Médio Risco", 2: "Alto Risco"}


class Triagem(Base):
    """Triagem identificada apenas por código pseudonimizado (sem nome ou CPF)."""

    __tablename__ = "triagem"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    identificador: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    idade: Mapped[int] = mapped_column(Integer, nullable=False)
    pressao_sistolica: Mapped[int] = mapped_column(Integer, nullable=False)
    pressao_diastolica: Mapped[int] = mapped_column(Integer, nullable=False)
    glicemia_mgdl: Mapped[float] = mapped_column(Float, nullable=False)
    temperatura_c: Mapped[float] = mapped_column(Float, nullable=False)
    freq_cardiaca: Mapped[int] = mapped_column(Integer, nullable=False)
    risco_codigo: Mapped[int] = mapped_column(Integer, nullable=False)
    risco_label: Mapped[str] = mapped_column(String(20), nullable=False)
    data_insercao: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: datetime.now(timezone.utc), nullable=False
    )

    def __init__(
        self,
        identificador: str,
        idade: int,
        pressao_sistolica: int,
        pressao_diastolica: int,
        glicemia_mgdl: float,
        temperatura_c: float,
        freq_cardiaca: int,
        risco_codigo: int,
    ) -> None:
        self.identificador = identificador
        self.idade = idade
        self.pressao_sistolica = pressao_sistolica
        self.pressao_diastolica = pressao_diastolica
        self.glicemia_mgdl = glicemia_mgdl
        self.temperatura_c = temperatura_c
        self.freq_cardiaca = freq_cardiaca
        self.risco_codigo = risco_codigo
        self.risco_label = ROTULOS_RISCO[risco_codigo]
