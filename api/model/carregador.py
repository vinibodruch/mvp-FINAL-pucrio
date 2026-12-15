"""Carga de datasets CSV usados na avaliação do modelo."""
from pathlib import Path

import pandas as pd

FEATURES: list[str] = ["Age", "SystolicBP", "DiastolicBP", "BS", "BodyTemp", "HeartRate"]
TARGET: str = "RiskLevel"


class Carregador:
    """Lê arquivos CSV e separa atributos (X) e alvo (y)."""

    @staticmethod
    def carregar_dados(caminho: Path) -> pd.DataFrame:
        """Carrega um CSV (tolerando BOM UTF-8 no cabeçalho)."""
        return pd.read_csv(caminho, encoding="utf-8-sig")

    @staticmethod
    def separar_x_y(dados: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
        """Retorna os atributos na ordem esperada pelo pipeline e o alvo."""
        return dados[FEATURES], dados[TARGET]
