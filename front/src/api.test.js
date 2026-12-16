import { expect, it, vi } from 'vitest';
import { criarTriagem, excluirTriagem, listarTriagens, requisitar } from './api.js';

it('trata a indisponibilidade da API', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(listarTriagens()).rejects.toThrow('Não foi possível conectar à API');
});
it('preserva o cancelamento da requisição', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Cancelada', 'AbortError')));
  await expect(listarTriagens()).rejects.toMatchObject({ name: 'AbortError' });
});
it('mostra os detalhes de validação da API', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        mensagem: 'Dados inválidos.',
        detalhes: [{ campo: 'idade', erro: 'Fora da faixa.' }],
      }),
    }),
  );
  await expect(criarTriagem({})).rejects.toThrow('idade: Fora da faixa.');
});
it('trata uma resposta não JSON sem expor HTML do servidor', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: false,
      json: async () => {
        throw new Error('HTML');
      },
    }),
  );
  await expect(requisitar('/triagens')).rejects.toThrow('Não foi possível concluir');
});
it('rejeita uma resposta de histórico inválida', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ triagens: null }) }),
  );
  await expect(listarTriagens()).rejects.toThrow('Não foi possível ler o histórico');
});
it('codifica o identificador ao excluir', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ mensagem: 'Removida' }) });
  vi.stubGlobal('fetch', fetch);
  await excluirTriagem('GEST-001');
  expect(fetch).toHaveBeenCalledWith('/triagem?identificador=GEST-001', { method: 'DELETE' });
});
