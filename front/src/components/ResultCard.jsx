import { formatarNumero } from '../domain.js';
import Icon from './Icon.jsx';

export default function ResultCard({ resultado, enviando, tituloRef }) {
  return (
    <section className="panel result-panel" aria-labelledby="result-title" aria-busy={enviando}>
      <div className="section-heading">
        <span className="section-number">02</span>
        <div>
          <h2 id="result-title" tabIndex={-1} ref={tituloRef}>
            Resultado da triagem
          </h2>
          <p>Classificação gerada pelo modelo.</p>
        </div>
      </div>
      {resultado ? (
        <>
          <div className={`result-highlight risk-${resultado.risco_codigo}`}>
            <span className="result-symbol">
              <Icon nome="pulse" />
            </span>
            <p className="eyebrow">RISCO ESTIMADO</p>
            <h3>{resultado.risco_label}</h3>
            <p className="result-id">{resultado.identificador}</p>
          </div>
          <dl className="result-details">
            <div>
              <dt>Confiança do modelo</dt>
              <dd>
                {resultado.confianca == null
                  ? 'Não disponível'
                  : `${formatarNumero(resultado.confianca * 100, 1)}%`}
              </dd>
            </div>
            <div>
              <dt>Glicemia enviada ao modelo</dt>
              <dd>
                {formatarNumero(resultado.glicemia_mmol)} <span>mmol/L</span>
              </dd>
            </div>
            <div>
              <dt>Temperatura enviada ao modelo</dt>
              <dd>
                {formatarNumero(resultado.temperatura_f)} <span>°F</span>
              </dd>
            </div>
          </dl>
          <p className="confidence-note">
            A confiança representa a saída do modelo, não uma probabilidade clínica calibrada.
          </p>
          {resultado.alertas?.length > 0 && (
            <div className="warning-message">
              <h3>
                <Icon nome="info" />
                Pontos de atenção
              </h3>
              <ul>
                {resultado.alertas.map((alerta) => (
                  <li key={alerta}>{alerta}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className="result-empty">
          <div className="empty-orbit">
            <Icon nome="pulse" />
          </div>
          <h3>{enviando ? 'Analisando os dados' : 'Aguardando a primeira triagem'}</h3>
          <p>
            {enviando
              ? 'O modelo está calculando a classificação.'
              : 'Preencha o formulário ou escolha um exemplo. O resultado aparecerá aqui.'}
          </p>
          <div className="risk-scale" aria-label="Classes possíveis">
            <span className="risk-0">
              <i className="risk-dot" />
              Baixo
            </span>
            <span className="risk-1">
              <i className="risk-dot" />
              Médio
            </span>
            <span className="risk-2">
              <i className="risk-dot" />
              Alto
            </span>
          </div>
        </div>
      )}
      <div className="educational-note">
        <Icon nome="shield" />
        <p>
          <strong>Apoio educacional, não diagnóstico.</strong>
          <br />
          Não substitui avaliação médica profissional.
        </p>
      </div>
    </section>
  );
}
