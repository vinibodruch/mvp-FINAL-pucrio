import { useEffect, useRef } from 'react';
import { formatarNumero } from '../domain.js';
import Icon from './Icon.jsx';

export default function History({
  triagens,
  carregando,
  erro,
  onRefresh,
  selecionada,
  onSelect,
  onCancel,
  onDelete,
  excluindo,
  erroExclusao,
  tituloRef,
}) {
  const dialog = useRef(null);
  const cancelar = useRef(null);
  useEffect(() => {
    if (selecionada && !dialog.current.open) {
      dialog.current.showModal();
      cancelar.current.focus();
    } else if (!selecionada && dialog.current.open) {
      dialog.current.close();
    }
  }, [selecionada]);

  return (
    <section className="panel history-panel" aria-labelledby="history-title">
      <div className="history-heading">
        <div className="section-heading">
          <span className="section-number">
            <Icon nome="history" />
          </span>
          <div>
            <h2 id="history-title" ref={tituloRef} tabIndex={-1}>
              Histórico de triagens{' '}
              <span className="count-badge" aria-label={`${triagens.length} registros`}>
                {triagens.length}
              </span>
            </h2>
            <p>Registros locais, do mais recente ao mais antigo.</p>
          </div>
        </div>
        <button
          type="button"
          className="button button-quiet"
          onClick={onRefresh}
          disabled={carregando || excluindo}
        >
          <Icon nome="refresh" />
          Atualizar
        </button>
      </div>
      {erro && (
        <p className="error-message" role="alert">
          {erro} Use Atualizar para tentar novamente.
        </p>
      )}
      <div aria-busy={carregando}>
        {carregando && (
          <p className="loading-message" role="status">
            <span className="spinner" />
            Carregando histórico…
          </p>
        )}
        {!carregando && !erro && triagens.length === 0 && (
          <div className="history-empty">
            <span className="empty-small">
              <Icon nome="history" />
            </span>
            <div>
              <h3>Nenhuma triagem registrada</h3>
              <p>As classificações realizadas aparecerão aqui.</p>
            </div>
          </div>
        )}
        {triagens.length > 0 && (
          <div
            className="table-scroll"
            role="region"
            aria-label="Tabela de triagens, com rolagem horizontal em telas pequenas"
            tabIndex={0}
          >
            <table>
              <caption className="sr-only">
                Triagens registradas com dados informados e risco estimado
              </caption>
              <thead>
                <tr>
                  {[
                    'Identificador',
                    'Idade',
                    'PA (mmHg)',
                    'Glicemia (mg/dL)',
                    'Temp. (°C)',
                    'FC (bpm)',
                    'Risco',
                    'Ações',
                  ].map((texto) => (
                    <th scope="col" key={texto}>
                      {texto}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {triagens.map((triagem) => (
                  <tr key={triagem.id}>
                    <th scope="row" className="identifier-cell">
                      {triagem.identificador}
                    </th>
                    <td>{triagem.idade}</td>
                    <td>
                      {triagem.pressao_sistolica}/{triagem.pressao_diastolica}
                    </td>
                    <td>{formatarNumero(triagem.glicemia_mgdl, 1)}</td>
                    <td>{formatarNumero(triagem.temperatura_c, 1)}</td>
                    <td>{triagem.freq_cardiaca}</td>
                    <td>
                      <span className={`risk-badge risk-${triagem.risco_codigo}`}>
                        <span className="risk-dot" />
                        {triagem.risco_label}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="delete-button"
                        aria-label={`Excluir triagem ${triagem.identificador}`}
                        onClick={() => onSelect(triagem)}
                        disabled={excluindo}
                      >
                        <Icon nome="trash" />
                        <span>Excluir</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="history-footnote">
        <Icon nome="shield" />O histórico guarda a classe final. Confiança e alertas ficam apenas no
        resultado recém-gerado.
      </p>
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
        onCancel={(evento) => {
          evento.preventDefault();
          if (!excluindo) onCancel();
        }}
      >
        <div className="dialog-content">
          <span className="dialog-icon">
            <Icon nome="trash" />
          </span>
          <h2 id="delete-title">Excluir esta triagem?</h2>
          <p id="delete-description">
            O registro <strong>{selecionada?.identificador}</strong> será removido do histórico.
            Esta ação não pode ser desfeita.
          </p>
          {erroExclusao && (
            <p role="alert" className="error-message">
              {erroExclusao}
            </p>
          )}
          <div className="dialog-actions">
            <button
              ref={cancelar}
              type="button"
              className="button button-secondary"
              onClick={onCancel}
              disabled={excluindo}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={onDelete}
              disabled={excluindo}
            >
              {excluindo ? 'Excluindo…' : 'Confirmar exclusão'}
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
