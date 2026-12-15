"""Cálculo das métricas clínicas usadas no Quality Gate do modelo."""
import pandas as pd
from sklearn.metrics import accuracy_score, f1_score, recall_score
from sklearn.pipeline import Pipeline

CLASSE_ALTO_RISCO: int = 2


class Avaliador:
    """Avalia um pipeline em um conjunto rotulado."""

    @staticmethod
    def avaliar(modelo: Pipeline, X: pd.DataFrame, y: pd.Series) -> dict[str, float]:
        """Retorna acurácia, F1 ponderado e recall da classe Alto Risco."""
        y_pred = modelo.predict(X)
        return {
            "acuracia": accuracy_score(y, y_pred),
            "f1_weighted": f1_score(y, y_pred, average="weighted"),
            "recall_alto_risco": recall_score(
                y, y_pred, labels=[CLASSE_ALTO_RISCO], average=None
            )[0],
        }
