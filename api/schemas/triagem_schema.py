"""Schemas Pydantic da triagem, com validação de faixas fisiológicas."""
from pydantic import BaseModel, Field, field_validator, model_validator

from model.preditor import ResultadoPredicao
from model.preprocessador import PreProcessador
from model.triagem import Triagem

PADRAO_IDENTIFICADOR = r"^[A-Za-z0-9_-]+$"


class TriagemSchema(BaseModel):
    """Dados de entrada de uma triagem (unidades brasileiras: °C e mg/dL)."""

    identificador: str = Field(
        ...,
        min_length=2,
        max_length=50,
        pattern=PADRAO_IDENTIFICADOR,
        description="Código pseudonimizado (letras, números, '-' e '_'). Nunca use nome ou CPF.",
        examples=["GEST-001"],
    )
    idade: int = Field(..., ge=10, le=70, description="Idade em anos", examples=[25])
    pressao_sistolica: int = Field(..., ge=60, le=220, description="mmHg", examples=[130])
    pressao_diastolica: int = Field(..., ge=40, le=140, description="mmHg", examples=[80])
    glicemia_mgdl: float = Field(..., ge=50.0, le=500.0, description="mg/dL", examples=[270.0])
    temperatura_c: float = Field(..., ge=34.0, le=42.0, description="°C", examples=[36.7])
    freq_cardiaca: int = Field(..., ge=40, le=200, description="bpm", examples=[86])

    @field_validator("identificador", mode="before")
    @classmethod
    def remover_espacos(cls, valor: object) -> object:
        """Remove espaços nas extremidades antes das demais validações."""
        return valor.strip() if isinstance(valor, str) else valor

    @model_validator(mode="after")
    def validar_pressoes(self) -> "TriagemSchema":
        """A pressão diastólica deve ser menor que a sistólica."""
        if self.pressao_diastolica >= self.pressao_sistolica:
            raise ValueError("pressao_diastolica deve ser menor que pressao_sistolica")
        return self


class TriagemBuscaSchema(BaseModel):
    """Parâmetro de busca/remoção por identificador."""

    identificador: str = Field(
        ..., min_length=2, max_length=50, description="Identificador pseudonimizado (ex.: GEST-001)"
    )


class TriagemViewSchema(BaseModel):
    """Representação de uma triagem com o resultado do modelo."""

    id: int
    identificador: str
    idade: int
    pressao_sistolica: int
    pressao_diastolica: int
    glicemia_mgdl: float
    temperatura_c: float
    freq_cardiaca: int
    glicemia_mmol: float = Field(..., description="Valor convertido enviado ao modelo")
    temperatura_f: float = Field(..., description="Valor convertido enviado ao modelo")
    risco_codigo: int = Field(..., description="0 = Baixo, 1 = Médio, 2 = Alto")
    risco_label: str
    confianca: float | None = Field(
        None,
        description="Proporção de casos de treino semelhantes com o mesmo resultado "
        "(max de predict_proba). Não é probabilidade clínica calibrada.",
    )
    incerto: bool = Field(False, description="True quando a confiança está abaixo do limiar")
    alertas: list[str] = Field(
        default_factory=list,
        description="Avisos de baixa confiança, empate ou valores fora da faixa de treinamento",
    )
    data_insercao: str


class ListagemTriagensSchema(BaseModel):
    """Lista de triagens registradas."""

    triagens: list[TriagemViewSchema]


class TriagemDelSchema(BaseModel):
    """Confirmação de remoção."""

    mensagem: str
    identificador: str


def apresentar_triagem(triagem: Triagem, resultado: ResultadoPredicao | None = None) -> dict:
    """Converte a entidade em dicionário compatível com `TriagemViewSchema`.

    `resultado` só existe logo após a predição; no histórico, confiança e
    alertas não são armazenados.
    """
    return {
        "id": triagem.id,
        "identificador": triagem.identificador,
        "idade": triagem.idade,
        "pressao_sistolica": triagem.pressao_sistolica,
        "pressao_diastolica": triagem.pressao_diastolica,
        "glicemia_mgdl": triagem.glicemia_mgdl,
        "temperatura_c": triagem.temperatura_c,
        "freq_cardiaca": triagem.freq_cardiaca,
        "glicemia_mmol": PreProcessador.mgdl_para_mmol(triagem.glicemia_mgdl),
        "temperatura_f": PreProcessador.celsius_para_fahrenheit(triagem.temperatura_c),
        "risco_codigo": triagem.risco_codigo,
        "risco_label": triagem.risco_label,
        "confianca": resultado.confianca if resultado else None,
        "incerto": resultado.incerto if resultado else False,
        "alertas": resultado.alertas if resultado else [],
        "data_insercao": triagem.data_insercao.isoformat(),
    }


def apresentar_triagens(triagens: list[Triagem]) -> dict:
    """Monta a resposta de listagem."""
    return {"triagens": [apresentar_triagem(triagem) for triagem in triagens]}
