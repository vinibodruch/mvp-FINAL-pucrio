"""Schema padronizado de erro (sem stack traces ou detalhes internos)."""
from pydantic import BaseModel


class ErrorSchema(BaseModel):
    """Mensagem de erro retornada pela API."""

    mensagem: str


class CampoInvalidoSchema(BaseModel):
    """Descrição de um campo rejeitado pela validação."""

    campo: str
    erro: str


class ValidacaoErrorSchema(BaseModel):
    """Erro de validação com a lista de campos inválidos."""

    mensagem: str
    detalhes: list[CampoInvalidoSchema]
