"""Quality Gate do modelo de ML (Item 5).

Garante que o pipeline embarcado na aplicação atende aos requisitos mínimos de
desempenho no conjunto de teste holdout (nunca usado no treinamento). Se um
modelo substituto ficar abaixo de qualquer threshold, o teste falha e bloqueia
a implantação.

Resultados do modelo atual (Árvore de Decisão) no teste: acurácia 0,833,
F1 ponderado 0,831 e recall de Alto Risco 0,964. Os thresholds abaixo têm
margem de segurança de ~5 pontos percentuais.
"""
from pathlib import Path

import pandas as pd
import pytest
from sklearn.pipeline import Pipeline

from model import FEATURES, Avaliador, Carregador, PipelineLoader

PASTA_ML = Path(__file__).resolve().parent / "MachineLearning"
CAMINHO_PIPELINE = PASTA_ML / "pipelines" / "maternal_risk_pipeline.pkl"
CAMINHO_HASH = PASTA_ML / "pipelines" / "maternal_risk_pipeline.sha256"
CAMINHO_TESTE = PASTA_ML / "data" / "test_dataset_maternal.csv"

# Acerto global consistente entre as 3 classes.
THRESHOLD_ACURACIA = 0.78
# Equilíbrio precisão/revocação considerando o leve desbalanceamento das classes.
THRESHOLD_F1_WEIGHTED = 0.78
# Métrica crítica: falso negativo em gestante de alto risco é o erro mais grave.
THRESHOLD_RECALL_ALTO_RISCO = 0.90


@pytest.fixture(scope="module")
def pipeline() -> Pipeline:
    """Pipeline carregado com verificação de integridade SHA-256."""
    return PipelineLoader.carregar_pipeline(CAMINHO_PIPELINE, CAMINHO_HASH)


@pytest.fixture(scope="module")
def dados_teste() -> tuple[pd.DataFrame, pd.Series]:
    """Atributos e alvo do conjunto de teste holdout."""
    return Carregador.separar_x_y(Carregador.carregar_dados(CAMINHO_TESTE))


def test_integridade_artefato_modelo() -> None:
    """O .pkl existe e seu SHA-256 confere com o registrado na exportação."""
    assert CAMINHO_PIPELINE.exists(), "Arquivo do pipeline não encontrado."
    assert CAMINHO_HASH.exists(), "Arquivo de hash SHA-256 não encontrado."
    assert PipelineLoader.calcular_sha256(CAMINHO_PIPELINE) == PipelineLoader.ler_hash_registrado(
        CAMINHO_HASH
    ), "Hash SHA-256 do pipeline divergente: artefato possivelmente adulterado."


def test_artefato_e_pipeline_completo(pipeline: Pipeline) -> None:
    """O artefato é um Pipeline (pré-processamento + estimador), não um modelo solto."""
    assert isinstance(pipeline, Pipeline)
    assert list(pipeline.named_steps) == ["scaler", "modelo"]


def test_desempenho_modelo_classificacao(
    pipeline: Pipeline, dados_teste: tuple[pd.DataFrame, pd.Series]
) -> None:
    """Teste central do Item 5: métricas acima dos requisitos mínimos."""
    X_teste, y_teste = dados_teste
    metricas = Avaliador.avaliar(pipeline, X_teste, y_teste)

    assert metricas["acuracia"] >= THRESHOLD_ACURACIA, (
        f"Acurácia abaixo do mínimo: {metricas['acuracia']:.3f} < {THRESHOLD_ACURACIA}"
    )
    assert metricas["f1_weighted"] >= THRESHOLD_F1_WEIGHTED, (
        f"F1 ponderado abaixo do mínimo: {metricas['f1_weighted']:.3f} < {THRESHOLD_F1_WEIGHTED}"
    )
    assert metricas["recall_alto_risco"] >= THRESHOLD_RECALL_ALTO_RISCO, (
        f"Recall de Alto Risco abaixo do mínimo: "
        f"{metricas['recall_alto_risco']:.3f} < {THRESHOLD_RECALL_ALTO_RISCO}"
    )


def test_sanidade_predicoes(
    pipeline: Pipeline, dados_teste: tuple[pd.DataFrame, pd.Series]
) -> None:
    """Predições pertencem a {0, 1, 2} e cobrem todo o conjunto de teste."""
    X_teste, y_teste = dados_teste
    predicoes = pipeline.predict(X_teste)
    assert len(predicoes) == len(y_teste)
    assert set(predicoes) <= {0, 1, 2}


@pytest.mark.parametrize(
    ("perfil", "classe_esperada"),
    [
        # PA 140/90, glicemia 15 mmol/L, FC 86: perfil claramente de alto risco.
        ([30, 140, 90, 15.0, 98.0, 86], 2),
        # Jovem, PA normal, glicemia 6,5 mmol/L, sem febre: perfil saudável típico.
        ([22, 110, 70, 6.5, 98.0, 72], 0),
    ],
    ids=["alto_risco", "baixo_risco"],
)
def test_predicao_casos_clinicos_canonicos(
    pipeline: Pipeline, perfil: list[float], classe_esperada: int
) -> None:
    """Perfis clínicos extremos devem ser classificados corretamente."""
    entrada = pd.DataFrame([perfil], columns=FEATURES)
    assert int(pipeline.predict(entrada)[0]) == classe_esperada
