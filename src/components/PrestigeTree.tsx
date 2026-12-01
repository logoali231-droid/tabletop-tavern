import { GameState } from '../types';
import { prestigeUpgradesData } from '../data/gameData';
import {
  CAMPAIGN_RULES,
  RULE_BONUS_CAP,
  getCampaignRule,
  getFateGain,
  getLegendFateBonus,
  getLegendProdBonus,
  getNextFatePlayers,
  getRuleFateBonus,
  getRuleProdBonus,
} from '../utils/game';
import { formatNumber } from '../utils/format';
import Modal from './Modal';

interface Props {
  state: GameState;
  onBuyPrestige: (id: string, cost: number) => void;
  onPrestige: () => void;
  onOpenPublish: () => void;
  onChooseRule: (ruleId: string | null) => void;
  onClose: () => void;
}

interface Group {
  name: string;
  blessings: typeof prestigeUpgradesData;
}

export default function PrestigeTree({
  state,
  onBuyPrestige,
  onPrestige,
  onOpenPublish,
  onChooseRule,
  onClose,
}: Props) {
  const gain = getFateGain(state);
  const canPrestige = gain >= 1;
  const missingForNext = Math.max(0, getNextFatePlayers(state) - state.playersEarned);
  const legendBonus = Math.round((getLegendProdBonus(state) - 1) * 100);
  const ruleProd = Math.round((getRuleProdBonus(state) - 1) * 100);
  const ruleFate = Math.round((getRuleFateBonus(state) - 1) * 100);
  const activeRule = getCampaignRule(state.activeRule);
  const bought = state.prestigeUpgradesBought.length;

  const groups: Group[] = [];
  for (const blessing of prestigeUpgradesData) {
    let group = groups.find((entry) => entry.name === blessing.group);
    if (!group) {
      group = { name: blessing.group, blessings: [] };
      groups.push(group);
    }
    group.blessings.push(blessing);
  }

  return (
    <Modal title="Árvore de Prestígio" icon="/icons/fate.svg" size="wide" onClose={onClose}>
      <div className="prestige-summary">
        <div className="prestige-block">
          <span className="prestige-label">Campanhas concluídas</span>
          <strong className="prestige-big">{state.campaigns}</strong>
          <span className="prestige-note">
            Multiplicador permanente: x{state.campaignMultiplier.toFixed(1)}
          </span>
        </div>
        <div className="prestige-block">
          <span className="prestige-label">Destino disponível</span>
          <strong className="prestige-big fate">{formatNumber(state.fate)}</strong>
          <span className="prestige-note">Ganhe Destino ao reiniciar a campanha.</span>
        </div>
        <div className="prestige-block">
          <span className="prestige-label">Bênçãos compradas</span>
          <strong className="prestige-big">{bought}/{prestigeUpgradesData.length}</strong>
          <span className="prestige-note">Cada bênção muda uma regra do jogo.</span>
        </div>
        <div className="prestige-block prestige-reset">
          <span className="prestige-label">Próxima campanha rende</span>
          <strong className="prestige-big fate">+{formatNumber(gain)} Destino</strong>
          <button
            type="button"
            className="btn btn-danger"
            disabled={!canPrestige}
            onClick={onPrestige}
          >
            Resetar Campanha
          </button>
          <span className="prestige-note">
            {canPrestige
              ? 'Você perde jogadores, ouro, construções e melhorias. Conquistas, bênçãos, tramas e Destino ficam.'
              : `Faltam ${formatNumber(missingForNext)} jogadores nesta campanha para o próximo Destino.`}
          </span>
        </div>
        <div className="prestige-block">
          <span className="prestige-label">Editora · Publicar</span>
          <strong className="prestige-big">{formatNumber(state.legends)}</strong>
          <span className="prestige-note">
            Lendas (+{legendBonus}% produção e +{Math.round((getLegendFateBonus(state) - 1) * 100)}%
            Destino). A segunda camada de prestígio transforma a saga inteira em uma Lenda permanente.
          </span>
          <button type="button" className="btn btn-ghost" onClick={onOpenPublish}>
            Publicar a Campanha
          </button>
        </div>
      </div>

      <section className="prestige-group">
        <h3 className="prestige-heading">Campanha com regra</h3>
        <p className="blessing-desc">
          Uma restrição voluntária para a próxima campanha, paga com bônus permanente a cada
          conclusão. Hoje: {activeRule ? <strong>{activeRule.name}</strong> : 'campanha livre'}
          {ruleProd > 0 || ruleFate > 0
            ? ` · bônus acumulado +${ruleProd}% produção${ruleFate > 0 ? ` e +${ruleFate}% Destino` : ''}.`
            : '.'}
        </p>
        <div className="prestige-grid">
          <div className={`blessing${state.pendingRule === null ? ' bought' : ''}`}>
            <div className="blessing-head">
              <img src="/icons/lute.svg" alt="" className="blessing-icon" />
              <h4>Campanha livre</h4>
            </div>
            <p className="blessing-desc">Sem restrições e sem bônus extra. É o padrão.</p>
            <div className="blessing-foot">
              <span className="blessing-cost">
                {state.activeRule === null ? 'Nesta campanha' : 'Próxima'}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={state.pendingRule === null}
                onClick={() => onChooseRule(null)}
              >
                {state.pendingRule === null ? 'Escolhida' : 'Escolher'}
              </button>
            </div>
          </div>
          {CAMPAIGN_RULES.map((rule) => {
            const completions = Math.min(RULE_BONUS_CAP, state.ruleCampaigns[rule.id] ?? 0);
            const pending = state.pendingRule === rule.id;
            return (
              <div key={rule.id} className={`blessing${pending ? ' bought' : ''}`}>
                <div className="blessing-head">
                  <img src={rule.icon} alt="" className="blessing-icon" />
                  <h4>{rule.name}</h4>
                </div>
                <p className="blessing-desc">{rule.desc}</p>
                <p className="blessing-req">
                  {rule.restriction} · +{Math.round(rule.prodBonus * 100)}% produção
                  {rule.fateBonus > 0 ? ` e +${Math.round(rule.fateBonus * 100)}% Destino` : ''} por campanha
                </p>
                <div className="blessing-foot">
                  <span className="blessing-cost">
                    {completions}/{RULE_BONUS_CAP} concluídas
                    {state.activeRule === rule.id ? ' · atual' : pending ? ' · próxima' : ''}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={pending}
                    onClick={() => onChooseRule(rule.id)}
                  >
                    {pending ? 'Escolhida' : 'Escolher'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="blessing-desc">
          A escolha vale a partir do próximo reset; o bônus é pago quando a campanha termina com a regra.
        </p>
      </section>

      {groups.map((group) => (
        <section className="prestige-group" key={group.name}>
          <h3 className="prestige-heading">{group.name}</h3>
          <div className="prestige-grid">
            {group.blessings.map((blessing) => {
              const owned = state.prestigeUpgradesBought.includes(blessing.id);
              const available = blessing.req(state);
              const canBuy = available && !owned && state.fate >= blessing.cost;
              return (
                <div
                  key={blessing.id}
                  className={`blessing${owned ? ' bought' : ''}${available ? '' : ' locked'}`}
                >
                  <div className="blessing-head">
                    <img src={blessing.icon} alt="" className="blessing-icon" />
                    <h4>{blessing.name}</h4>
                  </div>
                  <p className="blessing-desc">{blessing.desc}</p>
                  {!available && blessing.reqHint ? (
                    <p className="blessing-req">{blessing.reqHint}</p>
                  ) : null}
                  <div className="blessing-foot">
                    <span className="blessing-cost">{blessing.cost} Destino</span>
                    {owned ? (
                      <span className="blessing-owned">Comprada</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!canBuy}
                        onClick={() => onBuyPrestige(blessing.id, blessing.cost)}
                      >
                        {available ? 'Comprar' : 'Bloqueada'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </Modal>
  );
}
