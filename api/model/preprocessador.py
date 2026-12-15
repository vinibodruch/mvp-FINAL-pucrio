"""Conversão de unidades (padrão brasileiro -> dataset UCI) e preparo da entrada."""
import pandas as pd

from model.carregador import FEATURES

FATOR_MGDL_PARA_MMOL: float = 18.0182


class PreProcessador:
    """Converte °C -> °F e mg/dL -> mmol/L e monta a entrada do pipeline."""

    @staticmethod
    def celsius_para_fahrenheit(temp_c: float) -> float:
        """Converte temperatura de graus Celsius para Fahrenheit."""
        return round((temp_c * 9.0 / 5.0) + 32.0, 2)

    @staticmethod
    def mgdl_para_mmol(glicemia_mgdl: float) -> float:
        """Converte glicemia de mg/dL para mmol/L."""
        return round(glicemia_mgdl / FATOR_MGDL_PARA_MMOL, 2)

    @classmethod
    def preparar_entrada(
        cls,
        idade: int,
        pressao_sistolica: int,
        pressao_diastolica: int,
        glicemia_mgdl: float,
        temperatura_c: float,
        freq_cardiaca: int,
    ) -> pd.DataFrame:
        """Gera um DataFrame de 1 linha com as 6 features na ordem do treino."""
        linha = [
            idade,
            pressao_sistolica,
            pressao_diastolica,
            cls.mgdl_para_mmol(glicemia_mgdl),
            cls.celsius_para_fahrenheit(temperatura_c),
            freq_cardiaca,
        ]
        return pd.DataFrame([linha], columns=FEATURES)
