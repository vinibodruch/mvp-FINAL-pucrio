import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.jsx';
import { EXEMPLOS } from './domain.js';

const registro = {
  id: 1,
  identificador: 'GEST-ALTO-001',
  ...EXEMPLOS.alto,
  risco_codigo: 2,
  risco_label: 'Alto Risco',
  confianca: 1,
  glicemia_mmol: 14.98,
  temperatura_f: 98.06,
  alertas: [],
};
const resposta = (corpo, ok = true) => ({ ok, json: async () => corpo });
let fetch;

beforeEach(() => {
  fetch = vi.fn().mockResolvedValue(resposta({ triagens: [] }));
  vi.stubGlobal('fetch', fetch);
});

it('apresenta os estados vazios e os campos com nomes acessíveis', async () => {
  render(<App />);
  expect(await screen.findByText('Nenhuma triagem registrada')).toBeInTheDocument();
  expect(screen.getByText('Aguardando a primeira triagem')).toBeInTheDocument();
  expect(screen.getByRole('spinbutton', { name: 'Temperatura (°C)' })).toBeRequired();
  expect(screen.getByRole('link', { name: /Documentação da API/ })).toHaveAttribute(
    'rel',
    'noopener noreferrer',
  );
});

it('foca o primeiro campo inválido sem enviar uma requisição POST', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Nenhuma triagem registrada');
  await user.click(screen.getByRole('button', { name: 'Realizar triagem' }));
  expect(screen.getByRole('textbox', { name: 'Identificador pseudonimizado' })).toHaveFocus();
  expect(screen.getByRole('spinbutton', { name: 'Idade (anos)' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  expect(fetch.mock.calls.some(([, opcoes]) => opcoes.method === 'POST')).toBe(false);
});

it.each(['Baixo risco', 'Médio risco', 'Alto risco'])(
  'preenche o exemplo %s sem executar a classificação',
  async (risco) => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Nenhuma triagem registrada');
    await user.click(screen.getByRole('button', { name: `Exemplo: ${risco}` }));
    expect(screen.getByRole('textbox', { name: 'Identificador pseudonimizado' }).value).toMatch(
      /^GEST-/,
    );
    expect(screen.getByRole('spinbutton', { name: 'Temperatura (°C)' })).toHaveValue(36.7);
    expect(fetch.mock.calls.some(([, opcoes]) => opcoes.method === 'POST')).toBe(false);
  },
);

it('classifica e insere o registro no histórico, focando o resultado', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Nenhuma triagem registrada');
  fetch.mockImplementation(async (_url, opcoes) =>
    resposta({ ...registro, identificador: JSON.parse(opcoes.body).identificador }),
  );
  await user.click(screen.getByRole('button', { name: 'Exemplo: Alto risco' }));
  await user.click(screen.getByRole('button', { name: 'Realizar triagem' }));
  const resultado = screen.getByRole('region', { name: 'Resultado da triagem' });
  expect(await within(resultado).findByText('Alto Risco')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Resultado da triagem' })).toHaveFocus();
  expect(screen.getByRole('button', { name: /Excluir triagem/ })).toBeInTheDocument();
});

it('mantém o formulário e mostra erro de identificador duplicado', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Nenhuma triagem registrada');
  fetch.mockResolvedValue(
    resposta({ mensagem: 'Já existe uma triagem com este identificador.' }, false),
  );
  await user.click(screen.getByRole('button', { name: 'Exemplo: Alto risco' }));
  await user.click(screen.getByRole('button', { name: 'Realizar triagem' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma triagem');
  expect(screen.getByRole('spinbutton', { name: 'Glicemia (mg/dL)' })).toHaveValue(270);
});

it('impede cliques repetidos enquanto a classificação está em andamento', async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Nenhuma triagem registrada');
  fetch.mockImplementation(() => new Promise(() => {}));
  await user.click(screen.getByRole('button', { name: 'Exemplo: Alto risco' }));
  await user.click(screen.getByRole('button', { name: 'Realizar triagem' }));
  expect(screen.getByRole('button', { name: 'Classificando…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Exemplo: Alto risco' })).toBeDisabled();
});

it('permite tentar novamente quando o histórico está indisponível', async () => {
  const user = userEvent.setup();
  fetch.mockRejectedValueOnce(new TypeError('Offline'));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conectar');
  await user.click(screen.getByRole('button', { name: 'Atualizar' }));
  expect(await screen.findByText('Nenhuma triagem registrada')).toBeInTheDocument();
});

it('confirma a exclusão em um diálogo e remove o registro', async () => {
  const user = userEvent.setup();
  fetch.mockResolvedValue(resposta({ triagens: [registro] }));
  render(<App />);
  await user.click(
    await screen.findByRole('button', { name: `Excluir triagem ${registro.identificador}` }),
  );
  const dialogo = screen.getByRole('dialog', { name: 'Excluir esta triagem?' });
  expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  fetch.mockResolvedValue(resposta({ mensagem: 'Triagem removida.' }));
  await user.click(within(dialogo).getByRole('button', { name: 'Confirmar exclusão' }));
  expect(await screen.findByText('Nenhuma triagem registrada')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('renderiza texto vindo da API sem interpretar HTML', async () => {
  fetch.mockResolvedValue(
    resposta({ triagens: [{ ...registro, identificador: '<img src=x onerror=alert(1)>' }] }),
  );
  render(<App />);
  expect(
    await screen.findByRole('rowheader', { name: '<img src=x onerror=alert(1)>' }),
  ).toBeInTheDocument();
  expect(document.querySelector('img')).toBeNull();
});

it('não deixa uma resposta antiga do histórico apagar uma triagem recém-criada', async () => {
  const user = userEvent.setup();
  let concluirHistorico;
  fetch.mockImplementation(async (url) => {
    if (url === '/triagens')
      return new Promise((resolve) => {
        concluirHistorico = resolve;
      });
    return resposta(registro);
  });
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Exemplo: Alto risco' }));
  await user.click(screen.getByRole('button', { name: 'Realizar triagem' }));
  expect(
    await screen.findByRole('rowheader', { name: registro.identificador }),
  ).toBeInTheDocument();
  concluirHistorico(resposta({ triagens: [] }));
  await waitFor(() => expect(screen.queryByText('Carregando histórico…')).not.toBeInTheDocument());
  expect(screen.getByRole('rowheader', { name: registro.identificador })).toBeInTheDocument();
});

it('preserva o registro e permite cancelar quando a exclusão falha', async () => {
  const user = userEvent.setup();
  fetch.mockResolvedValue(resposta({ triagens: [registro] }));
  render(<App />);
  await user.click(
    await screen.findByRole('button', { name: `Excluir triagem ${registro.identificador}` }),
  );
  fetch.mockRejectedValue(new TypeError('Offline'));
  const dialogo = screen.getByRole('dialog', { name: 'Excluir esta triagem?' });
  await user.click(within(dialogo).getByRole('button', { name: 'Confirmar exclusão' }));
  expect(await within(dialogo).findByRole('alert')).toHaveTextContent('Não foi possível conectar');
  expect(screen.getByRole('rowheader', { name: registro.identificador })).toBeInTheDocument();
  await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
