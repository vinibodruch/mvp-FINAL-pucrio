# syntax=docker/dockerfile:1
#
# Imagem da aplicação de Triagem de Risco na Saúde Materna.
# Build multi-stage:
#   1. frontend    -> testa e compila a interface React
#   2. dependencias -> instala as bibliotecas Python em um ambiente virtual isolado
#   3. testes       -> roda o PyTest (modelo + API); se falhar, o build falha
#   4. runtime      -> imagem final enxuta, usuário não-root, servida com Gunicorn
#
# Hardening: pacotes do SO atualizados no build e ferramentas de instalação
# (pip, setuptools, wheel) removidas da imagem final, pois não são usadas em runtime.

ARG PYTHON_VERSION=3.11

# -------------------------------------------------------------------- frontend
FROM node:24-alpine AS frontend
WORKDIR /front
COPY front/package.json front/package-lock.json ./
RUN npm ci
COPY front/ ./
RUN npm test && npm run build

# ---------------------------------------------------------------- dependencias
FROM python:${PYTHON_VERSION}-slim AS dependencias

ENV PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY api/requirements.txt /tmp/requirements.txt
RUN pip install -r /tmp/requirements.txt gunicorn==27.0.1 \
    && python -m pip uninstall -y setuptools wheel

# ---------------------------------------------------------------------- testes
FROM dependencias AS testes

WORKDIR /app
COPY api/ api/
COPY --from=frontend /front/dist/ front/dist/

WORKDIR /app/api
RUN python -m pytest -v -p no:cacheprovider && touch /tmp/testes-aprovados

# --------------------------------------------------------------------- runtime
FROM python:${PYTHON_VERSION}-slim AS runtime

LABEL org.opencontainers.image.title="triagem-saude-materna" \
      org.opencontainers.image.description="MVP PUC-Rio: triagem de risco gestacional com Flask + Scikit-Learn" \
      org.opencontainers.image.source="https://github.com/vinibodruch/mvp-FINAL-pucrio"

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/* \
    && python -m pip uninstall -y pip setuptools wheel \
    && useradd --create-home --uid 1000 triagem

COPY --from=dependencias /opt/venv /opt/venv
RUN /opt/venv/bin/python -m pip uninstall -y pip
# Garante que a imagem final só é gerada se a etapa de testes passou.
COPY --from=testes /tmp/testes-aprovados /tmp/testes-aprovados

WORKDIR /app
COPY --chown=triagem:triagem api/ api/
COPY --from=frontend --chown=triagem:triagem /front/dist/ front/dist/
RUN rm -f api/test_*.py \
    && mkdir -p api/database api/log \
    && chown -R triagem:triagem api/database api/log

USER triagem
WORKDIR /app/api

EXPOSE 5000
VOLUME ["/app/api/database"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:5000/triagens', timeout=4)"

# 1 worker + threads: o pipeline é carregado uma única vez e o SQLite não sofre
# com escrita concorrente entre processos. O socket de controle do Gunicorn é
# desativado (não é usado e permite rodar com sistema de arquivos somente leitura).
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "1", "--threads", "4", \
     "--no-control-socket", "--worker-tmp-dir", "/dev/shm", \
     "--access-logfile", "-", "app:app"]
