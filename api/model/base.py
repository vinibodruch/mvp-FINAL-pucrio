"""Base declarativa do SQLAlchemy compartilhada pelas entidades."""
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Classe base de todas as entidades persistidas."""
