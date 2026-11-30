import { useEffect, useRef, useState } from 'react';
import { GameState } from '../types';
import { dailyProgress, getDailyChallenge, isDailyComplete } from '../utils/game';
import Modal from './Modal';
import { formatNumber, formatTime } from '../utils/format';
import { achievementsData } from '../data/gameData';

interface RecentEvent {
  id: number;
  at: number;
  icon: string;
  text: string;
}

interface Props {
  state: GameState;
  recentEvents: RecentEvent[];
  onClaimDaily: () => void;
  onClose: () => void;
}

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;

function summary(state: GameState): string {
  return `Minha taverna: ${formatNumber(state.playersEarned)} jogadores, `
    + `${formatNumber(state.campaigns)} campanhas, ${formatNumber(state.legends)} Lendas e `
    + `${state.achievements.length} conquistas no Tabletop Tavern.`;
}

/** Cartão compartilhável desenhado em canvas: sem servidor, sem login. */
function drawCard(canvas: HTMLCanvasElement, state: GameState): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  const background = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  background.addColorStop(0, '#241608');
  background.addColorStop(1, '#140d07');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  ctx.strokeStyle = '#8a6230';
  ctx.lineWidth = 6;
  ctx.strokeRect(30, 30, CARD_WIDTH - 60, CARD_HEIGHT - 60);
  ctx.strokeStyle = '#3a2817';
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, CARD_WIDTH - 92, CARD_HEIGHT - 92);

  ctx.fillStyle = '#e9c46a';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('Tabletop Tavern', 84, 140);
  ctx.fillStyle = '#b8a184';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('A minha taverna · idle RPG de mesa', 86, 180);

  const bestBuilding = Object.entries(state.buildings)
    .sort((a, b) => b[1] - a[1])[0];

  const rows: [string, string][] = [
    ['Jogadores ganhos', formatNumber(state.playersEarned)],
    ['Campanhas', formatNumber(state.campaigns)],
    ['Lendas', formatNumber(state.legends)],
    ['Conquistas', `${state.achievements.length}/${achievementsData.length}`],
    ['Mesas ao Vivo', formatNumber(state.bossesDefeated)],
    ['Tempo de jogo', formatTime(state.playTime)],
  ];

  rows.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 86 + column * 540;
    const y = 270 + row * 86;
    ctx.fillStyle = '#8f7a5f';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(label.toUpperCase(), x, y);
    ctx.fillStyle = '#f3e2c0';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(value, x, y + 38);
  });

  ctx.fillStyle = '#8f7a5f';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(bestBuilding ? `Construção favorita: ${bestBuilding[0]}` : 'Uma taverna recém-aberta', 86, 540);
  ctx.fillText('tabletop-tavern', CARD_WIDTH - 300, 540);
}

export default function ChronicleModal({ state, recentEvents, onClaimDaily, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [notice, setNotice] = useState('');
  const challenge = getDailyChallenge();
  const claimed = state.daily.claimed;
  const complete = isDailyComplete(state, challenge);

  // O cartão é um retrato do momento em que a tela abriu.
  useEffect(() => {
    if (canvasRef.current) drawCard(canvasRef.current, state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'tabletop-tavern.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const share = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setNotice('');
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob) {
        const file = new File([blob], 'tabletop-tavern.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Tabletop Tavern', text: summary(state) });
          return;
        }
      }
      await navigator.clipboard.writeText(`${summary(state)} ${location.origin}`);
      setNotice('Resumo copiado com o link do jogo.');
    } catch {
      setNotice('Não foi possível compartilhar. Use "Baixar cartão".');
    }
  };

  return (
    <Modal title="Crônicas" icon="/icons/scroll.svg" size="wide" onClose={onClose}>
      <section className="chronicle-section">
        <h3 className="prestige-heading">Mesa do Dia · {challenge.key}</h3>
        <p className="modal-lead">
          Um desafio sorteado pela data: as mesmas metas para todo mundo hoje, sem servidor e sem login.
          {state.dailyBestMs !== null
            ? ` Sua melhor marca: ${formatTime(state.dailyBestMs / 1000)}.`
            : ''}
        </p>
        <div className="daily-goals">
          {challenge.objectives.map((objective) => {
            const progress = Math.min(objective.target, dailyProgress(state, objective.id));
            return (
              <div className="daily-goal" key={objective.id}>
                <div className="daily-goal-top">
                  <span>{progress}/{objective.target} {objective.label}</span>
                  {progress >= objective.target ? <span className="daily-check">feito</span> : null}
                </div>
                <div className="daily-bar">
                  <span style={{ width: `${Math.min(100, (progress / objective.target) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="setting-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!complete || claimed}
            onClick={onClaimDaily}
          >
            {claimed ? 'Recompensa já resgatada' : complete ? 'Resgatar: +1 Dado de Artífice' : 'Meta do dia pendente'}
          </button>
        </div>
      </section>

      <section className="chronicle-section">
        <h3 className="prestige-heading">Aconteceu agora</h3>
        {recentEvents.length === 0 ? (
          <p className="modal-lead">
            Nada de especial nesta sessão ainda. Dados Dourados, Mesas ao Vivo e goblins aparecem aqui.
          </p>
        ) : (
          <ul className="chronicle-list recent-events">
            {recentEvents.map((entry) => (
              <li className="chronicle-entry" key={entry.id}>
                <img src={entry.icon} alt="" className="game-icon" />
                <span className="chronicle-text">{entry.text}</span>
                <span className="chronicle-date">
                  {new Date(entry.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="chronicle-section">
        <h3 className="prestige-heading">Diário da saga</h3>
        {state.chronicle.length === 0 ? (
          <p className="modal-lead">
            Nada foi escrito ainda. A primeira Mesa ao Vivo vencida, o primeiro híbrido e as campanhas
            concluídas aparecem aqui sozinhos.
          </p>
        ) : (
          <ul className="chronicle-list">
            {state.chronicle.map((entry) => (
              <li className="chronicle-entry" key={entry.id}>
                <img src={entry.icon} alt="" className="game-icon" />
                <span className="chronicle-text">{entry.text}</span>
                <span className="chronicle-date">
                  {new Date(entry.at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="chronicle-section">
        <h3 className="prestige-heading">Cartão da taverna</h3>
        <p className="modal-lead">
          Um retrato da sua saga para compartilhar. A imagem é gerada no seu navegador; nada é enviado.
        </p>
        <canvas ref={canvasRef} className="share-card" aria-label="Cartão da taverna" />
        <div className="setting-actions">
          <button type="button" className="btn btn-primary" onClick={share}>Compartilhar</button>
          <button type="button" className="btn btn-ghost" onClick={download}>Baixar cartão</button>
        </div>
        {notice ? <p className="setting-desc">{notice}</p> : null}
      </section>
    </Modal>
  );
}
