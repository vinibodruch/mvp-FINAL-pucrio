/** A interface e a API compartilham a mesma origem, também no Docker. */
export async function requisitar(caminho, opcoes = {}) {
  let resposta;
  try {
    resposta = await fetch(caminho, opcoes);
  } catch (erro) {
    if (erro.name === 'AbortError') throw erro;
    throw new Error('Não foi possível conectar à API. Verifique se o servidor está em execução.');
  }
  const corpo = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const detalhes = (corpo?.detalhes || []).map(({ campo, erro }) => `${campo}: ${erro}`);
    throw new Error(
      [corpo?.mensagem || 'Não foi possível concluir a solicitação.', ...detalhes].join('\n'),
    );
  }
  if (!corpo) throw new Error('A API retornou uma resposta inválida. Tente novamente.');
  return corpo;
}

export async function listarTriagens(signal) {
  const corpo = await requisitar('/triagens', { signal });
  if (!Array.isArray(corpo.triagens))
    throw new Error('Não foi possível ler o histórico. Tente novamente.');
  return corpo.triagens;
}

export function criarTriagem(dados) {
  return requisitar('/triagem', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
}

export function excluirTriagem(identificador) {
  return requisitar(`/triagem?${new URLSearchParams({ identificador })}`, { method: 'DELETE' });
}
