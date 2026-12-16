export const CAMPOS = [
  { nome: 'idade', rotulo: 'Idade', unidade: 'anos', min: 10, max: 70, step: 1, exemplo: '28' },
  {
    nome: 'pressao_sistolica',
    rotulo: 'Pressão sistólica',
    unidade: 'mmHg',
    min: 60,
    max: 220,
    step: 1,
    exemplo: '120',
  },
  {
    nome: 'pressao_diastolica',
    rotulo: 'Pressão diastólica',
    unidade: 'mmHg',
    min: 40,
    max: 140,
    step: 1,
    exemplo: '80',
  },
  {
    nome: 'glicemia_mgdl',
    rotulo: 'Glicemia',
    unidade: 'mg/dL',
    min: 50,
    max: 500,
    step: 0.1,
    exemplo: '126',
  },
  {
    nome: 'temperatura_c',
    rotulo: 'Temperatura',
    unidade: '°C',
    min: 34,
    max: 42,
    step: 0.1,
    exemplo: '36,7',
  },
  {
    nome: 'freq_cardiaca',
    rotulo: 'Frequência cardíaca',
    unidade: 'bpm',
    min: 40,
    max: 200,
    step: 1,
    exemplo: '76',
  },
];

export const RISCOS = [
  { chave: 'baixo', rotulo: 'Baixo risco', codigo: 0 },
  { chave: 'medio', rotulo: 'Médio risco', codigo: 1 },
  { chave: 'alto', rotulo: 'Alto risco', codigo: 2 },
];

export const EXEMPLOS = {
  baixo: {
    idade: 23,
    pressao_sistolica: 100,
    pressao_diastolica: 65,
    glicemia_mgdl: 117,
    temperatura_c: 36.7,
    freq_cardiaca: 76,
  },
  medio: {
    idade: 32,
    pressao_sistolica: 120,
    pressao_diastolica: 90,
    glicemia_mgdl: 124,
    temperatura_c: 36.7,
    freq_cardiaca: 70,
  },
  alto: {
    idade: 25,
    pressao_sistolica: 130,
    pressao_diastolica: 80,
    glicemia_mgdl: 270,
    temperatura_c: 36.7,
    freq_cardiaca: 86,
  },
};

export function formularioVazio() {
  return { identificador: '', ...Object.fromEntries(CAMPOS.map(({ nome }) => [nome, ''])) };
}

export function preencherExemplo(chave) {
  const sufixo = crypto.randomUUID().slice(0, 8).toUpperCase();
  return { identificador: `GEST-${chave.toUpperCase()}-${sufixo}`, ...EXEMPLOS[chave] };
}

/** Validação de conveniência; o back-end continua sendo a autoridade. */
export function validarFormulario(dados) {
  const erros = {};
  const identificador = dados.identificador.trim();
  if (!/^[A-Za-z0-9_-]{2,50}$/.test(identificador)) {
    erros.identificador = 'Use de 2 a 50 caracteres: letras, números, hífen ou sublinhado.';
  }
  for (const campo of CAMPOS) {
    const valor = Number(dados[campo.nome]);
    if (String(dados[campo.nome]).trim() === '' || !Number.isFinite(valor)) {
      erros[campo.nome] = 'Informe um valor.';
    } else if (valor < campo.min || valor > campo.max) {
      erros[campo.nome] =
        `Informe um valor entre ${formatarNumero(campo.min)} e ${formatarNumero(campo.max)} ${campo.unidade}.`;
    } else if (Math.abs(valor / campo.step - Math.round(valor / campo.step)) > 1e-7) {
      erros[campo.nome] =
        campo.step === 1 ? 'Informe um número inteiro.' : 'Use no máximo uma casa decimal.';
    }
  }
  if (
    !erros.pressao_sistolica &&
    !erros.pressao_diastolica &&
    Number(dados.pressao_diastolica) >= Number(dados.pressao_sistolica)
  ) {
    erros.pressao_diastolica = 'A pressão diastólica deve ser menor que a sistólica.';
  }
  return erros;
}

export function prepararPayload(dados) {
  return {
    identificador: dados.identificador.trim(),
    ...Object.fromEntries(CAMPOS.map(({ nome }) => [nome, Number(dados[nome])])),
  };
}

export function formatarNumero(valor, casas = 2) {
  return Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: casas });
}
