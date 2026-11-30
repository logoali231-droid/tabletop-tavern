import { MouseEvent, useRef, useState } from 'react';
import { GameState, ModalId } from '../types';
import {
  LARVA_PAYOUT,
  getClickValue,
  getFamiliarProgress,
  getFestival,
  getLarvaDrain,
  getLarvaStored,
  getNextFatePlayers,
  getPantheonBonus,
  getProduction,
  getResearchStatus,
  isResearchUnlocked,
  isTavernHungry,
} from '../utils/game';
import { researchData } from '../data/gameData';
import { formatNumber, formatRate, formatTime } from '../utils/format';
import { isSystemVisible } from '../utils/unlocks';

interface Props {
  state: GameState;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  onOpen: (modal: ModalId) => void;
  onPopLarva: (index: number) => void;
}

export default function ClickerArea({ state, onClick, onOpen, onPopLarva }: Props) {
  const [pulsing, setPulsing] = useState(false);
  const pulseTimer = useRef<number | null>(null);
  const production = getProduction(state);
  const clickValue = getClickValue(state);
  const familiar = getFamiliarProgress(state);
  const festival = getFestival();
  const gods = getPantheonBonus(state).gods.length;
  const research = getResearchStatus(state);
  const hungry = isTavernHungry(state);
  const showFamiliar = isSystemVisible(state, 'familiar');
  const showFestival = isSystemVisible(state, 'festival');
  const showPantheon = isSystemVisible(state, 'pantheon');
  const showResearch = isResearchUnlocked(state);
  const monthShort = new Date().toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  const missingFate = Math.max(0, getNextFatePlayers(state) - state.playersEarned);
  const fateEta = production.players > 0 ? missingFate / production.players : null;

  return (
    <section className="panel clicker">
      <h1 className="clicker-title">Tabletop Tavern</h1>
      <div className="clicker-boosts">
        {state.activeBoosts.length > 0 ? (
          state.activeBoosts.map((boost) => (
            <div className="boost-badge" key={boost.id}>
              <span className="boost-name">{boost.name}</span>
              <span className="boost-mult">
                {boost.prodMult > 1 ? `x${boost.prodMult} produção` : null}
                {boost.prodMult > 1 && boost.clickMult > 1 ? ' · ' : null}
                {boost.clickMult > 1 ? `x${boost.clickMult} clique` : null}
              </span>
              <span className="boost-time">{Math.ceil(boost.timeLeft)}s</span>
            </div>
          ))
        ) : (
          <div className="boost-badge boost-idle">Nenhum bônus ativo</div>
        )}
      </div>

      <button
        type="button"
        className={`tavern-button${pulsing ? ' pulse' : ''}`}
        onClick={(event) => {
          onClick(event);
          setPulsing(true);
          if (pulseTimer.current) window.clearTimeout(pulseTimer.current);
          pulseTimer.current = window.setTimeout(() => setPulsing(false), 180);
        }}
      >
        <img src="/icons/table.svg" alt="" className="tavern-button-icon" />
        <span className="tavern-button-label">Hospedar Sessão</span>
        <span className="tavern-button-sub">+{formatNumber(clickValue)} jogadores</span>
      </button>

      {hungry ? (
        <div className={`larva-den${state.larvae.length === 0 ? ' empty' : ''}`}>
          <div className="larva-den-head">
            <img src="/icons/larva.svg" alt="" className="larva-den-icon" />
            <span className="larva-den-title">A Taverna Insaciável</span>
            <span className="larva-den-drain">
              {state.larvae.length > 0
                ? `−${Math.round(getLarvaDrain(state) * 100)}% jogadores`
                : 'nenhuma larva'}
            </span>
          </div>
          <div className="larva-row">
            {state.larvae.map((larva, index) => (
              <button
                type="button"
                className="larva"
                key={`${larva.spawnedAt}-${index}`}
                onClick={() => onPopLarva(index)}
                title={`Estourar: +${formatNumber(larva.eaten * LARVA_PAYOUT)} jogadores`}
                aria-label={`Estourar larva com ${formatNumber(larva.eaten * LARVA_PAYOUT)} jogadores`}
              >
                <img src="/icons/larva.svg" alt="" />
                <span className="larva-eaten">{formatNumber(larva.eaten)}</span>
              </button>
            ))}
            {state.larvae.length === 0 ? (
              <span className="larva-hint">
                Elas vão grudando com o tempo e sugam parte dos jogadores. Estoure para receber o que guardaram.
              </span>
            ) : (
              <span className="larva-hint">
                {formatNumber(getLarvaStored(state))} guardados · clique para estourar (+10%)
              </span>
            )}
          </div>
        </div>
      ) : null}

      {showFamiliar || showFestival || showPantheon || showResearch ? (
      <div className="world-strip">
        {showFamiliar ? (
          <button
            type="button"
            className="world-chip"
            onClick={() => onOpen('familiar')}
            title="Familiar: XP e auras"
          >
            <img src="/icons/lute.svg" alt="" className="game-icon" />
            <span className="world-chip-label">Familiar</span>
            <span className="world-chip-value">Nv {familiar.level}</span>
          </button>
        ) : null}
        {showFestival ? (
          <button
            type="button"
            className="world-chip"
            onClick={() => onOpen('festival')}
            title={festival.name}
          >
            <img src={festival.icon} alt="" className="game-icon" />
            <span className="world-chip-label">Festival</span>
            <span className="world-chip-value">{monthShort}</span>
          </button>
        ) : null}
        {showPantheon ? (
          <button
            type="button"
            className="world-chip"
            onClick={() => onOpen('pantheon')}
            title="Panteão dos Deuses: dois assentos"
          >
            <img src="/icons/fate.svg" alt="" className="game-icon" />
            <span className="world-chip-label">Panteão</span>
            <span className="world-chip-value">{gods}/2</span>
          </button>
        ) : null}
        {showResearch ? (
          <button
            type="button"
            className="world-chip"
            onClick={() => onOpen('research')}
            title="Centro de Pesquisa"
          >
            <img src="/icons/scroll.svg" alt="" className="game-icon" />
            <span className="world-chip-label">Pesquisa</span>
            <span className="world-chip-value">
              {research.active
                ? `${Math.round(research.progress)}%`
                : `${state.research.done.length}/${researchData.length}`}
            </span>
          </button>
        ) : null}
      </div>
      ) : null}

      <div className="clicker-meta">
        <div className="meta-item">
          <span className="meta-label">Sessões jogadas</span>
          <span className="meta-value">{formatNumber(state.clicks)}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Jogadores por segundo</span>
          <span className="meta-value">+{formatRate(production.players)}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Fama das conquistas</span>
          <span className="meta-value">+{(state.achievements.length * 2)}%</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Próximo Destino</span>
          <span className="meta-value">
            {missingFate <= 0
              ? 'pronto'
              : fateEta !== null ? `~${formatTime(fateEta)}` : formatNumber(missingFate)}
          </span>
        </div>
      </div>
    </section>
  );
}
