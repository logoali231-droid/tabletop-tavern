import { useState } from 'react';
import { GameState } from '../types';
import Modal from './Modal';

interface Props {
  state: GameState;
  saveText: string;
  cloudStatus: string;
  cloudUrl?: string;
  cloudConflict?: boolean;
  onResolveCloudConflict?: (choice: 'cloud' | 'local') => void;
  onToggleSound: () => void;
  onImport: (raw: string) => string | null;
  onImportUrl: (url: string) => Promise<string | null>;
  onConnectCloud: () => Promise<string | null>;
  onDisconnectCloud: () => void;
  onReset: () => void;
  onClose: () => void;
}

export default function SettingsModal({
  state,
  saveText,
  cloudStatus,
  cloudUrl,
  cloudConflict,
  onResolveCloudConflict,
  onToggleSound,
  onImport,
  onImportUrl,
  onConnectCloud,
  onDisconnectCloud,
  onReset,
  onClose,
}: Props) {
  const [importText, setImportText] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [urlCopied, setUrlCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const copySave = async () => {
    try {
      await navigator.clipboard.writeText(saveText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      setError('');
    } catch {
      setError('Não foi possível copiar. Selecione o texto manualmente.');
    }
  };

  const downloadSave = () => {
    const blob = new Blob([saveText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tabletop-tavern-save.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const doImport = () => {
    const problem = onImport(importText.trim());
    if (problem) setError(problem);
  };

  const doImportUrl = async () => {
    setBusy(true);
    setError('');
    const problem = await onImportUrl(importUrl.trim());
    setBusy(false);
    if (problem) setError(problem);
  };

  const doConnect = async () => {
    setBusy(true);
    setError('');
    const problem = await onConnectCloud();
    setBusy(false);
    if (problem) setError(problem);
  };

  const copyCloudUrl = async () => {
    if (!cloudUrl) return;
    try {
      await navigator.clipboard.writeText(cloudUrl);
      setUrlCopied(true);
      window.setTimeout(() => setUrlCopied(false), 2000);
    } catch {
      setError('Não foi possível copiar. Selecione a URL manualmente.');
    }
  };

  return (
    <Modal title="Opções" icon="/icons/gear.svg" onClose={onClose}>
      <div className="settings">
        <div className="setting-row">
          <div>
            <div className="setting-name">Sons</div>
            <div className="setting-desc">Efeitos sonoros de cliques, compras e eventos.</div>
          </div>
          <button
            type="button"
            className={`switch${state.soundOn ? ' on' : ''}`}
            onClick={onToggleSound}
            aria-pressed={state.soundOn}
            aria-label="Alternar sons"
          >
            <span className="switch-knob" />
          </button>
        </div>

        <div className="setting-block">
          <h3>Exportar save</h3>
          <p className="setting-desc">
            Copie o texto abaixo ou baixe o arquivo para guardar sua taverna em outro navegador.
          </p>
          <textarea className="save-text" readOnly value={saveText} onFocus={(event) => event.currentTarget.select()} />
          <div className="setting-actions">
            <button type="button" className="btn btn-ghost" onClick={copySave}>
              {copied ? 'Copiado!' : 'Copiar'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={downloadSave}>Baixar arquivo</button>
          </div>
        </div>

        <div className="setting-block">
          <h3>Importar save</h3>
          <p className="setting-desc">Cole um save exportado. Isso substitui o progresso atual e recarrega o jogo.</p>
          <textarea
            className="save-text"
            placeholder="Cole o save aqui..."
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
          />
          <div className="setting-actions">
            <button type="button" className="btn btn-primary" onClick={doImport} disabled={!importText.trim()}>
              Importar
            </button>
          </div>
        </div>

        <div className="setting-block">
          <h3>Importar de um link</h3>
          <p className="setting-desc">
            Cole a URL de um save hospedado (MantleDB, pastebin, gist, etc.). O jogo baixa e
            importa — útil para a primeira partida em outra máquina. Se o link for um save na
            nuvem do MantleDB, ele também vira a sua nuvem: a partir daí o jogo sincroniza
            sozinho nesse endereço.
          </p>
          <input
            type="url"
            className="save-text"
            placeholder="https://..."
            value={importUrl}
            onChange={(event) => setImportUrl(event.target.value)}
          />
          <div className="setting-actions">
            <button type="button" className="btn btn-primary" onClick={doImportUrl} disabled={!importUrl.trim() || busy}>
              {busy ? 'Baixando...' : 'Importar do link'}
            </button>
          </div>
        </div>

        <div className="setting-block">
          <h3>Save na nuvem (MantleDB)</h3>
          <p className="setting-desc">
            Sincroniza automaticamente entre máquinas, sem login e sem conta. Cria um save na
            nuvem (MantleDB, grátis) e gera um link secreto: guarde-o ou cole-o em outro
            navegador, em "Importar de um link", para continuar de onde parou e voltar a
            sincronizar. O save local é gravado a cada 2 segundos e a nuvem a cada 15.
          </p>
          {cloudConflict && onResolveCloudConflict ? (
            <div className="cloud-conflict">
              <p className="setting-desc">
                Este navegador e a nuvem mudaram desde a última sincronização. Nada será
                sobrescrito até você escolher: a nuvem foi gravada depois, mas este navegador
                tem mais tempo de jogo.
              </p>
              <div className="setting-actions">
                <button type="button" className="btn btn-primary" onClick={() => onResolveCloudConflict('local')}>
                  Manter este navegador
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => onResolveCloudConflict('cloud')}>
                  Usar o save da nuvem
                </button>
              </div>
            </div>
          ) : null}
          {cloudUrl ? (
            <>
              <input
                type="text"
                className="save-text"
                readOnly
                value={cloudUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="setting-actions">
                <button type="button" className="btn btn-ghost" onClick={copyCloudUrl}>
                  {urlCopied ? 'Copiado!' : 'Copiar link'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={onDisconnectCloud}>
                  Desconectar
                </button>
              </div>
            </>
          ) : (
            <div className="setting-actions">
              <button type="button" className="btn btn-primary" onClick={doConnect} disabled={busy}>
                {busy ? 'Criando...' : 'Criar save na nuvem'}
              </button>
            </div>
          )}
          {cloudStatus ? <p className="setting-desc">{cloudStatus}</p> : null}
        </div>

        {error ? <p className="setting-error">{error}</p> : null}

        <div className="setting-block danger">
          <h3>Reiniciar tudo</h3>
          <p className="setting-desc">
            Apaga o save, incluindo conquistas, campanhas e bênçãos. Não há como desfazer.
          </p>
          <div className="setting-actions">
            <button type="button" className="btn btn-danger" onClick={onReset}>Apagar progresso</button>
          </div>
        </div>

        <p className="settings-credit">
          Tabletop Tavern — projeto de fã altamente inspirado em <strong>Cookie Clicker</strong>
          {' '}(Orteil &amp; Dashnet), sem afiliação com os criadores.
        </p>
      </div>
    </Modal>
  );
}
