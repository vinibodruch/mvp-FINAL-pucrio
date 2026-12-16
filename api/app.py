"""API Flask + OpenAPI para triagem de risco na saúde materna.

Serve também o build React (pasta `front/dist/`). Execute com `python app.py` e acesse
http://127.0.0.1:5000 (interface) ou http://127.0.0.1:5000/docs (Swagger).
"""
from pathlib import Path

from flask import Response, jsonify, make_response, redirect
from flask_cors import CORS
from flask_openapi3 import Info, OpenAPI, Tag
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

from logger import logger
from model import PipelineLoader, Preditor, PreProcessador, Session, Triagem
from schemas import (
    ErrorSchema,
    ListagemTriagensSchema,
    TriagemBuscaSchema,
    TriagemDelSchema,
    TriagemSchema,
    TriagemViewSchema,
    ValidacaoErrorSchema,
    apresentar_triagem,
    apresentar_triagens,
)

PASTA_API = Path(__file__).resolve().parent
PASTA_PIPELINES = PASTA_API / "MachineLearning" / "pipelines"
CAMINHO_PIPELINE = PASTA_PIPELINES / "maternal_risk_pipeline.pkl"
CAMINHO_HASH = PASTA_PIPELINES / "maternal_risk_pipeline.sha256"


def responder_erro_validacao(erro: ValidationError) -> Response:
    """Padroniza erros de validação (422) sem expor detalhes internos."""
    detalhes = [
        {
            "campo": ".".join(str(parte) for parte in item["loc"]) or "corpo",
            "erro": item["msg"].removeprefix("Value error, "),
        }
        for item in erro.errors()
    ]
    corpo = {"mensagem": "Dados de entrada inválidos.", "detalhes": detalhes}
    return make_response(jsonify(corpo), 422)


info = Info(
    title="API de Triagem de Risco na Saúde Materna",
    version="1.0.0",
    description="Classificação do risco gestacional (Baixo, Médio, Alto) com Scikit-Learn.",
)
app = OpenAPI(
    __name__,
    info=info,
    static_folder="../front/dist",
    static_url_path="/front",
    validation_error_status=422,
    validation_error_model=ValidacaoErrorSchema,
    validation_error_callback=responder_erro_validacao,
)
CORS(app)

home_tag = Tag(name="Documentação", description="Interface web e documentação Swagger")
triagem_tag = Tag(name="Triagem", description="Predição de risco e histórico de triagens")

preditor = Preditor(PipelineLoader.carregar_pipeline(CAMINHO_PIPELINE, CAMINHO_HASH))
logger.info("Pipeline carregado e integridade SHA-256 verificada: %s", CAMINHO_PIPELINE.name)


@app.get("/", tags=[home_tag])
def home():
    """Redireciona para a interface web de triagem."""
    return redirect("/front/index.html")


@app.get("/docs", tags=[home_tag])
def docs():
    """Redireciona para a documentação Swagger (OpenAPI)."""
    return redirect("/openapi/swagger")


@app.get("/triagens", tags=[triagem_tag], responses={"200": ListagemTriagensSchema})
def listar_triagens():
    """Lista todas as triagens registradas (mais recentes primeiro)."""
    with Session() as session:
        triagens = session.query(Triagem).order_by(Triagem.id.desc()).all()
    return apresentar_triagens(triagens), 200


@app.get(
    "/triagem",
    tags=[triagem_tag],
    responses={"200": TriagemViewSchema, "404": ErrorSchema},
)
def buscar_triagem(query: TriagemBuscaSchema):
    """Consulta uma triagem pelo identificador pseudonimizado."""
    with Session() as session:
        triagem = (
            session.query(Triagem).filter(Triagem.identificador == query.identificador).first()
        )
    if triagem is None:
        return {"mensagem": "Triagem não encontrada."}, 404
    return apresentar_triagem(triagem), 200


@app.post(
    "/triagem",
    tags=[triagem_tag],
    responses={"200": TriagemViewSchema, "400": ErrorSchema, "409": ErrorSchema},
)
def criar_triagem(body: TriagemSchema):
    """Valida os dados, converte °C→°F e mg/dL→mmol/L, prediz o risco e salva a triagem.

    Em empate entre classes, prevalece a de maior risco; a resposta inclui
    alertas de baixa confiança e de valores fora da faixa de treinamento.
    """
    entrada = PreProcessador.preparar_entrada(
        idade=body.idade,
        pressao_sistolica=body.pressao_sistolica,
        pressao_diastolica=body.pressao_diastolica,
        glicemia_mgdl=body.glicemia_mgdl,
        temperatura_c=body.temperatura_c,
        freq_cardiaca=body.freq_cardiaca,
    )
    resultado = preditor.predizer(entrada)

    triagem = Triagem(
        identificador=body.identificador,
        idade=body.idade,
        pressao_sistolica=body.pressao_sistolica,
        pressao_diastolica=body.pressao_diastolica,
        glicemia_mgdl=body.glicemia_mgdl,
        temperatura_c=body.temperatura_c,
        freq_cardiaca=body.freq_cardiaca,
        risco_codigo=resultado.risco_codigo,
    )
    try:
        with Session() as session:
            session.add(triagem)
            session.commit()
    except IntegrityError:
        logger.warning("Identificador duplicado rejeitado: %s", body.identificador)
        return {"mensagem": "Já existe uma triagem com este identificador."}, 409
    except Exception:  # noqa: BLE001 - erro genérico sem expor detalhes ao cliente
        logger.error("Falha ao salvar triagem %s", body.identificador)
        return {"mensagem": "Não foi possível salvar a triagem."}, 400

    logger.info("Triagem %s registrada com risco %s", triagem.identificador, triagem.risco_label)
    return apresentar_triagem(triagem, resultado), 200


@app.delete(
    "/triagem",
    tags=[triagem_tag],
    responses={"200": TriagemDelSchema, "404": ErrorSchema},
)
def remover_triagem(query: TriagemBuscaSchema):
    """Remove uma triagem pelo identificador pseudonimizado."""
    with Session() as session:
        removidos = (
            session.query(Triagem).filter(Triagem.identificador == query.identificador).delete()
        )
        session.commit()
    if not removidos:
        return {"mensagem": "Triagem não encontrada."}, 404
    logger.info("Triagem %s removida", query.identificador)
    return {"mensagem": "Triagem removida.", "identificador": query.identificador}, 200


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
