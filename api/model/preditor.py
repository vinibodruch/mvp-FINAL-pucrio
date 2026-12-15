"""Predição de risco com regras de segurança clínica sobre o pipeline.

Regras aplicadas sobre a saída do Scikit-Learn:
1. Desempate conservador: se duas ou mais classes empatam na maior
   probabilidade, vale a de maior risco (o Scikit-Learn escolheria a menor).
2. Baixa confiança: abaixo de `LIMIAR_CONFIANCA`, o resultado é marcado como incerto.
3. Fora da faixa de treinamento: valores fora do intervalo visto no dataset
   geram alerta, pois o modelo estaria extrapolando.
"""
from dataclasses import dataclass, field

import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline

LIMIAR_CONFIANCA: float = 0.70


@dataclass(frozen=True)
class FaixaTreino:
    """Intervalo de um atributo observado no dataset UCI #863 (sem o outlier de FC)."""

    rotulo: str
    minimo: float
    maximo: float
    unidade: str


FAIXAS_TREINO: dict[str, FaixaTreino] = {
    "Age": FaixaTreino("Idade", 10, 70, "anos"),
    "SystolicBP": FaixaTreino("Pressão sistólica", 70, 160, "mmHg"),
    "DiastolicBP": FaixaTreino("Pressão diastólica", 49, 100, "mmHg"),
    "BS": FaixaTreino("Glicemia", 6.0, 19.0, "mmol/L"),
    "BodyTemp": FaixaTreino("Temperatura", 98.0, 103.0, "°F"),
    "HeartRate": FaixaTreino("Frequência cardíaca", 60, 90, "bpm"),
}


@dataclass
class ResultadoPredicao:
    """Classe prevista, confiança e alertas de segurança da predição."""

    risco_codigo: int
    confianca: float
    incerto: bool
    alertas: list[str] = field(default_factory=list)


def _formatar(valor: float) -> str:
    """Formata número no padrão brasileiro, sem casas decimais desnecessárias."""
    return f"{valor:g}".replace(".", ",")


class Preditor:
    """Aplica as regras de segurança clínica sobre um pipeline com `predict_proba`."""

    def __init__(self, pipeline: Pipeline) -> None:
        self.pipeline = pipeline

    def predizer(self, entrada: pd.DataFrame) -> ResultadoPredicao:
        """Prediz o risco de uma única entrada (DataFrame de 1 linha)."""
        probabilidades = self.pipeline.predict_proba(entrada)[0]
        maior = probabilidades.max()
        empatadas = self.pipeline.classes_[np.isclose(probabilidades, maior)]
        risco_codigo = int(empatadas.max())
        confianca = round(float(maior), 4)
        incerto = confianca < LIMIAR_CONFIANCA

        alertas: list[str] = []
        if incerto:
            alertas.append(
                f"Resultado incerto: confiança de {_formatar(round(confianca * 100, 1))}% "
                f"(abaixo de {_formatar(LIMIAR_CONFIANCA * 100)}%). "
                "Avaliação profissional recomendada."
            )
        if len(empatadas) > 1:
            alertas.append(
                "Empate entre classes de risco: por precaução, foi considerada a mais grave."
            )
        alertas.extend(self.verificar_faixas(entrada))
        return ResultadoPredicao(risco_codigo, confianca, incerto, alertas)

    @staticmethod
    def verificar_faixas(entrada: pd.DataFrame) -> list[str]:
        """Lista alertas para atributos fora da faixa vista no treinamento."""
        alertas = []
        for coluna, faixa in FAIXAS_TREINO.items():
            valor = float(entrada.iloc[0][coluna])
            if not faixa.minimo <= valor <= faixa.maximo:
                alertas.append(
                    f"{faixa.rotulo} ({_formatar(valor)} {faixa.unidade}) fora da faixa dos "
                    f"dados de treinamento ({_formatar(faixa.minimo)} a "
                    f"{_formatar(faixa.maximo)} {faixa.unidade}): o modelo está extrapolando."
                )
        return alertas
