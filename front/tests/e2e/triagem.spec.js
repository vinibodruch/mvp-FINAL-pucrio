import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let criadas;

test.beforeEach(async ({ page }) => {
  criadas = [];
  page.on('response', async (resposta) => {
    if (
      resposta.request().method() === 'POST' &&
      resposta.url().endsWith('/triagem') &&
      resposta.ok()
    ) {
      criadas.push((await resposta.json()).identificador);
    }
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Nova triagem' })).toBeVisible();
});

test.afterEach(async ({ request }) => {
  for (const identificador of criadas) {
    await request.delete(`/triagem?${new URLSearchParams({ identificador })}`);
  }
});

async function classificar(page, risco) {
  await page.getByRole('button', { name: `Exemplo: ${risco} risco`, exact: true }).click();
  const identificador = await page.getByLabel('Identificador pseudonimizado').inputValue();
  await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
  const resultado = page.getByRole('region', { name: 'Resultado da triagem' });
  await expect(
    resultado.getByRole('heading', { name: `${risco} Risco`, exact: true }),
  ).toBeVisible();
  return identificador;
}

test('classifica os três exemplos, persiste ao recarregar e não tem erros de JavaScript', async ({
  page,
}) => {
  const erros = [];
  page.on('pageerror', (erro) => erros.push(erro.message));
  for (const risco of ['Baixo', 'Médio', 'Alto']) {
    const identificador = await classificar(page, risco);
    await expect(page.getByRole('rowheader', { name: identificador, exact: true })).toBeVisible();
  }
  await page.reload();
  for (const identificador of criadas) {
    await expect(page.getByRole('rowheader', { name: identificador, exact: true })).toBeVisible();
  }
  expect(erros).toEqual([]);
});

test('valida os campos e mantém os dados quando o identificador é duplicado', async ({ page }) => {
  await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
  await expect(page.getByLabel('Identificador pseudonimizado')).toBeFocused();
  await expect(page.getByLabel('Idade (anos)', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await classificar(page, 'Alto');
  await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Já existe uma triagem');
  await expect(page.getByLabel('Glicemia (mg/dL)', { exact: true })).toHaveValue('270');
  await page.getByLabel('Pressão diastólica (mmHg)', { exact: true }).fill('130');
  await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
  await expect(
    page.getByText('A pressão diastólica deve ser menor que a sistólica.'),
  ).toBeVisible();
});

test('mostra os alertas de empate e de valores fora da faixa do dataset', async ({ page }) => {
  await page.getByRole('button', { name: 'Exemplo: Alto risco', exact: true }).click();
  for (const [rotulo, valor] of [
    ['Idade (anos)', '50'],
    ['Pressão sistólica (mmHg)', '120'],
    ['Pressão diastólica (mmHg)', '90'],
    ['Glicemia (mg/dL)', '88'],
    ['Temperatura (°C)', '36'],
    ['Frequência cardíaca (bpm)', '88'],
  ]) {
    await page.getByLabel(rotulo, { exact: true }).fill(valor);
  }
  await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
  const resultado = page.getByRole('region', { name: 'Resultado da triagem' });
  await expect(resultado.getByRole('heading', { name: 'Alto Risco', exact: true })).toBeVisible();
  await expect(resultado.getByRole('listitem')).toHaveCount(4);
  await expect(resultado.getByText(/Empate entre classes/)).toBeVisible();
});

test('exclui somente após confirmação e preserva o foco de teclado', async ({ page }) => {
  const identificador = await classificar(page, 'Baixo');
  const excluir = page.getByRole('button', {
    name: `Excluir triagem ${identificador}`,
    exact: true,
  });
  await excluir.click();
  const dialogo = page.getByRole('dialog', { name: 'Excluir esta triagem?' });
  await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialogo).not.toBeVisible();
  await expect(excluir).toBeFocused();
  await excluir.click();
  await dialogo.getByRole('button', { name: 'Confirmar exclusão' }).click();
  await expect(page.getByRole('rowheader', { name: identificador, exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Histórico de triagens/ })).toBeFocused();
  await expect(page.getByText('Aguardando a primeira triagem')).toBeVisible();
});

test('permite recuperar o histórico após falha de rede', async ({ page }) => {
  await page.route('**/triagens', (rota) => rota.abort());
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Não foi possível conectar');
  await page.unroute('**/triagens');
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('é acessível nos estados inicial, resultado e diálogo', async ({ page }) => {
  async function auditar() {
    const resultado = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(resultado.violations).toEqual([]);
  }
  await auditar();
  const identificador = await classificar(page, 'Alto');
  await auditar();
  await page.getByRole('button', { name: `Excluir triagem ${identificador}`, exact: true }).click();
  await auditar();
});

test('não transborda a página em tela de 320px e respeita movimento reduzido', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await classificar(page, 'Alto');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page.getByRole('button', { name: 'Realizar triagem', exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => getComputedStyle(document.querySelector('.button')).transitionDuration,
    ),
  ).toBe('0s');
});

test('abre a documentação da API em outra aba', async ({ page }) => {
  const novaAba = page.waitForEvent('popup');
  await page.getByRole('link', { name: /Documentação da API/ }).click();
  const docs = await novaAba;
  await expect(docs).toHaveURL(/\/openapi\/swagger/);
  await expect(
    docs.getByText('API de Triagem de Risco na Saúde Materna', { exact: false }).first(),
  ).toBeVisible();
  await docs.close();
});

test('permite completar a triagem usando apenas o teclado', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Exemplo: Alto risco', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Realizar triagem', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    page
      .getByRole('region', { name: 'Resultado da triagem' })
      .getByRole('heading', { name: 'Alto Risco', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Resultado da triagem' })).toBeFocused();
});

test('mostra carregamento e preserva o formulário após falha de envio', async ({ page }) => {
  let liberar;
  const espera = new Promise((resolve) => {
    liberar = resolve;
  });
  await page.route('**/triagem', async (rota) => {
    await espera;
    await rota.continue();
  });
  await page.getByRole('button', { name: 'Exemplo: Alto risco', exact: true }).click();
  await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Classificando…', exact: true })).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Exemplo: Alto risco', exact: true }),
  ).toBeDisabled();
  liberar();
  await expect(
    page
      .getByRole('region', { name: 'Resultado da triagem' })
      .getByRole('heading', { name: 'Alto Risco', exact: true }),
  ).toBeVisible();
  await page.unroute('**/triagem');
  await page.route('**/triagem', (rota) => rota.abort());
  await page.getByRole('button', { name: 'Exemplo: Médio risco', exact: true }).click();
  const identificador = await page.getByLabel('Identificador pseudonimizado').inputValue();
  await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível conectar');
  await expect(page.getByLabel('Identificador pseudonimizado')).toHaveValue(identificador);
  await expect(page.getByRole('button', { name: 'Realizar triagem', exact: true })).toBeEnabled();
});
