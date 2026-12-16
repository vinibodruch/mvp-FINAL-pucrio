"""Testes da API: conversão de unidades, rotas CRUD + predição e validação defensiva.

Usa um banco SQLite temporário (variável `TRIAGEM_DB_URL`), sem tocar no banco
real da aplicação.
"""
import os
import re
import tempfile
from collections.abc import Iterator
from pathlib import Path

import pytest

_PASTA_TEMP = tempfile.mkdtemp(prefix="triagem_test_")
os.environ["TRIAGEM_DB_URL"] = f"sqlite:///{Path(_PASTA_TEMP) / 'test.sqlite3'}"

from flask.testing import FlaskClient  # noqa: E402

from app import app  # noqa: E402
from model import PreProcessador, Session, Triagem  # noqa: E402

PAYLOAD_VALIDO = {
    "identificador": "TEST-ALTO-01",
    "idade": 25,
    "pressao_sistolica": 130,
    "pressao_diastolica": 80,
    "glicemia_mgdl": 270.0,
    "temperatura_c": 36.7,
    "freq_cardiaca": 86,
}


@pytest.fixture
def cliente() -> Iterator[FlaskClient]:
    """Cliente de teste do Flask; remove os registros `TEST-` ao final."""
    app.config.update(TESTING=True)
    with app.test_client() as cliente_teste:
        yield cliente_teste
    with Session() as session:
        session.query(Triagem).filter(Triagem.identificador.like("TEST-%")).delete(
            synchronize_session=False
        )
        session.commit()


def payload(**alteracoes: object) -> dict:
    """Payload válido com campos sobrescritos."""
    return {**PAYLOAD_VALIDO, **alteracoes}


# --- Conversão de unidades -------------------------------------------------


def test_conversao_celsius_para_fahrenheit() -> None:
    assert PreProcessador.celsius_para_fahrenheit(36.7) == pytest.approx(98.06)
    assert PreProcessador.celsius_para_fahrenheit(37.0) == 98.6


def test_conversao_mgdl_para_mmol() -> None:
    assert PreProcessador.mgdl_para_mmol(126) == pytest.approx(6.99)
    assert PreProcessador.mgdl_para_mmol(270) == pytest.approx(14.98)


def test_preparar_entrada_ordem_das_features() -> None:
    entrada = PreProcessador.preparar_entrada(25, 130, 80, 270.0, 36.7, 86)
    assert list(entrada.columns) == [
        "Age", "SystolicBP", "DiastolicBP", "BS", "BodyTemp", "HeartRate",
    ]
    assert entrada.iloc[0].tolist() == [25, 130, 80, 14.98, 98.06, 86]


# --- Navegação e documentação -----------------------------------------------


def test_home_redirect(cliente: FlaskClient) -> None:
    resposta = cliente.get("/")
    assert resposta.status_code == 302
    assert resposta.location.endswith("/front/index.html")


def test_front_end_servido(cliente: FlaskClient) -> None:
    resposta = cliente.get("/front/index.html")
    assert resposta.status_code == 200
    assert "Triagem de Risco na Saúde Materna" in resposta.get_data(as_text=True)


def test_assets_do_react_servidos(cliente: FlaskClient) -> None:
    """O HTML publicado referencia o build, não código-fonte JSX."""
    html = cliente.get("/front/index.html").get_data(as_text=True)
    assets = re.findall(r'(?:src|href)="(/front/assets/[^\"]+)"', html)
    assert assets, "Execute npm run build na pasta front antes dos testes."
    assert "/src/main.jsx" not in html
    for asset in assets:
        assert cliente.get(asset).status_code == 200
    assert cliente.get("/front/favicon.svg").status_code == 200


def test_codigo_fonte_front_end_nao_exposto(cliente: FlaskClient) -> None:
    """Somente os arquivos compilados são publicados pelo Flask."""
    assert cliente.get("/front/src/App.jsx").status_code == 404
    assert cliente.get("/front/package.json").status_code == 404


def test_docs_redirect(cliente: FlaskClient) -> None:
    resposta = cliente.get("/docs")
    assert resposta.status_code == 302
    assert resposta.location.startswith("/openapi")
    assert cliente.get(resposta.location).status_code == 200


# --- Fluxo completo (CRUD + predição) ---------------------------------------


def test_criar_triagem_com_predicao(cliente: FlaskClient) -> None:
    resposta = cliente.post("/triagem", json=PAYLOAD_VALIDO)
    assert resposta.status_code == 200
    corpo = resposta.get_json()
    assert corpo["risco_codigo"] == 2
    assert corpo["risco_label"] == "Alto Risco"
    assert corpo["glicemia_mmol"] == pytest.approx(14.98)
    assert corpo["temperatura_f"] == pytest.approx(98.06)
    assert 0.0 <= corpo["confianca"] <= 1.0
    assert corpo["incerto"] is False
    assert corpo["alertas"] == []


def test_triagem_incerta_retorna_alertas(cliente: FlaskClient) -> None:
    """Empate 50/50 com valores fora da faixa: Alto Risco por precaução + alertas."""
    dados = payload(
        identificador="TEST-INCERTO-01", idade=50, pressao_sistolica=120,
        pressao_diastolica=90, glicemia_mgdl=88, temperatura_c=36.0, freq_cardiaca=88,
    )
    corpo = cliente.post("/triagem", json=dados).get_json()
    assert corpo["risco_label"] == "Alto Risco"
    assert corpo["confianca"] == pytest.approx(0.5)
    assert corpo["incerto"] is True
    assert len(corpo["alertas"]) == 4


@pytest.mark.parametrize(
    ("dados", "rotulo_esperado"),
    [
        (
            payload(
                identificador="TEST-BAIXO-01", idade=23, pressao_sistolica=100,
                pressao_diastolica=65, glicemia_mgdl=117, freq_cardiaca=76,
            ),
            "Baixo Risco",
        ),
        (
            payload(
                identificador="TEST-MEDIO-01", idade=32, pressao_sistolica=120,
                pressao_diastolica=90, glicemia_mgdl=124, freq_cardiaca=70,
            ),
            "Médio Risco",
        ),
        (PAYLOAD_VALIDO, "Alto Risco"),
    ],
    ids=["baixo", "medio", "alto"],
)
def test_exemplos_do_front_end(cliente: FlaskClient, dados: dict, rotulo_esperado: str) -> None:
    """Os 3 botões de exemplo da interface produzem o risco anunciado."""
    resposta = cliente.post("/triagem", json=dados)
    assert resposta.status_code == 200
    assert resposta.get_json()["risco_label"] == rotulo_esperado


def test_listar_triagens(cliente: FlaskClient) -> None:
    cliente.post("/triagem", json=PAYLOAD_VALIDO)
    resposta = cliente.get("/triagens")
    assert resposta.status_code == 200
    identificadores = [t["identificador"] for t in resposta.get_json()["triagens"]]
    assert PAYLOAD_VALIDO["identificador"] in identificadores


def test_buscar_triagem_por_identificador(cliente: FlaskClient) -> None:
    cliente.post("/triagem", json=PAYLOAD_VALIDO)
    identificador = PAYLOAD_VALIDO["identificador"]
    resposta = cliente.get("/triagem", query_string={"identificador": identificador})
    assert resposta.status_code == 200
    assert resposta.get_json()["identificador"] == identificador
    inexistente = cliente.get("/triagem", query_string={"identificador": "TEST-INEXISTENTE"})
    assert inexistente.status_code == 404


def test_triagem_duplicada_retorna_409(cliente: FlaskClient) -> None:
    assert cliente.post("/triagem", json=PAYLOAD_VALIDO).status_code == 200
    resposta = cliente.post("/triagem", json=PAYLOAD_VALIDO)
    assert resposta.status_code == 409
    assert "mensagem" in resposta.get_json()


def test_remover_triagem(cliente: FlaskClient) -> None:
    cliente.post("/triagem", json=PAYLOAD_VALIDO)
    parametros = {"identificador": PAYLOAD_VALIDO["identificador"]}
    assert cliente.delete("/triagem", query_string=parametros).status_code == 200
    assert cliente.delete("/triagem", query_string=parametros).status_code == 404


# --- Validação defensiva -----------------------------------------------------


@pytest.mark.parametrize(
    "dados",
    [
        payload(freq_cardiaca=7),
        payload(temperatura_c=55.0),
        payload(pressao_sistolica=90, pressao_diastolica=120),
        payload(idade=5),
        payload(glicemia_mgdl=1000),
        payload(identificador="<script>alert(1)</script>"),
        payload(identificador="X"),
        payload(idade="vinte"),
    ],
    ids=[
        "frequencia_cardiaca_impossivel",
        "temperatura_fora_da_faixa",
        "diastolica_maior_que_sistolica",
        "idade_fora_da_faixa",
        "glicemia_fora_da_faixa",
        "identificador_com_html",
        "identificador_curto",
        "tipo_invalido",
    ],
)
def test_rejeita_payload_invalido(cliente: FlaskClient, dados: dict) -> None:
    resposta = cliente.post("/triagem", json=dados)
    assert resposta.status_code == 422
    corpo = resposta.get_json()
    assert corpo["mensagem"] == "Dados de entrada inválidos."
    assert corpo["detalhes"]


def test_rejeita_campo_obrigatorio_ausente(cliente: FlaskClient) -> None:
    dados = {campo: valor for campo, valor in PAYLOAD_VALIDO.items() if campo != "freq_cardiaca"}
    assert cliente.post("/triagem", json=dados).status_code == 422
