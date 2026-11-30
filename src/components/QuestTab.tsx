import { GameState, QuestData } from '../types';

interface Props {
  state: GameState;
  quests: QuestData[];
  onClaimQuest: (id: string) => void;
}

export default function QuestTab({ state, quests, onClaimQuest }: Props) {
  return (
    <div className="quest-list">
      {quests.map((quest) => {
        const completed = state.questsCompleted.includes(quest.id);
        const ready = !completed && quest.req(state);
        return (
          <div
            key={quest.id}
            className={`quest-card${completed ? ' completed' : ''}${ready ? ' ready' : ''}`}
          >
            <img src="/icons/scroll.svg" alt="" className="game-icon" />
            <div className="quest-body">
              <div className="quest-name">{quest.name}</div>
              <div className="quest-desc">{quest.desc}</div>
              <div className="quest-reward">Recompensa: {quest.rewardDesc}</div>
            </div>
            {completed ? (
              <span className="quest-done">Concluída</span>
            ) : ready ? (
              <button type="button" className="btn btn-ghost quest-claim" onClick={() => onClaimQuest(quest.id)}>
                Coletar
              </button>
            ) : (
              <span className="quest-locked">Em andamento</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
