import { useRef, useState } from 'react';
import {
  CAMPOS,
  RISCOS,
  formularioVazio,
  preencherExemplo,
  prepararPayload,
  validarFormulario,
} from '../domain.js';
import Icon from './Icon.jsx';

export default function TriageForm({ onSubmit, enviando, erro, onClearError }) {
  const [dados, setDados] = useState(formularioVazio);
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState('');
  const formulario = useRef(null);

  function alterar(evento) {
    const { name, value } = evento.target;
    setDados((anteriores) => ({ ...anteriores, [name]: value }));
    setErros((anteriores) => ({ ...anteriores, [name]: undefined }));
    setAviso('');
    onClearError();
  }

  function usarExemplo(risco) {
    setDados(preencherExemplo(risco.chave));
    setErros({});
    onClearError();
    setAviso(
      `Exemplo de ${risco.rotulo.toLowerCase()} preenchido. Revise os dados e realize a triagem.`,
    );
  }

  function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    const encontrados = validarFormulario(dados);
    setErros(encontrados);
    if (Object.keys(encontrados).length) {
      formulario.current.elements.namedItem(Object.keys(encontrados)[0]).focus();
      return;
    }
    onSubmit(prepararPayload(dados));
  }

  return (
    <section className="panel form-panel" aria-labelledby="form-title">
      <div className="section-heading">
        <span className="section-number">01</span>
        <div>
          <h2 id="form-title">Nova triagem</h2>
          <p>Informe os dados para obter a classificação.</p>
        </div>
      </div>
      <form ref={formulario} onSubmit={enviar} noValidate aria-busy={enviando}>
        <fieldset disabled={enviando} className="examples">
          <legend>Experimente um exemplo</legend>
          <div className="example-buttons">
            {RISCOS.map((risco) => (
              <button
                type="button"
                key={risco.chave}
                className={`example-button risk-${risco.codigo}`}
                onClick={() => usarExemplo(risco)}
                aria-label={`Exemplo: ${risco.rotulo}`}
              >
                <span className="risk-dot" />
                {risco.rotulo}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="sr-only" role="status">
          {aviso}
        </p>
        <fieldset disabled={enviando} className="fields">
          <legend className="sr-only">Dados da triagem — todos os campos são obrigatórios</legend>
          <div className="field field-wide">
            <label htmlFor="identificador">Identificador pseudonimizado</label>
            <input
              id="identificador"
              name="identificador"
              value={dados.identificador}
              onChange={alterar}
              placeholder="Ex.: GEST-001"
              required
              minLength={2}
              maxLength={50}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(erros.identificador)}
              aria-describedby={`identificador-help${erros.identificador ? ' identificador-error' : ''}`}
            />
            <p className="field-help" id="identificador-help">
              Use apenas um código. Não informe nome ou CPF.
            </p>
            {erros.identificador && (
              <p className="field-error" id="identificador-error">
                {erros.identificador}
              </p>
            )}
          </div>
          {CAMPOS.map((campo) => (
            <div className="field" key={campo.nome}>
              <label htmlFor={campo.nome}>
                {campo.rotulo} <span className="label-unit">({campo.unidade})</span>
              </label>
              <input
                type="number"
                id={campo.nome}
                name={campo.nome}
                value={dados[campo.nome]}
                onChange={alterar}
                min={campo.min}
                max={campo.max}
                step={campo.step}
                required
                placeholder={campo.exemplo}
                inputMode={campo.step === 1 ? 'numeric' : 'decimal'}
                aria-invalid={Boolean(erros[campo.nome])}
                aria-describedby={erros[campo.nome] ? `${campo.nome}-error` : undefined}
              />
              {erros[campo.nome] && (
                <p className="field-error" id={`${campo.nome}-error`}>
                  {erros[campo.nome]}
                </p>
              )}
            </div>
          ))}
        </fieldset>
        <p className="conversion-note">
          <Icon nome="info" />
          Glicemia e temperatura são convertidas para as unidades do modelo no back-end.
        </p>
        {erro && (
          <p className="error-message" role="alert">
            {erro}
          </p>
        )}
        <button className="button button-primary submit-button" type="submit" disabled={enviando}>
          {enviando ? (
            <>
              <span className="spinner" />
              Classificando…
            </>
          ) : (
            <>
              Realizar triagem
              <Icon nome="arrow" />
            </>
          )}
        </button>
        <p className="form-footnote">Todos os campos são obrigatórios.</p>
      </form>
    </section>
  );
}
