import { useEffect, useRef, useState } from 'react';
import { GameState, ModalId, ResourceType } from '../types';
import {
  getDailyRewardStatus,
  getEquippedDie,
  getGardenSlots,
  getPlotStatus,
  getProduction,
  isDailyComplete,
  RESOURCES,
} from '../utils/game';
import { isAdvisorUnlocked } from '../utils/advisor';
import { isSystemVisible } from '../utils/unlocks';
import { formatNumber, formatRate } from '../utils/format';

interface Props {
  state: GameState;
  onOpen: (modal: ModalId) => void;
  savedAt: number;
  /** Outra aba já gravou neste mesmo save durante a sessão. */
  multiTab?: boolean;
}

const ALWAYS_VISIBLE: ResourceType[] = ['players', 'gold'];

export default function ResourceBar({ state, onOpen, savedAt, multiTab }: Props) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const choose = (modal: ModalId) => {
    setMoreOpen(false);
    onOpen(modal);
  };

  const production = getProduction(state);
  const slots = getGardenSlots(state);
  const ready = Array.from({ length: slots }, (_, index) => getPlotStatus(state, index))
    .filter((status) => status?.mature).length;
  // O selo só chama atenção quando há recompensa esperando resgate.
  const dailyReady = !state.daily.claimed && isDailyComplete(state);
  const dailyReward = getDailyRewardStatus(state);
  const savedAgo = Math.max(0, Math.round((Date.now() - savedAt) / 1000));

  return (
    <header className="topbar">
      <div className="resource-list">
        {RESOURCES.map((resource) => {
          const value = state[resource.id];
          const earned = state[`${resource.id}Earned` as keyof GameState] as number;
          const visible = ALWAYS_VISIBLE.includes(resource.id) || earned > 0 || value > 0;
          if (!visible) return null;
          return (
            <div
              className="resource"
              key={resource.id}
              role="group"
              aria-label={`${resource.label}: ${formatNumber(value)}, mais ${formatRate(production[resource.id])} por segundo`}
              title={`${resource.label}: ${formatNumber(value)} (+${formatRate(production[resource.id])}/s)`}
            >
              <img src={resource.icon} alt="" className="game-icon" />
              <div className="resource-text">
                <span className={`resource-value resource-${resource.id} res-${resource.id}`}>{formatNumber(value)}</span>
                <span className="resource-rate">
                  +{formatRate(production[resource.id])}/s
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="topbar-actions">
        {multiTab ? (
          <span
            className="autosave autosave-warn"
            title="Outra aba já gravou neste save. Jogue em uma só para uma não sobrescrever a outra."
          >
            2 abas
          </span>
        ) : (
          <span className="autosave" key={savedAt} title="O progresso é salvo automaticamente a cada 2 segundos">
            {savedAgo <= 2 ? 'salvo agora' : `salvo há ${savedAgo}s`}
          </span>
        )}
        {isSystemVisible(state, 'studio') ? (
          <button type="button" className="btn btn-ghost" onClick={() => onOpen('studio')}>
            <img src="/icons/inspiration.svg" alt="" className="game-icon" /> Ideias
          </button>
        ) : null}
        {isSystemVisible(state, 'garden') ? (
          <button type="button" className="btn btn-ghost" onClick={() => onOpen('garden')}>
            <img src="/icons/scroll.svg" alt="" className="game-icon" /> Grimório
            {ready > 0 ? <span className="btn-badge">{ready}</span> : null}
          </button>
        ) : null}
        {isSystemVisible(state, 'dice') ? (
          <button type="button" className="btn btn-ghost" onClick={() => onOpen('minigame')}>
            <img src="/icons/dice.svg" alt="" className="game-icon" /> Dados
            <span className="die-tag">{getEquippedDie(state).label}</span>
          </button>
        ) : null}
        {isSystemVisible(state, 'artifice') ? (
          <button
            type="button"
            className="icon-btn"
            onClick={() => onOpen('artifice')}
            title={`Dados de Artífice (${state.artificerDice} disponíveis)`}
            aria-label="Dados de Artífice"
          >
            <img src="/icons/artificer.svg" alt="" className="game-icon" />
            {state.artificerDice > 0 ? (
              <span className="icon-btn-badge artificer">{state.artificerDice}</span>
            ) : null}
          </button>
        ) : null}
        {isAdvisorUnlocked(state) ? (
          <button
            type="button"
            className="icon-btn advisor-btn"
            onClick={() => onOpen('advisor')}
            title="Conselheiro: o seu próximo passo"
            aria-label="Conselheiro"
          >
            <img src="/icons/lute.svg" alt="" className="game-icon" />
          </button>
        ) : null}
        <button
          type="button"
          className={`icon-btn daily-reward-btn${dailyReward.canClaim ? ' ready' : ''}`}
          onClick={() => onOpen('daily')}
          title={dailyReward.canClaim
            ? `Recompensa diária pronta: dia ${dailyReward.cycleDay}`
            : `Recompensa diária: ciclo ${dailyReward.claimedDays}/7`}
          aria-label="Recompensa diária"
        >
          <img src="/icons/gold.svg" alt="" className="game-icon" />
          {dailyReward.canClaim ? <span className="icon-btn-badge">!</span> : null}
        </button>
        <div className="more-wrap" ref={moreRef}>
          <button
            type="button"
            className="btn btn-ghost more-btn"
            onClick={() => setMoreOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            title="Prestígio, publicar, conquistas e mais"
          >
            <span className="more-dots" aria-hidden="true">⋯</span> Mais
          </button>
          {moreOpen ? (
            <div className="more-menu" role="menu">
              {isSystemVisible(state, 'prestige') ? (
                <button type="button" role="menuitem" className="more-item danger" onClick={() => choose('prestige')}>
                  <img src="/icons/fate.svg" alt="" className="game-icon" /> Prestígio
                </button>
              ) : null}
              {isSystemVisible(state, 'publish') ? (
                <button type="button" role="menuitem" className="more-item" onClick={() => choose('publish')}>
                  <img src="/icons/crown.svg" alt="" className="game-icon" /> Publicar
                  {state.legends > 0 ? <span className="more-badge">{formatNumber(state.legends)}</span> : null}
                </button>
              ) : null}
              <button type="button" role="menuitem" className="more-item" onClick={() => choose('daily')}>
                <img src="/icons/gold.svg" alt="" className="game-icon" /> Recompensa diária
                {dailyReward.canClaim
                  ? <span className="more-badge">novo</span>
                  : <span className="more-badge">{dailyReward.claimedDays}/7</span>}
              </button>
              <button type="button" role="menuitem" className="more-item" onClick={() => choose('achievements')}>
                <img src="/icons/trophy.svg" alt="" className="game-icon" /> Conquistas
                <span className="more-badge">{state.achievements.length}</span>
              </button>
              <button type="button" role="menuitem" className="more-item" onClick={() => choose('chronicle')}>
                <img src="/icons/scroll.svg" alt="" className="game-icon" /> Crônicas
                {dailyReady ? <span className="more-badge">dia</span> : null}
              </button>
              <button type="button" role="menuitem" className="more-item" onClick={() => choose('stats')}>
                <img src="/icons/stats.svg" alt="" className="game-icon" /> Estatísticas
              </button>
              <button type="button" role="menuitem" className="more-item" onClick={() => choose('help')}>
                <span className="more-help" aria-hidden="true">?</span> Ajuda e tutorial
              </button>
              <button type="button" role="menuitem" className="more-item" onClick={() => choose('settings')}>
                <img src="/icons/gear.svg" alt="" className="game-icon" /> Opções
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
