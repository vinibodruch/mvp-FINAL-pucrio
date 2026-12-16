# Triagem de Risco na Saúde Materna — MVP

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/vinibodruch/mvp-FINAL-pucrio/blob/main/notebook/Maternal_Health_Risk_Classification.ipynb)

Vídeo de apresentação (até 3 minutos): a publicar.

MVP da Pós-Graduação em Engenharia de Software (PUC-Rio) — Sprint **Qualidade de Software, Segurança e Sistemas Inteligentes**.

Protótipo educacional para classificação do risco gestacional (Baixo, Médio ou Alto) a partir de 6 atributos de saúde. O objetivo é demonstrar o treinamento de um modelo e sua integração com uma aplicação web simples, não validar uma ferramenta clínica. O projeto tem três partes:

1. **Notebook Google Colab**: análise exploratória, comparação de 4 algoritmos clássicos, otimização de hiperparâmetros e exportação do modelo.
2. **Aplicação full stack**: API Flask + OpenAPI + SQLite que carrega o pipeline treinado, e uma interface React com CSS próprio para fazer triagens.
3. **Testes automatizados com PyTest**: verificação dos requisitos de desempenho do protótipo e testes da API.

## TL;DR

**Para executar rapidamente, basta ter Git e Docker Desktop instalado e em execução.** Não é necessário instalar Python ou Node.js na máquina.

```bash
git clone https://github.com/vinibodruch/mvp-FINAL-pucrio.git
cd mvp-FINAL-pucrio
docker compose up --build -d
```

Abra **[a aplicação em http://localhost:8080](http://localhost:8080)**. A documentação da API fica em [http://localhost:8080/docs](http://localhost:8080/docs).

O Docker compila a interface, executa os testes e inicia a aplicação. O primeiro build pode levar alguns minutos. Se você já clonou o projeto, basta executar o último comando na raiz do repositório.

Para parar, use `docker compose down`; o histórico é mantido. Prefere executar sem Docker? Veja a [instalação local](#6-executando-localmente-sem-docker).

---

## Sumário

- [TL;DR — executar rapidamente](#tldr)
- [1. Dataset](#1-dataset)
- [2. Estrutura do repositório](#2-estrutura-do-repositório)
- [3. Notebook de Machine Learning (Google Colab)](#3-notebook-de-machine-learning-google-colab)
- [4. Pré-requisitos](#4-pré-requisitos)
- [5. Executando com Docker (recomendado)](#5-executando-com-docker-recomendado)
- [6. Executando localmente (sem Docker)](#6-executando-localmente-sem-docker)
- [7. Executando os testes](#7-executando-os-testes)
- [8. API — rotas](#8-api--rotas)
- [9. Reflexão sobre desenvolvimento de software seguro](#9-reflexão-sobre-desenvolvimento-de-software-seguro)
- [10. Solução de problemas](#10-solução-de-problemas)
- [11. Aviso](#11-aviso)

![Interface da aplicação](docs/img/interface.png)

<details>
<summary>Interface em celular</summary>

<img src="docs/img/interface-mobile.png" width="390" alt="Interface mobile com formulário, resultado de alto risco e histórico de triagens" />

</details>

---

## 1. Dataset

**Maternal Health Risk**, do UCI Machine Learning Repository (ID [#863](https://archive.ics.uci.edu/dataset/863/maternal+health+risk)). São dados coletados em hospitais e clínicas da zona rural de Bangladesh por um sistema de monitoramento IoT: 1.014 registros, 6 atributos numéricos, 3 classes e nenhum valor nulo.

| Atributo | Unidade no dataset | Unidade na aplicação |
|---|---|---|
| `Age` | anos | anos |
| `SystolicBP` / `DiastolicBP` | mmHg | mmHg |
| `BS` (glicemia) | mmol/L | **mg/dL** (convertido no back-end) |
| `BodyTemp` | °F | **°C** (convertido no back-end) |
| `HeartRate` | bpm | bpm |
| `RiskLevel` (alvo) | `low risk` / `mid risk` / `high risk` | Baixo / Médio / Alto Risco |

- URL usada no notebook: `https://archive.ics.uci.edu/static/public/863/data.csv`
- Cópia local de *fallback*: [`api/MachineLearning/data/maternal_health_risk.csv`](api/MachineLearning/data/maternal_health_risk.csv)

---

## 2. Estrutura do repositório

```text
mvp-FINAL-pucrio/
├── README.md
├── Dockerfile                             # Build React, testes e runtime Python
├── docker-compose.yml                     # Sobe a aplicação com volume para o SQLite
├── .dockerignore
├── .gitignore
├── docs/img/                              # Capturas de tela usadas neste README
├── notebook/
│   └── Maternal_Health_Risk_Classification.ipynb
├── api/
│   ├── app.py                             # Flask + OpenAPI (serve a API e o front-end)
│   ├── logger.py                          # Logs sem dados clínicos
│   ├── requirements.txt                   # Dependências com versões fixadas
│   ├── test_modelos.py                    # PyTest: Quality Gate do modelo
│   ├── test_api.py                        # PyTest: rotas, conversões e validação
│   ├── MachineLearning/
│   │   ├── data/
│   │   │   ├── maternal_health_risk.csv   # Cópia de fallback do dataset UCI #863
│   │   │   └── test_dataset_maternal.csv  # Conjunto de teste holdout (203 registros)
│   │   └── pipelines/
│   │       ├── maternal_risk_pipeline.pkl     # Pipeline vencedor (scaler + modelo)
│   │       └── maternal_risk_pipeline.sha256  # Hash de integridade do .pkl
│   ├── model/
│   │   ├── __init__.py                    # Conexão SQLite e sessão SQLAlchemy
│   │   ├── base.py                        # Base declarativa
│   │   ├── triagem.py                     # Entidade Triagem (pseudonimizada)
│   │   ├── carregador.py                  # Leitura de CSVs
│   │   ├── preprocessador.py              # °C→°F, mg/dL→mmol/L e montagem da entrada
│   │   ├── pipeline.py                    # Carga segura do .pkl (verifica SHA-256)
│   │   └── avaliador.py                   # Acurácia, F1 ponderado e recall de Alto Risco
│   └── schemas/
│       ├── triagem_schema.py              # Pydantic com faixas fisiológicas
│       └── error_schema.py                # Erros padronizados
└── front/
    ├── package.json / package-lock.json    # Dependências e comandos do front-end
    ├── index.html                         # Entrada da aplicação React
    ├── vite.config.js / playwright.config.js
    ├── public/favicon.svg
    ├── src/
    │   ├── App.jsx / main.jsx / styles.css
    │   ├── api.js / domain.js             # HTTP e validação do formulário
    │   ├── components/                   # Formulário, resultado e histórico
    │   └── *.test.js / *.test.jsx         # Testes com Vitest
    ├── tests/                            # E2E, acessibilidade e capturas
    └── dist/                             # Build gerado, não versionado
```

---

## 3. Notebook de Machine Learning (Google Colab)

**Abrir no Colab:** [notebook/Maternal_Health_Risk_Classification.ipynb](https://colab.research.google.com/github/vinibodruch/mvp-FINAL-pucrio/blob/main/notebook/Maternal_Health_Risk_Classification.ipynb)

O notebook não depende da aplicação full stack. Ele baixa o dataset pela URL pública da UCI (com *fallback* para a cópia neste repositório) e fixa o `scikit-learn==1.7.2` na primeira célula, a mesma versão usada pela API.

**Como executar:** no Colab, use *Ambiente de execução → Executar tudo*. Leva cerca de 1 a 2 minutos, e os artefatos aparecem na pasta `artefatos/` do ambiente.

**Etapas cobertas:**

1. Contexto do problema e dicionário de variáveis.
2. EDA: distribuição das classes, histogramas, boxplots e correlação. O notebook identifica o outlier **`HeartRate = 7` bpm** (2 registros, removidos) e **562 linhas duplicadas**.
3. *Holdout* estratificado 80/20 antes das transformações, com os scalers ajustados apenas no treino de cada *fold*, e `StratifiedKFold` com 10 *folds*. Isso evita vazamento pelo escalonamento, mas não elimina a sobreposição de perfis repetidos.
4. **12 pipelines**: 4 algoritmos (**KNN, Árvore de Decisão/CART, Naive Bayes, SVM**) × 3 visões dos dados (original, `StandardScaler`, `MinMaxScaler`).
5. `GridSearchCV` nos 4 algoritmos, com F1 ponderado como critério.
6. Avaliação no conjunto de teste: acurácia, F1 ponderado/macro, **recall da classe Alto Risco**, `classification_report` e matriz de confusão.
7. Análise de sensibilidade: o impacto das duplicatas nas métricas.
8. Exportação do **Pipeline completo** (`.pkl`), do hash SHA-256 e do conjunto de teste, seguida de um *smoke test*.
9. Análise dos resultados e pontos de atenção, reflexão de segurança e conclusão.

**Resultado do modelo vencedor (Árvore de Decisão, `criterion="entropy"`) no conjunto de teste:**

| Métrica | Valor | Threshold do PyTest |
|---|---:|---:|
| Acurácia | 0,833 | ≥ 0,78 |
| F1-Score ponderado | 0,831 | ≥ 0,78 |
| Recall — Alto Risco | 0,964 | ≥ 0,90 |

### Limitações da avaliação

O dataset tem muitos perfis repetidos, que podem aparecer tanto no treino quanto no teste. As linhas de teste não foram usadas no treinamento, mas seus atributos não são necessariamente inéditos. Por isso, as métricas acima podem ser otimistas para novos perfis.

Na análise de sensibilidade com remoção de linhas duplicadas (Seção 9 do notebook), a acurácia foi de 0,604 e o recall de alto risco de 0,696. Esse experimento evidencia a limitação, mas não é uma validação independente nem um limite inferior garantido. Mantivemos a base com repetições para o exercício acadêmico e documentamos os dois resultados.

Os thresholds do PyTest servem para detectar regressões no conjunto de referência do protótipo. Não são critérios de aprovação clínica. Antes de qualquer uso real, seria necessária uma avaliação com dados independentes, incluindo dados da população atendida.

---

## 4. Pré-requisitos

Há duas formas de executar. Escolha uma.

| Forma | O que precisa |
|---|---|
| **Docker (recomendado)** | Git e [Docker](https://docs.docker.com/get-docker/) com Docker Compose (Docker Desktop no macOS/Windows) |
| **Local, sem Docker** | Git, **Python 3.11 ou superior** e **Node.js 24 ou superior** |

Nas duas, use um navegador moderno. O SQLite é criado automaticamente. Com Docker, não é necessário instalar Python ou Node.js na máquina. Na execução local, Node.js é usado para compilar a interface; depois, o Flask serve os arquivos de `front/dist/` e a API no mesmo endereço.

Primeiro, clone o repositório:

```bash
git clone https://github.com/vinibodruch/mvp-FINAL-pucrio.git
cd mvp-FINAL-pucrio
```

---

## 5. Executando com Docker (recomendado)

O `Dockerfile` compila o React com Vite, executa os testes do front-end e o PyTest, e prepara a aplicação com Gunicorn e usuário não-root. Se algum teste falhar, a imagem final não é gerada. O container final contém apenas o build da interface e a aplicação Python; não precisa executar Node.js.

### 5.1 Com Docker Compose

Na raiz do repositório:

```bash
docker compose up --build -d
```

Isso compila a imagem, roda os testes no build e sobe o container em segundo plano. Depois, abra:

| Endereço | Conteúdo |
|---|---|
| http://localhost:8080 | Interface de triagem |
| http://localhost:8080/docs | Swagger (OpenAPI) |

Comandos úteis:

```bash
docker compose ps         # status do container (aparece "healthy" quando está pronto)
docker compose logs -f    # acompanhar os logs (Ctrl + C para sair)
docker compose down       # parar e remover o container (o histórico é mantido)
docker compose down -v    # parar e apagar também o histórico (volume do SQLite)
```

- **Persistência:** o SQLite fica no volume `triagem-dados`, então o histórico continua lá depois de `down` e `up`.
- **Porta:** o Compose publica na **8080** por padrão, para não conflitar com o AirPlay Receiver do macOS, que ocupa a 5000. Dentro do container a aplicação continua na 5000. Para usar outra porta, rode `PORTA=9090 docker compose up --build -d` e acesse http://localhost:9090. No Windows PowerShell: `$env:PORTA=9090; docker compose up --build -d`.
- **Segurança:** a porta é publicada apenas em `127.0.0.1`, então a aplicação não fica exposta na rede local. O Compose também sobe o container com sistema de arquivos **somente leitura** (só o banco, os logs e `/tmp` são graváveis), **sem nenhuma capability** do kernel (`cap_drop: ALL`) e com `no-new-privileges`.

### 5.2 Com Docker puro (sem Compose)

```bash
# Compilar a imagem (o PyTest roda durante o build)
docker build -t triagem-saude-materna .

# Executar (com as mesmas restrições de segurança do Compose)
docker run -d --name triagem-saude-materna \
  -p 127.0.0.1:5000:5000 \
  -v triagem-dados:/app/api/database \
  --read-only --tmpfs /tmp --tmpfs /app/api/log:uid=1000,gid=1000,mode=0755 \
  --cap-drop ALL --security-opt no-new-privileges:true \
  triagem-saude-materna

# Parar e remover
docker stop triagem-saude-materna && docker rm triagem-saude-materna
```

Para ver no terminal o PyTest rodando dentro do build:

```bash
docker build --no-cache --progress=plain --target testes -t triagem-testes .
```

### 5.3 Arquiteturas (Intel/AMD e ARM/Apple Silicon)

A versão React foi validada em **`linux/arm64`** (Apple Silicon), com testes no build e execução no navegador. Os comandos das Seções 5.1 e 5.2 compilam para a arquitetura da máquina. A validação desta versão não incluiu execução em Intel/AMD.

Para gerar a imagem de **outra** arquitetura, por exemplo uma imagem Intel a partir de um Mac com Apple Silicon:

```bash
docker buildx build --platform linux/amd64 --load -t triagem-saude-materna:amd64 .
docker run -d --platform linux/amd64 -p 127.0.0.1:5000:5000 triagem-saude-materna:amd64
```

> A arquitetura estrangeira roda por emulação (QEMU), então o build e a inicialização ficam mais lentos. O `.pkl` é o mesmo nas duas arquiteturas, sem retreinar.

---

## 6. Executando localmente (sem Docker)

### 6.1 Criar e ativar o ambiente virtual

**macOS / Linux:**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

**Windows (PowerShell):**

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

**Windows (cmd):**

```cmd
python -m venv .venv
.venv\Scripts\activate.bat
```

Com o ambiente ativo, o prompt mostra `(.venv)`.

### 6.2 Instalar as dependências

```bash
pip install --upgrade pip
pip install -r api/requirements.txt
```

> O `requirements.txt` fixa `scikit-learn==1.7.2`, a mesma versão que gerou o `.pkl`. Isso evita o `InconsistentVersionWarning` e problemas de compatibilidade ao carregar o modelo.

### 6.3 Subir a aplicação

Primeiro, compile a interface a partir da raiz do repositório:

```bash
cd front
npm ci
npm run build
cd ..
```

O build gera `front/dist/`. Não abra `front/index.html` diretamente: ele é o arquivo-fonte do Vite. Com o ambiente virtual Python ativo:

```bash
cd api
python app.py
```

Ao iniciar, o servidor confere o hash SHA-256 do pipeline antes de carregá-lo. O log deve mostrar algo como:

```text
INFO | triagem_materna | Pipeline carregado e integridade SHA-256 verificada: maternal_risk_pipeline.pkl
 * Running on http://127.0.0.1:5000
```

Depois, abra no navegador:

| Endereço | Conteúdo |
|---|---|
| http://127.0.0.1:5000 | Interface de triagem (front-end) |
| http://127.0.0.1:5000/docs | Documentação interativa Swagger (OpenAPI) |

### Usando a interface

1. Clique em **Baixo risco**, **Médio risco** ou **Alto risco** na área de exemplos para preencher o formulário. Cada clique gera um identificador novo; o exemplo só é enviado ao clicar em Realizar triagem.
2. Ou preencha manualmente: identificador pseudonimizado (ex.: `GEST-001`), idade, pressões (mmHg), **glicemia em mg/dL**, **temperatura em °C** e frequência cardíaca (bpm).
3. Clique em **Realizar triagem**. O resultado mostra o risco previsto, a confiança do modelo e os valores convertidos (mmol/L e °F). O botão fica desabilitado enquanto a requisição está em andamento.
4. Se a predição for duvidosa, o card mostra **alertas** (veja abaixo).
5. A triagem é salva no SQLite e aparece no **Histórico**, onde pode ser excluída após confirmação. O botão **Atualizar** recarrega os registros e permite tentar novamente se houver falha de conexão.

### Acessibilidade da interface

- Labels associados aos campos, unidades visíveis e erros vinculados com `aria-describedby`.
- Foco no primeiro campo inválido e no título do resultado após uma predição.
- Link para pular ao conteúdo, foco visível e navegação por teclado.
- Diálogo nativo de exclusão, com foco inicial em Cancelar e fechamento por Escape.
- Riscos identificados por texto, não apenas pela cor; mensagens de status para leitores de tela.
- Layout responsivo, tabela com rolagem própria e respeito a `prefers-reduced-motion`.

As verificações automáticas de acessibilidade cobrem os estados inicial, resultado e diálogo. Elas não substituem avaliação manual completa com leitores de tela.

### Desenvolvimento da interface (opcional)

Com a API já rodando na porta 5000, execute `npm run dev` dentro de `front/` e abra o endereço informado pelo Vite (normalmente `http://127.0.0.1:5173/front/`). O proxy encaminha as chamadas para a API. Após alterações, rode `npm run build` novamente para atualizar a versão servida pelo Flask.

### Confiança do modelo e alertas de segurança

A **confiança** é o maior valor de `predict_proba`. Na Árvore de Decisão, isso corresponde à proporção de casos de treino, na folha onde o caso caiu, que tinham a classe prevista. **Não é uma probabilidade clínica calibrada.** Os 3 exemplos mostram 100% porque caem em folhas com uma única classe.

Sobre a saída do modelo, o back-end (`api/model/preditor.py`) aplica três regras de segurança:

| Regra | Quando acontece | Comportamento |
|---|---|---|
| **Desempate conservador** | Duas ou mais classes empatam na maior probabilidade | Prevalece a de **maior risco**. O Scikit-Learn escolheria a de menor índice, ou seja, Baixo. |
| **Baixa confiança** | Confiança abaixo de **70%** | `incerto = true` e um alerta recomendando avaliação profissional |
| **Fora da faixa de treinamento** | Algum atributo fora do intervalo visto no dataset: idade 10–70, PA sistólica 70–160, diastólica 49–100, glicemia 6–19 mmol/L (≈108–342 mg/dL), temperatura 98–103 °F (≈36,7–39,4 °C), FC 60–90 bpm | Um alerta por atributo, avisando que o modelo está extrapolando |

Exemplo real: idade 50, PA 120/90, glicemia 88 mg/dL, 36 °C e FC 88 caem em uma folha com **1 caso de baixo e 1 de alto risco** (50%/50%). Sem as regras, o resultado seria "Baixo Risco". Com elas, a resposta é **Alto Risco** com 4 alertas: incerto, empate, glicemia fora da faixa e temperatura fora da faixa.

Os alertas aparecem só na resposta da triagem recém-feita. O histórico guarda apenas a classe final.

![Swagger](docs/img/swagger.png)

Para encerrar o servidor, pressione `Ctrl + C` no terminal.

> O banco `api/database/db.sqlite3` e os logs em `api/log/` são criados na primeira execução e não vão para o Git. Para zerar o histórico, pare o servidor e apague `api/database/`.

---

## 7. Executando os testes

Os testes do React e do Python rodam automaticamente no build do Docker. Os testes de navegador são executados separadamente. Para o PyTest local, compile primeiro a interface conforme a Seção 6.3 e, com o ambiente virtual ativo:

```bash
cd api
pytest -v
```

Para rodar só o *Quality Gate* do modelo:

```bash
pytest -v test_modelos.py
```

Os testes também funcionam a partir da raiz do repositório (`pytest -v api`), porque os caminhos são resolvidos com `Path(__file__).resolve().parent`. O `test_api.py` usa um banco SQLite temporário e não mexe no banco da aplicação.

### `test_modelos.py`: requisitos de desempenho do protótipo

Carrega o pipeline salvo e o `test_dataset_maternal.csv`, cujas linhas foram reservadas antes do treinamento. Há sobreposição de perfis entre treino e teste, conforme explicado na Seção 3. Se um modelo substituir o `.pkl` e ficar abaixo dos limites definidos, o teste falha; no build do Docker, isso impede a geração da imagem final.

| Teste | O que garante |
|---|---|
| `test_integridade_artefato_modelo` | O `.pkl` existe e o SHA-256 confere com o `.sha256` |
| `test_artefato_e_pipeline_completo` | O artefato é um `Pipeline` (scaler + modelo), não um estimador solto |
| `test_desempenho_modelo_classificacao` | **Acurácia ≥ 0,78**, **F1 ponderado ≥ 0,78** e **Recall de Alto Risco ≥ 0,90** |
| `test_sanidade_predicoes` | Predições em `{0, 1, 2}`, uma por amostra |
| `test_predicao_casos_clinicos_canonicos` | Um perfil extremo de alto risco é classificado como 2 e um perfil saudável como 0 |
| `test_empate_prioriza_maior_risco` | O empate 50/50 entre Baixo e Alto resulta em Alto Risco, marcado como incerto |
| `test_alerta_fora_da_faixa_de_treinamento` | Glicemia e temperatura abaixo do dataset geram alerta de extrapolação |
| `test_predicao_confiante_sem_alertas` | Um perfil típico dentro da faixa não gera alertas |
| `test_faixas_de_treinamento_conferem_com_dataset` | As faixas usadas nos alertas batem com o mínimo e o máximo do dataset |

**Por que esses thresholds:** foram definidos com margem abaixo das métricas observadas no conjunto de referência (0,833 / 0,831 / 0,964), para detectar quedas de desempenho em substituições do modelo. O recall de Alto Risco tem o limite mais rígido pela preocupação com falsos negativos. São critérios de regressão do exercício acadêmico, não uma garantia de generalização ou segurança clínica.

### `test_api.py`: rotas, conversão e validação defensiva

- Conversões: `36,7 °C ≈ 98,06 °F`, `37 °C = 98,6 °F`, `126 mg/dL ≈ 6,99 mmol/L`, `270 mg/dL ≈ 14,98 mmol/L`, além da ordem das features.
- Navegação: `/` redireciona para o front-end, `/docs` para o Swagger, e o front-end é servido pelo Flask.
- CRUD + predição: criar (200), listar, buscar (200/404), duplicado (409) e remover (200/404). Os 3 botões de exemplo do front-end resultam em Baixo, Médio e Alto Risco, e uma triagem incerta retorna Alto Risco com alertas.
- Validação defensiva (422): FC = 7 bpm, temperatura de 55 °C, diastólica ≥ sistólica, idade e glicemia fora da faixa, identificador com HTML ou curto demais, tipo inválido e campo ausente.

Também são verificadas as referências aos assets compilados e a não exposição do código-fonte do front-end. Resultado esperado: **36 testes passando**.

### Front-end: Vitest e testes no navegador

Dentro de `front/`, após `npm ci`:

```bash
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

- **34 testes com Vitest:** validação, exemplos, erros HTTP, carregamento, predição, exclusão, respostas antigas do histórico e renderização de texto sem interpretar HTML.
- **20 testes E2E:** os três riscos, persistência após recarga, duplicados, alertas, fluxo completo por teclado, exclusão, carregamento, falha de rede, Swagger, telas pequenas e auditorias com axe-core.

O E2E local inicia uma API com banco temporário na porta 8765 e a encerra ao concluir. Ele usa o Python de `.venv/` na raiz; não usa o histórico da aplicação. Para verificar a formatação do front-end, execute `npm run format:check`.

Para executar contra um container de teste já iniciado, use `E2E_BASE_URL=http://127.0.0.1:8766 npm run test:e2e`. No PowerShell, defina `$env:E2E_BASE_URL` antes do comando. A suíte cria e remove apenas os próprios registros, mas recomenda-se um container isolado.

### Atualizar as imagens

Com uma instância de teste rodando, dentro de `front/`:

```bash
E2E_BASE_URL=http://127.0.0.1:8766 npm run screenshots
```

O comando atualiza `docs/img/interface.png`, `interface-mobile.png` e `swagger.png`, usando apenas registros de demonstração, removidos ao concluir.

---

## 8. API — rotas

| Método | Rota | Descrição | Códigos |
|---|---|---|---|
| `GET` | `/` | Redireciona para `/front/index.html` | 302 |
| `GET` | `/docs` | Redireciona para o Swagger (`/openapi/swagger`) | 302 |
| `GET` | `/triagens` | Lista as triagens registradas | 200 |
| `GET` | `/triagem?identificador=...` | Busca uma triagem | 200, 404 |
| `POST` | `/triagem` | Valida, converte unidades, prediz, salva e retorna o resultado | 200, 400, 409, 422 |
| `DELETE` | `/triagem?identificador=...` | Remove uma triagem | 200, 404 |

**Exemplo com `curl`** (servidor em execução):

```bash
curl -X POST http://127.0.0.1:5000/triagem \
  -H "Content-Type: application/json" \
  -d '{"identificador":"GEST-001","idade":25,"pressao_sistolica":130,"pressao_diastolica":80,"glicemia_mgdl":270,"temperatura_c":36.7,"freq_cardiaca":86}'
```

Resposta (resumida):

```json
{
  "identificador": "GEST-001",
  "glicemia_mmol": 14.98,
  "temperatura_f": 98.06,
  "risco_codigo": 2,
  "risco_label": "Alto Risco",
  "confianca": 1.0,
  "incerto": false,
  "alertas": []
}
```

**Faixas aceitas pelo back-end:**

| Campo | Faixa |
|---|---|
| `identificador` | 2 a 50 caracteres: letras, números, `-` e `_` |
| `idade` | 10 a 70 anos |
| `pressao_sistolica` | 60 a 220 mmHg |
| `pressao_diastolica` | 40 a 140 mmHg, e menor que a sistólica |
| `glicemia_mgdl` | 50 a 500 mg/dL |
| `temperatura_c` | 34 a 42 °C |
| `freq_cardiaca` | 40 a 200 bpm |

---

## 9. Reflexão sobre desenvolvimento de software seguro

A triagem de risco materno trata **dados pessoais sensíveis de saúde** (LGPD, Lei nº 13.709/2018, Art. 5º, II e Art. 11).

### 9.1 Privacidade, LGPD e anonimização

- **Minimização e pseudonimização:** a aplicação não coleta nome, CPF, RG nem endereço. Cada triagem é identificada só por um código pseudonimizado (ex.: `GEST-001`), e o schema aceita apenas letras, números, `-` e `_`.
- **Anonimização para (re)treinamento:** antes de usar dados reais para treinar, seria preciso remover identificadores diretos e tratar **quase-identificadores** (idade exata + clínica + data) com generalização (faixas etárias), supressão ou ***k*-anonimato**, para que gestantes de comunidades pequenas não sejam reidentificadas.
- **Governança:** em uso real, seria necessário definir a base legal (como tutela da saúde ou consentimento específico, conforme o contexto), a política de retenção e descarte e a trilha de auditoria de acesso.

### 9.2 Validação defensiva e OWASP

- **Validação no back-end:** o servidor não confia no cliente. Schemas Pydantic validam tipos, tamanhos e **faixas fisiológicas**: FC entre 40 e 200 bpm (o que bloqueia leituras como o `HeartRate = 7` achado na EDA) e diastólica menor que sistólica. Entradas inválidas recebem 422 com mensagem padronizada.
- **SQL Injection:** todo acesso ao banco passa pelo ORM SQLAlchemy, com consultas parametrizadas e sem concatenar SQL.
- **XSS:** o React renderiza os valores como texto, sem `dangerouslySetInnerHTML`. O back-end rejeita identificadores com caracteres como `<` e `>`; os testes também verificam que texto da API não é interpretado como HTML.
- **Erros e logs:** as respostas de erro são padronizadas e não expõem *stack traces* nem caminhos internos. Os logs registram só o identificador pseudonimizado e o risco previsto, nunca os valores clínicos.

### 9.3 Serialização do modelo (`pickle`)

- **Risco:** `pickle.load()` pode **executar código arbitrário** se o `.pkl` for adulterado.
- **Verificação de integridade:** o hash SHA-256 é gerado na exportação e, quando o arquivo de hash está presente, conferido antes de desserializar (`model/pipeline.py`). Se divergir, a carga é interrompida. O teste também exige a presença desse arquivo. O hash não autentica a origem do modelo: devem ser carregados apenas artefatos confiáveis, com o modelo e sua referência de hash protegidos contra alteração.
- **Para produção:** trocar por formatos que não executam código, como **ONNX** (`skl2onnx` + `onnxruntime`) ou **`skops.io`**, guardados em um *Model Registry* com assinatura digital e acesso restrito.

### 9.4 API, transporte e ambiente

- **Uso local:** a execução com `python app.py` escuta em `127.0.0.1` e usa `debug=False`. O Compose também publica a porta apenas no endereço local.
- **CORS:** liberado em desenvolvimento local. Em produção, deve aceitar apenas o domínio oficial do front-end.
- **Para uso real:** seriam necessários HTTPS/TLS, autenticação, autorização e limites de requisições. Esses controles não foram implementados neste protótipo.
- **Container:**
  - A imagem roda com usuário não-root, não leva o código-fonte nem as dependências Node.js do front-end, e só é gerada se os testes do React e o PyTest passarem no build.
  - Os pacotes do sistema são atualizados no build, e as ferramentas de instalação são removidas da imagem final. Isso não dispensa a verificação periódica de vulnerabilidades das dependências e da imagem base.
  - Em execução: sistema de arquivos somente leitura, `cap_drop: ALL`, `no-new-privileges`, porta publicada só em `127.0.0.1` e socket de controle do Gunicorn desativado.
- **Dependências:** versões fixadas no `requirements.txt` e no `package.json`, com `package-lock.json` para instalação reproduzível via `npm ci`. Em produção, somar verificação contínua com `pip-audit`, `npm audit` ou Dependabot.

### 9.5 Segurança de ML e ética clínica

- ***Data poisoning* e *drift*:** o outlier `HeartRate = 7` mostra como dados corrompidos chegam à base. Todo retreinamento deve validar schema e faixas antes do treino e passar pelo **Quality Gate do PyTest** antes de ser promovido.
- **Viés geográfico:** os dados vêm de clínicas rurais de Bangladesh. Antes de qualquer uso clínico no Brasil, o modelo teria de ser revalidado com dados locais.
- ***Human-in-the-loop*:** a interface avisa que o sistema é **apoio educacional** e **não substitui avaliação médica**.
- **Predição conservadora e transparente:** em empates, prevalece a classe de maior risco. Predições com confiança abaixo de 70%, ou com valores fora da faixa de treinamento, recebem alertas explícitos. Isso evita que um caso duvidoso apareça como "Baixo Risco" sem ressalvas.

---

## 10. Solução de problemas

| Problema | Solução |
|---|---|
| **macOS: porta 5000 ocupada** ou `403 Forbidden` ao abrir `localhost:5000` | O **AirPlay Receiver** do macOS usa a porta 5000. Acesse **http://127.0.0.1:5000** em vez de `localhost`, ou desative em *Ajustes do Sistema → Geral → AirDrop e Handoff → Receptor AirPlay*. |
| Docker: `ports are not available ... address already in use` | Outro processo está usando a porta. Rode com outra porta: `PORTA=9090 docker compose up --build -d`. |
| Docker: o build falha na etapa `testes` | O PyTest reprovou, por exemplo porque o modelo ficou abaixo dos thresholds ou o hash diverge. Veja os detalhes com `docker build --progress=plain .`. |
| Docker: `Cannot connect to the Docker daemon` | O Docker Desktop (ou o serviço do Docker) não está em execução. Inicie-o e tente de novo. |
| `ModuleNotFoundError` | Confira se o ambiente virtual está ativo (`(.venv)` no prompt) e reinstale: `pip install -r api/requirements.txt`. |
| `InconsistentVersionWarning` ao carregar o modelo | A versão do scikit-learn instalada não é a fixada. Rode `pip install scikit-learn==1.7.2`. |
| `IntegridadeModeloError: Hash SHA-256 ... não confere` | O `.pkl` foi alterado. Restaure com `git checkout api/MachineLearning/pipelines/`. |
| Windows: o PowerShell bloqueia `Activate.ps1` | Rode `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` ou use o `activate.bat` no cmd. |
| Erro 409 ao enviar uma triagem | Já existe uma triagem com esse identificador. Use outro ou exclua a existente no histórico. |
| Interface retorna 404 ou o teste de assets falha | Dentro de `front/`, execute `npm ci` e `npm run build`. O Flask serve `front/dist/`, não o código-fonte. |
| Playwright não encontra o Chromium | Dentro de `front/`, execute `npx playwright install chromium`. |

---

## 11. Aviso

Ferramenta **educacional** de apoio à triagem. **Não substitui avaliação médica profissional.** O modelo foi treinado com um dataset público de outra população e não passou por validação clínica.
