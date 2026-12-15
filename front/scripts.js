"use strict";

/*
 * Integração do front-end com a API de triagem.
 * Segurança: todo dado exibido é inserido com textContent (nunca innerHTML),
 * evitando XSS a partir de valores digitados pela usuária.
 */

const API_URL = window.location.origin;

/* Perfis de exemplo (valores do dataset UCI convertidos para °C e mg/dL). */
const EXEMPLOS = {
  baixo: {
    prefixo: "GEST-BAIXO",
    idade: 23, pressao_sistolica: 100, pressao_diastolica: 65,
    glicemia_mgdl: 117, temperatura_c: 36.7, freq_cardiaca: 76,
  },
  medio: {
    prefixo: "GEST-MEDIO",
    idade: 32, pressao_sistolica: 120, pressao_diastolica: 90,
    glicemia_mgdl: 124, temperatura_c: 36.7, freq_cardiaca: 70,
  },
  alto: {
    prefixo: "GEST-ALTO",
    idade: 25, pressao_sistolica: 130, pressao_diastolica: 80,
    glicemia_mgdl: 270, temperatura_c: 36.7, freq_cardiaca: 86,
  },
};

const CAMPOS_NUMERICOS = [
  "idade", "pressao_sistolica", "pressao_diastolica",
  "glicemia_mgdl", "temperatura_c", "freq_cardiaca",
];

const formulario = document.getElementById("form-triagem");
const mensagemErro = document.getElementById("mensagem-erro");
const tabela = document.getElementById("tabela-triagens");
const historicoVazio = document.getElementById("historico-vazio");

/** Gera um sufixo curto para evitar identificadores repetidos (HTTP 409). */
function gerarSufixo() {
  return Date.now().toString(36).slice(-4).toUpperCase();
}

function preencherExemplo(chave) {
  const exemplo = EXEMPLOS[chave];
  document.getElementById("identificador").value = `${exemplo.prefixo}-${gerarSufixo()}`;
  CAMPOS_NUMERICOS.forEach((campo) => {
    document.getElementById(campo).value = exemplo[campo];
  });
  ocultarErro();
}

function exibirErro(texto) {
  mensagemErro.textContent = texto;
  mensagemErro.hidden = false;
}

function ocultarErro() {
  mensagemErro.textContent = "";
  mensagemErro.hidden = true;
}

/** Converte a resposta de erro da API em texto legível. */
function descreverErro(corpo) {
  if (!corpo) {
    return "Erro inesperado ao comunicar com a API.";
  }
  const detalhes = (corpo.detalhes || []).map((d) => `• ${d.campo}: ${d.erro}`);
  return [corpo.mensagem, ...detalhes].join("\n");
}

function lerFormulario() {
  const dados = { identificador: document.getElementById("identificador").value.trim() };
  CAMPOS_NUMERICOS.forEach((campo) => {
    dados[campo] = Number(document.getElementById(campo).value);
  });
  return dados;
}

function formatarNumero(valor, casas = 2) {
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: casas });
}

function exibirResultado(triagem) {
  const secao = document.getElementById("resultado");
  secao.className = `cartao resultado risco-${triagem.risco_codigo}`;
  document.getElementById("resultado-risco").textContent = triagem.risco_label;
  exibirAlertas(triagem.alertas || []);
  document.getElementById("resultado-identificador").textContent = triagem.identificador;
  document.getElementById("resultado-confianca").textContent =
    triagem.confianca === null ? "Não disponível" : `${formatarNumero(triagem.confianca * 100, 1)}%`;
  document.getElementById("resultado-glicemia").textContent =
    `${formatarNumero(triagem.glicemia_mmol)} mmol/L (informado: ${formatarNumero(triagem.glicemia_mgdl, 1)} mg/dL)`;
  document.getElementById("resultado-temperatura").textContent =
    `${formatarNumero(triagem.temperatura_f)} °F (informado: ${formatarNumero(triagem.temperatura_c, 1)} °C)`;
  secao.hidden = false;
  secao.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/** Lista os avisos de segurança da predição (baixa confiança, empate, extrapolação). */
function exibirAlertas(alertas) {
  const lista = document.getElementById("resultado-alertas");
  lista.replaceChildren(
    ...alertas.map((texto) => {
      const item = document.createElement("li");
      item.textContent = texto;
      return item;
    }),
  );
  lista.hidden = alertas.length === 0;
}

function criarCelula(texto) {
  const celula = document.createElement("td");
  celula.textContent = texto;
  return celula;
}

function criarLinha(triagem) {
  const linha = document.createElement("tr");
  linha.append(
    criarCelula(triagem.identificador),
    criarCelula(triagem.idade),
    criarCelula(`${triagem.pressao_sistolica}/${triagem.pressao_diastolica}`),
    criarCelula(formatarNumero(triagem.glicemia_mgdl, 1)),
    criarCelula(formatarNumero(triagem.temperatura_c, 1)),
    criarCelula(triagem.freq_cardiaca),
  );

  const celulaRisco = document.createElement("td");
  const badge = document.createElement("span");
  badge.className = `badge risco-${triagem.risco_codigo}`;
  badge.textContent = triagem.risco_label;
  celulaRisco.appendChild(badge);

  const celulaAcao = document.createElement("td");
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "botao-excluir";
  botao.textContent = "Excluir";
  botao.addEventListener("click", () => removerTriagem(triagem.identificador));
  celulaAcao.appendChild(botao);

  linha.append(celulaRisco, celulaAcao);
  return linha;
}

async function carregarHistorico() {
  try {
    const resposta = await fetch(`${API_URL}/triagens`);
    const corpo = await resposta.json();
    tabela.replaceChildren(...corpo.triagens.map(criarLinha));
    historicoVazio.hidden = corpo.triagens.length > 0;
  } catch {
    exibirErro("Não foi possível carregar o histórico de triagens.");
  }
}

async function enviarTriagem(evento) {
  evento.preventDefault();
  ocultarErro();
  if (!formulario.reportValidity()) {
    return;
  }

  const botao = formulario.querySelector("button[type=submit]");
  botao.disabled = true;
  try {
    const resposta = await fetch(`${API_URL}/triagem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lerFormulario()),
    });
    const corpo = await resposta.json().catch(() => null);
    if (!resposta.ok) {
      exibirErro(descreverErro(corpo));
      return;
    }
    exibirResultado(corpo);
    await carregarHistorico();
  } catch {
    exibirErro("Não foi possível conectar à API. Verifique se o servidor está em execução.");
  } finally {
    botao.disabled = false;
  }
}

async function removerTriagem(identificador) {
  if (!window.confirm(`Remover a triagem ${identificador}?`)) {
    return;
  }
  const parametros = new URLSearchParams({ identificador });
  try {
    const resposta = await fetch(`${API_URL}/triagem?${parametros}`, { method: "DELETE" });
    if (!resposta.ok) {
      exibirErro(descreverErro(await resposta.json().catch(() => null)));
    }
  } catch {
    exibirErro("Não foi possível conectar à API. Verifique se o servidor está em execução.");
  }
  await carregarHistorico();
}

document.querySelectorAll(".botao-exemplo").forEach((botao) => {
  botao.addEventListener("click", () => preencherExemplo(botao.dataset.exemplo));
});
formulario.addEventListener("submit", enviarTriagem);
document.addEventListener("DOMContentLoaded", carregarHistorico);
