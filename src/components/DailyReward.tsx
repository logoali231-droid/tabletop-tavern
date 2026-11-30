import { GameState } from '../types';
import { DAILY_REWARDS, getDailyRewardLabel, getDailyRewardStatus } from '../utils/game';
import { formatTime } from '../utils/format';
import Modal from './Modal';

interface Props {
  state: GameState;
  onClaim: () => void;
  onClose: () => void;
}

export default function DailyReward({ state, onClaim, onClose }: Props) {
  const status = getDailyRewardStatus(state);

  return (
    <Modal title="Recompensa diária" icon="/icons/gold.svg" size="wide" onClose={onClose}>
      <p className="modal-lead">
        Um resgate por dia, no ciclo de sete. Cada dia paga um piso fixo mais alguns
        minutos da produção atual da taverna, então o prêmio cresce junto com você. Se
        ficar mais de 48h fora, a sequência recomeça — mas o dia 7 paga 1 Destino.
      </p>

      <div className="daily-grid">
        {DAILY_REWARDS.map((reward) => {
          const claimed = reward.day <= status.claimedDays;
          const current = status.canClaim && reward.day === status.cycleDay;
          return (
            <div
              key={reward.day}
              className={`daily-card${claimed ? ' claimed' : ''}${current ? ' current' : ''}`}
            >
              <span className="daily-day">Dia {reward.day}</span>
              <span className="daily-prize">{getDailyRewardLabel(state, reward.day)}</span>
              <span className="daily-state">
                {claimed ? 'Coletado' : current ? 'Disponível' : 'A caminho'}
              </span>
            </div>
          );
        })}
      </div>

      <div className="daily-actions">
        {status.canClaim ? (
          <button type="button" className="btn btn-primary" onClick={onClaim}>
            Coletar {getDailyRewardLabel(state, status.cycleDay)}
          </button>
        ) : (
          <p className="daily-wait">
            Próxima recompensa em {formatTime(status.nextInMs / 1000)}. Volte depois.
          </p>
        )}
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}
