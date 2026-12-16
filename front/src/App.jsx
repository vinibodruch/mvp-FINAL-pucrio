import { useEffect, useRef, useState } from 'react';
import { criarTriagem, excluirTriagem, listarTriagens } from './api.js';
import TriageForm from './components/TriageForm.jsx';
import ResultCard from './components/ResultCard.jsx';
import History from './components/History.jsx';
import Icon from './components/Icon.jsx';

export default function App() {
  const [triagens, setTriagens] = useState([]);
  const [resultado, setResultado] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erroHistorico, setErroHistorico] = useState('');
  const [erroTriagem, setErroTriagem] = useState('');
  const [selecionada, setSelecionada] = useState(null);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState('');
  const [aviso, setAviso] = useState('');
  const tituloResultado = useRef(null);
  const tituloHistorico = useRef(null);
  const versaoHistorico = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    atualizarHistorico(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (resultado) tituloResultado.current.focus();
  }, [resultado]);

  async function atualizarHistorico(signal) {
    const versao = ++versaoHistorico.current;
    setCarregando(true);
    setErroHistorico('');
    try {
      const registros = await listarTriagens(signal);
      if (!signal?.aborted && versao === versaoHistorico.current) setTriagens(registros);
    } catch (erro) {
      if (!signal?.aborted && versao === versaoHistorico.current) setErroHistorico(erro.message);
    } finally {
      if (!signal?.aborted && versao === versaoHistorico.current) setCarregando(false);
    }
  }

  async function realizarTriagem(dados) {
    setEnviando(true);
    setErroTriagem('');
    setAviso('Classificando os dados.');
    try {
      const nova = await criarTriagem(dados);
      ++versaoHistorico.current;
      setCarregando(false);
      setResultado(nova);
      setTriagens((registros) => [nova, ...registros]);
      setErroHistorico('');
      setAviso(`Triagem registrada: ${nova.risco_label}.`);
    } catch (erro) {
      setErroTriagem(erro.message);
      setAviso('');
    } finally {
      setEnviando(false);
    }
  }

  async function confirmarExclusao() {
    if (!selecionada || excluindo) return;
    setExcluindo(true);
    setErroExclusao('');
    try {
      await excluirTriagem(selecionada.identificador);
      ++versaoHistorico.current;
      setCarregando(false);
      setTriagens((registros) => registros.filter(({ id }) => id !== selecionada.id));
      if (resultado?.id === selecionada.id) setResultado(null);
      setSelecionada(null);
      setAviso('Triagem excluída do histórico.');
      // O botão da linha será removido; devolva o foco para um elemento estável.
      requestAnimationFrame(() => tituloHistorico.current?.focus());
    } catch (erro) {
      setErroExclusao(erro.message);
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <header className="site-header">
        <div className="header-inner">
          <a href="#conteudo" className="brand" aria-label="Materna — ir para o conteúdo">
            <span className="brand-mark">
              <Icon nome="pulse" />
            </span>
            <span>
              materna<span className="brand-subtitle">Saúde materna · MVP</span>
            </span>
          </a>
          <a className="docs-link" href="/docs" target="_blank" rel="noopener noreferrer">
            Documentação da API
            <Icon nome="external" />
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      </header>
      <main id="conteudo" className="main-content" tabIndex={-1}>
        <div className="intro">
          <div>
            <p className="eyebrow">PROTÓTIPO EDUCACIONAL</p>
            <h1>Triagem de risco na saúde materna</h1>
            <p className="intro-description">
              Seis atributos de saúde. Uma classificação de risco.
              <br className="desktop-break" /> Um fluxo simples para explorar o modelo de Machine
              Learning.
            </p>
          </div>
          <span className="intro-tag">
            <Icon nome="shield" />
            Sem nome ou CPF
          </span>
        </div>
        <p className="sr-only" role="status" aria-atomic="true">
          {aviso}
        </p>
        <div className="workspace">
          <TriageForm
            onSubmit={realizarTriagem}
            enviando={enviando}
            erro={erroTriagem}
            onClearError={() => setErroTriagem('')}
          />
          <ResultCard resultado={resultado} enviando={enviando} tituloRef={tituloResultado} />
        </div>
        <History
          triagens={triagens}
          carregando={carregando}
          erro={erroHistorico}
          onRefresh={() => atualizarHistorico()}
          selecionada={selecionada}
          onSelect={(triagem) => {
            setErroExclusao('');
            setSelecionada(triagem);
          }}
          onCancel={() => setSelecionada(null)}
          onDelete={confirmarExclusao}
          excluindo={excluindo}
          erroExclusao={erroExclusao}
          tituloRef={tituloHistorico}
        />
      </main>
      <footer className="site-footer">
        <p>Projeto acadêmico · PUC-Rio</p>
        <p>Não utilize dados pessoais reais. O modelo não passou por validação clínica.</p>
      </footer>
    </>
  );
}
