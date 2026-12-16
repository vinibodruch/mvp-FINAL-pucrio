import { describe, expect, it } from 'vitest';
import {
  CAMPOS,
  EXEMPLOS,
  formularioVazio,
  preencherExemplo,
  prepararPayload,
  validarFormulario,
} from './domain.js';

const valido = () => ({ identificador: 'GEST-001', ...EXEMPLOS.alto });

describe('Dados da triagem', () => {
  it.each(['baixo', 'medio', 'alto'])('valida o exemplo %s e gera códigos distintos', (chave) => {
    const primeiro = preencherExemplo(chave);
    expect(validarFormulario(primeiro)).toEqual({});
    expect(primeiro.identificador).not.toBe(preencherExemplo(chave).identificador);
  });
  it('exige todos os sete campos', () => {
    expect(Object.keys(validarFormulario(formularioVazio()))).toHaveLength(7);
  });
  it.each(CAMPOS)('rejeita valores fora da faixa de $nome', (campo) => {
    expect(
      validarFormulario({ ...valido(), [campo.nome]: campo.min - 1 })[campo.nome],
    ).toBeTruthy();
    expect(
      validarFormulario({ ...valido(), [campo.nome]: campo.max + 1 })[campo.nome],
    ).toBeTruthy();
  });
  it('rejeita valores não finitos e campos vazios', () => {
    expect(validarFormulario({ ...valido(), temperatura_c: Infinity }).temperatura_c).toBeTruthy();
    expect(validarFormulario({ ...valido(), idade: ' ' }).idade).toBeTruthy();
  });
  it('rejeita HTML no identificador sem transformar em marcação', () => {
    expect(
      validarFormulario({ ...valido(), identificador: '<script>' }).identificador,
    ).toBeTruthy();
  });
  it('rejeita diastólica maior ou igual à sistólica', () => {
    expect(
      validarFormulario({ ...valido(), pressao_diastolica: 130 }).pressao_diastolica,
    ).toBeTruthy();
  });
  it('valida inteiros e a precisão dos decimais', () => {
    expect(validarFormulario({ ...valido(), idade: 25.5 }).idade).toBeTruthy();
    expect(validarFormulario({ ...valido(), temperatura_c: 36.75 }).temperatura_c).toBeTruthy();
    expect(validarFormulario({ ...valido(), temperatura_c: 36.7 })).toEqual({});
  });
  it('envia números e identificador sem espaços, preservando unidades brasileiras', () => {
    const payload = prepararPayload({
      ...valido(),
      identificador: ' GEST-001 ',
      temperatura_c: '36.7',
    });
    expect(payload.identificador).toBe('GEST-001');
    expect(payload.temperatura_c).toBe(36.7);
    expect(payload.glicemia_mgdl).toBe(270);
  });
});
