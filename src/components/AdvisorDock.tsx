import { useEffect, useRef, useState } from 'react';
import { GameState } from '../types';
import { buildAdvice, getAdvisorPurchase, isAdvisorUnlocked, type AdvisorTip } from '../utils/advisor';
import { formatNumber, formatTime } from '../utils/format';

interface Props {
  state: GameState;
  onBuy: (buildingId: string) => void;
  onOpen: () => void;
}

/**
 * Painel lateral do Conselheiro: a dica mais urgente e a compra recomendada
 * ficam sempre à mão, sem precisar abrir o modal.
 */
export default function AdvisorDock({ state, onBuy, onOpen }: Props) {
  const [open, setOpen] = useState(true);
  const [tip, setTip] = useState<AdvisorTip | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const refresh = () => setTip(buildAdvice(stateRef.current, 'general')[0] ?? null);
    refresh();
    const interval = window.setInterval(refresh, 4000);
    return () => window.clearInterval(interval);
  }, []);

  if (!isAdvisorUnlocked(state)) return null;
  const purchase = getAdvisorPurchase(state);

  return (
    <aside className={`advisor-dock${open ? ' open' : ''}`} aria-label="Conselheiro">
      <button
        type="button"
        className="advisor-dock-head"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <img src="/icons/lute.svg" alt="" className="game-icon" />
        <span>Conselheiro</span>
        <span className="advisor-dock-toggle" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>

      {open ? (
        <div className="advisor-dock-body">
          {tip ? (
            <>
              <div className={`advisor-dock-title ${tip.tone}`}>{tip.title}</div>
              <p className="advisor-dock-text">{tip.text}</p>
            </>
          ) : (
            <p className="advisor-dock-text">A taverna está em ordem. Continue como está.</p>
          )}

          {purchase ? (
            <div className="advisor-dock-buy">
              <div>
                <span className="advisor-dock-label">Compra recomendada</span>
                <strong>{purchase.name}</strong>
                <span className="advisor-dock-cost">
                  {formatNumber(purchase.cost)} {purchase.resource}
                  {purchase.affordable
                    ? ` · +${formatNumber(purchase.gain)} jogadores/s`
                    : Number.isFinite(purchase.wait) ? ` · ~${formatTime(purchase.wait)}` : ''}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!purchase.affordable}
                onClick={() => onBuy(purchase.buildingId)}
              >
                {purchase.affordable ? 'Comprar' : 'Aguardar'}
              </button>
            </div>
          ) : null}

          <button type="button" className="advisor-dock-more" onClick={onOpen}>
            Ver plano completo →
          </button>
        </div>
      ) : null}
    </aside>
  );
}
