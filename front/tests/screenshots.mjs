import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:8765';
const pasta = fileURLToPath(new URL('../../docs/img/', import.meta.url));
await mkdir(pasta, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 1050 },
  locale: 'pt-BR',
  reducedMotion: 'reduce',
});
const page = await context.newPage();
const criadas = [];
try {
  await page.goto(baseURL);
  await page.getByRole('heading', { name: 'Nova triagem' }).waitFor();
  for (const risco of ['Baixo', 'Médio', 'Alto']) {
    await page.getByRole('button', { name: `Exemplo: ${risco} risco`, exact: true }).click();
    // Registros próprios da captura; não sobrescreva o histórico existente.
    const identificador = `DEMO-${risco === 'Médio' ? 'MEDIO' : risco.toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    await page.getByLabel('Identificador pseudonimizado').fill(identificador);
    await page.getByRole('button', { name: 'Realizar triagem', exact: true }).click();
    await page
      .getByRole('region', { name: 'Resultado da triagem' })
      .getByRole('heading', { name: `${risco} Risco`, exact: true })
      .waitFor();
    criadas.push(identificador);
  }
  await page
    .getByRole('heading', { name: 'Triagem de risco na saúde materna', exact: true })
    .click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${pasta}/interface.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${pasta}/interface-mobile.png`, fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${baseURL}/docs`);
  await page
    .getByText('API de Triagem de Risco na Saúde Materna', { exact: false })
    .first()
    .waitFor();
  await page.screenshot({ path: `${pasta}/swagger.png`, fullPage: true });
  console.log('Capturas salvas em docs/img/ (desktop, mobile e Swagger).');
} finally {
  for (const identificador of criadas) {
    await context.request.delete(`${baseURL}/triagem?identificador=${identificador}`);
  }
  await browser.close();
}
