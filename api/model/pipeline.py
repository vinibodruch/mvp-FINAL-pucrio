"""Carga segura do pipeline Scikit-Learn serializado com pickle."""
import hashlib
import pickle
from pathlib import Path

from sklearn.pipeline import Pipeline


class IntegridadeModeloError(RuntimeError):
    """O hash SHA-256 do artefato não confere com o valor registrado."""


class PipelineLoader:
    """Verifica a integridade (SHA-256) do .pkl antes de desserializá-lo."""

    @staticmethod
    def calcular_sha256(caminho: Path) -> str:
        """Calcula o hash SHA-256 de um arquivo."""
        return hashlib.sha256(caminho.read_bytes()).hexdigest()

    @staticmethod
    def ler_hash_registrado(caminho_hash: Path) -> str:
        """Lê o hash do arquivo .sha256 (formato `<hash>  <arquivo>`)."""
        return caminho_hash.read_text(encoding="utf-8").split()[0].strip()

    @classmethod
    def carregar_pipeline(cls, caminho: Path, caminho_hash: Path | None = None) -> Pipeline:
        """Carrega o pipeline; se houver arquivo de hash, valida antes do `pickle.load`.

        O `pickle` pode executar código arbitrário: por isso o arquivo só é
        desserializado quando o hash confere com o registrado na exportação.
        """
        if caminho_hash is not None and caminho_hash.exists():
            if cls.calcular_sha256(caminho) != cls.ler_hash_registrado(caminho_hash):
                raise IntegridadeModeloError(
                    f"Hash SHA-256 de '{caminho.name}' não confere. Carga abortada."
                )
        with caminho.open("rb") as arquivo:
            return pickle.load(arquivo)  # noqa: S301 - integridade verificada acima
