import { GameState } from '../types';
import { prestigeUpgradesData, researchData } from '../data/gameData';
import {
  LARVA_DRAIN,
  LARVA_MAX,
  LARVA_PAYOUT,
  RESOURCES,
  getLarvaDrain,
  getLarvaStored,
  getResearchStatus,
  hasResearchCenter,
  isTavernHungry,
} from '../utils/game';
import { formatNumber } from '../utils/format';
import Modal from './Modal';

interface Props {
  state: GameState;
  onStart: (id: string) => void;
  onClose: () => void;
}

function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function ResearchModal({ state, onStart, onClose }: Props) {
  const status = getResearchStatus(state);
  const center = hasResearchCenter(state);
  const centerCost = prestigeUpgradesData.find((entry) => entry.id === 'researchCenter')?.cost ?? 0;
  const hungry = isTavernHungry(state);
  const drain = getLarvaDrain(state);
  const stored = getLarvaStored(state);
  const doneCount = state.research.done.length;

  return (
    <Modal title="Centro de Pesquisa" icon="/icons/scroll.svg" size="wide" onClose={onClose}>
      <p className="modal-lead">
        Uma mesa de estudos no fundo da taverna. Cinco projetos em ordem, cada um com um custo
        e um tempo de verdade — o relógio corre mesmo com a aba fechada.
      </p>

      {!center ? (
        <p className="research-locked">
          O Centro de Pesquisa é uma bênção de prestígio. Compre-o na Árvore de Prestígio por{' '}
          {centerCost} Destino (7 tipos de construções + 1 Taverna) para retomar a linha.
        </p>
      ) : null}

      <div className="research-chain">
        {researchData.map((project, index) => {
          const done = state.research.done.includes(project.id);
          const active = state.research.active === project.id;
          const isNext = !done && !active && status.next?.id === project.id;
          const resource = RESOURCES.find((entry) => entry.id === project.cost.resource);
          const affordable = state[project.cost.resource] >= project.cost.amount;
          const canStart = isNext && center && affordable;

          return (
            <div
              key={project.id}
              className={`research-step${done ? ' done' : ''}${active ? ' active' : ''}${isNext ? ' next' : ''}`}
            >
              <div className="research-step-index">{done ? '✓' : String(index + 1).padStart(2, '0')}</div>
              <img src={project.icon} alt="" className="research-step-icon" />
              <div className="research-step-text">
                <h4>{project.name}</h4>
                <p className="blessing-desc">{project.desc}</p>
                <div className="research-step-meta">
                  <span className="research-cost">
                    <img src={resource?.icon ?? '/icons/gold.svg'} alt="" className="game-icon" />
                    {formatNumber(project.cost.amount)} {resource?.label ?? project.cost.resource}
                  </span>
                  <span className="research-time">{project.minutes} min</span>
                </div>
                {active ? (
                  <>
                    <div className="familiar-bar research-bar">
                      <span className="familiar-bar-fill" style={{ width: `${status.progress}%` }} />
                    </div>
                    <span className="research-step-status">
                      Pesquisando… faltam {formatClock(status.remaining)}
                    </span>
                  </>
                ) : null}
              </div>
              <div className="research-step-action">
                {done ? (
                  <span className="research-done-tag">Concluído</span>
                ) : active ? (
                  <span className="research-done-tag">Em andamento</span>
                ) : isNext ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onStart(project.id)}
                    disabled={!canStart}
                    title={!center
                      ? 'Compre o Centro de Pesquisa no prestígio.'
                      : !affordable
                        ? `Faltam ${formatNumber(project.cost.amount - state[project.cost.resource])} de ${resource?.label ?? project.cost.resource}.`
                        : undefined}
                  >
                    Pesquisar
                  </button>
                ) : (
                  <span className="research-locked-tag">Bloqueado</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {hungry ? (
        <div className="research-larvae">
          <div className="research-larvae-head">
            <img src="/icons/larva.svg" alt="" />
            <h3>A Taverna Faminta</h3>
            <span className="research-larvae-count">
              {state.larvae.length}/{LARVA_MAX} larvas
            </span>
          </div>
          <p className="festival-hint">
            As larvas sugam {Math.round(LARVA_DRAIN * 100)}% dos jogadores cada uma (multiplicativo):
            agora elas seguram {Math.round(drain * 100)}% da produção. Cada uma guarda o que come e,
            ao ser estourada, devolve tudo com {Math.round((LARVA_PAYOUT - 1) * 100)}% de juros.
          </p>
          <p className="research-larvae-stored">
            Guardado agora: <strong>{formatNumber(stored)}</strong> jogadores
            {state.larvae.length > 0 ? ` (estourar tudo rende ${formatNumber(stored * LARVA_PAYOUT)})` : ''}
          </p>
          <p className="festival-hint">
            Elas não crescem com a aba fechada e somem ao iniciar uma nova campanha. A pesquisa,
            porém, é permanente.
          </p>
        </div>
      ) : (
        <p className="research-hint">
          {doneCount === 0
            ? 'O primeiro projeto abre assim que o Centro for comprado. A linha termina em Uma Só Mente.'
            : doneCount >= researchData.length
              ? 'Linha concluída. A Taverna Faminta está solta.'
              : 'Cada projeto precisa terminar antes do próximo aparecer — como os upgrades do Grandmapocalypse.'}
        </p>
      )}
    </Modal>
  );
}
