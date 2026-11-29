import { useState } from 'react';
import { GameState } from '../types';
import { ADVISOR_GOALS, AdvisorGoal, buildAdvice, getAdvisorSituation } from '../utils/advisor';
import { formatNumber, formatRate, formatTime } from '../utils/format';
import Modal from './Modal';

interface Props {
  state: GameState;
  onClose: () => void;
}

export default function AdvisorModal({ state, onClose }: Props) {
  const [goal, setGoal] = useState<AdvisorGoal>('general');
  const situation = getAdvisorSituation(state);
  const advice = buildAdvice(state, goal);
  const activeGoal = ADVISOR_GOALS.find((entry) => entry.id === goal) ?? ADVISOR_GOALS[0];
  const larvaPercent = Math.round(situation.larvaDrain * 100);
  const missingFate = Math.max(0, situation.nextFatePlayers - state.playersEarned);
  const fatePercent = missingFate <= 0 ? 100 : Math.min(99, Math.floor(situation.fateProgress * 100));

  const stats = [
    { label: 'Jogadores/s', value: `+${formatRate(situation.production.players)}` },
    { label: 'Ouro/s', value: `+${formatRate(situation.production.gold)}` },
    { label: 'Ideias/s', value: `+${formatRate(situation.production.inspiration)}` },
    { label: 'Dados/s', value: `+${formatRate(situation.production.dice)}` },
    { label: 'Destino/s', value: `+${formatRate(situation.production.fate)}` },
    { label: 'Construções', value: `${situation.ownedTypes} tipos · ${formatNumber(situation.totalBuildings)} un.` },
    { label: 'Conquistas', value: `${formatNumber(situation.achievements)} / ${formatNumber(situation.achievementsTotal)}` },
    { label: 'Bênçãos', value: `${situation.blessings} / ${situation.blessingsTotal}` },
    { label: 'Campanhas', value: formatNumber(situation.campaigns) },
    { label: 'Próximo Destino', value: `${fatePercent}%` },
  ];

  return (
    <Modal title="Conselheiro" icon="/icons/lute.svg" size="wide" onClose={onClose}>
      <p className="modal-lead">
        O Conselheiro lê o seu save sozinho. Sem IA: são regras fixas sobre os seus números.
        São nove objetivos — o plano geral, um recurso, construções, bênçãos ou Grimório — e
        cada um compara custo, retorno e tempo antes de recomendar.
      </p>

      <section className="stat-section advisor-situation">
        <h3>Sua situação agora</h3>
        <div className="advisor-stats">
          {stats.map((stat) => (
            <div className="advisor-stat" key={stat.label}>
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
            </div>
          ))}
        </div>
        <div className="advisor-flags">
          {situation.pest && <span className="advisor-flag warning">Goblin ativo: −10% jogadores/s</span>}
          {situation.larvae > 0 && (
            <span className="advisor-flag warning">
              {situation.larvae} larva{situation.larvae > 1 ? 's' : ''} · −{larvaPercent}% jogadores/s
            </span>
          )}
          {situation.researchReady ? (
            <span className="advisor-flag action">Pesquisa pronta: {situation.researchReady}</span>
          ) : situation.researchActive ? (
            <span className="advisor-flag">
              Pesquisa: {situation.researchActive} · {formatTime(situation.researchRemaining)}
            </span>
          ) : null}
          {situation.gardenReady > 0 && (
            <span className="advisor-flag action">
              {situation.gardenReady} trama{situation.gardenReady > 1 ? 's' : ''} pronta{situation.gardenReady > 1 ? 's' : ''}
            </span>
          )}
          {situation.blessingsAffordable > 0 && (
            <span className="advisor-flag action">
              {situation.blessingsAffordable} bênção{situation.blessingsAffordable > 1 ? 's' : ''} ao alcance
            </span>
          )}
          {situation.gardenHybrids > 0 && (
            <span className="advisor-flag action">
              {situation.gardenHybrids} cruzamento{situation.gardenHybrids > 1 ? 's' : ''} pronto{situation.gardenHybrids > 1 ? 's' : ''}
            </span>
          )}
          {situation.topBuilding && (
            <span className="advisor-flag">
              Motor: {situation.topBuilding.name} ({Math.round(situation.topBuilding.share * 100)}% dos jogadores/s)
            </span>
          )}
        </div>
      </section>

      <div className="advisor-goals" role="group" aria-label="Objetivo do conselho">
        {ADVISOR_GOALS.map((entry) => (
          <button
            type="button"
            key={entry.id}
            className={`buy-amount${entry.id === goal ? ' active' : ''}`}
            onClick={() => setGoal(entry.id)}
            title={entry.hint}
            aria-pressed={entry.id === goal}
          >
            <img src={entry.icon} alt="" className="game-icon" />
            {entry.label}
          </button>
        ))}
      </div>

      <p className="advisor-goal-hint">
        Objetivo: {activeGoal.hint.charAt(0).toLowerCase()}{activeGoal.hint.slice(1)}.
      </p>

      <div className="advisor-advice" aria-live="polite">
        {advice.map((tip) => (
          <article className={`advisor-tip ${tip.tone}`} key={tip.id}>
            <h4>{tip.title}</h4>
            <p>{tip.text}</p>
          </article>
        ))}
      </div>

      <p className="advisor-foot">
        A leitura usa o seu save atual, com os números do momento. Nada é enviado para fora do jogo.
      </p>
    </Modal>
  );
}
