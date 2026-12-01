import { useRef, useState } from 'react';
import { BuildingData, BuyAmount, GameState, QuestData, UpgradeData } from '../types';
import { formatNumber, formatRate } from '../utils/format';
import {
  MESA_ENXUTA_TYPE_LIMIT,
  RESOURCES,
  buildingCost,
  bulkCost,
  getActiveSynergies,
  getBuildingOutput,
  getMissingSynergyBuildings,
  getProdMultiplier,
  getWeakestBuildingType,
  maxAffordable,
  sellRefund,
} from '../utils/game';
import { synergyData } from '../data/gameData';
import QuestTab from './QuestTab';

interface Props {
  state: GameState;
  buildings: BuildingData[];
  upgrades: UpgradeData[];
  quests: QuestData[];
  buyAmount: BuyAmount;
  onBuyAmountChange: (amount: BuyAmount) => void;
  onBuyBuilding: (id: string, amount: BuyAmount) => void;
  onSellBuilding: (id: string, amount: BuyAmount) => void;
  onBuyUpgrade: (id: string) => void;
  onBuyAllUpgrades: () => void;
  onClaimQuest: (id: string) => void;
}

type Mode = 'buy' | 'sell';

type Hover =
  | { kind: 'building'; id: string; x: number; y: number }
  | { kind: 'upgrade'; id: string; x: number; y: number };

const BUY_AMOUNTS: BuyAmount[] = [1, 10, 100, 'max'];

function resourceLabel(resource: string): string {
  return RESOURCES.find((entry) => entry.id === resource)?.label ?? resource;
}

function perUnitLabel(state: GameState, building: BuildingData): string {
  const buildingMult = state.buildingMultipliers[building.id] ?? 1;
  const parts = Object.entries(building.yield)
    .map(([resource, amount]) =>
      `+${formatRate((amount ?? 0) * buildingMult * getProdMultiplier(state))} ${resourceLabel(resource)}/s`);
  return parts.length > 0 ? parts.join(' · ') : 'sem produção';
}

function outputLabel(state: GameState, building: BuildingData): string {
  const output = getBuildingOutput(state, building);
  const parts = Object.entries(output)
    .filter(([, amount]) => (amount ?? 0) > 0)
    .map(([resource, amount]) => `+${formatRate(amount ?? 0)} ${resourceLabel(resource)}/s`);
  return parts.length > 0 ? parts.join(' · ') : 'sem produção';
}

/** Soma de todos os recursos por segundo que a próxima unidade adiciona. */
function unitYield(state: GameState, building: BuildingData): number {
  const buildingMult = state.buildingMultipliers[building.id] ?? 1;
  return Object.values(building.yield)
    .reduce((sum, amount) => sum + (amount ?? 0) * buildingMult * getProdMultiplier(state), 0);
}

/** Retorno por custo, normalizado por 1.000 do recurso pago. */
function returnPerCost(state: GameState, building: BuildingData): number {
  const owned = state.buildings[building.id] ?? 0;
  const cost = buildingCost(building.baseCost, owned);
  if (cost <= 0) return 0;
  return (unitYield(state, building) / cost) * 1000;
}

export default function Shop({
  state,
  buildings,
  upgrades,
  quests,
  buyAmount,
  onBuyAmountChange,
  onBuyBuilding,
  onSellBuilding,
  onBuyUpgrade,
  onBuyAllUpgrades,
  onClaimQuest,
}: Props) {
  const [tab, setTab] = useState<'buildings' | 'upgrades' | 'quests'>('buildings');
  const [mode, setMode] = useState<Mode>('buy');
  const [sort, setSort] = useState<'price' | 'roi'>('price');
  const [hover, setHover] = useState<Hover | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  // No celular não existe hover: os detalhes abrem no toque do botão ⓘ.
  const [expanded, setExpanded] = useState<string | null>(null);

  const availableUpgrades = upgrades.filter(
    (upgrade) => upgrade.req(state) && !state.upgradesBought.includes(upgrade.id),
  );
  const affordableUpgrades = availableUpgrades.filter(
    (upgrade) => state[upgrade.costRes] >= upgrade.cost,
  );
  const readyQuests = quests.filter(
    (quest) => quest.req(state) && !state.questsCompleted.includes(quest.id),
  ).length;

  const visibleBuildings: { building: BuildingData; locked: boolean }[] = [];
  let showedLocked = false;
  for (const building of buildings) {
    const unlocked = building.req(state);
    if (unlocked) {
      visibleBuildings.push({ building, locked: false });
    } else if (!showedLocked && mode === 'buy') {
      visibleBuildings.push({ building, locked: true });
      showedLocked = true;
    }
  }

  const sortedBuildings = sort === 'roi'
    ? [...visibleBuildings].sort((a, b) => {
      if (a.locked !== b.locked) return Number(a.locked) - Number(b.locked);
      return returnPerCost(state, b.building) - returnPerCost(state, a.building);
    })
    : visibleBuildings;

  const renderTooltip = () => {
    if (!hover) return null;
    const style = {
      left: Math.min(hover.x + 18, window.innerWidth - 330),
      top: Math.min(hover.y + 16, window.innerHeight - 260),
    };

    if (hover.kind === 'building') {
      const building = buildings.find((entry) => entry.id === hover.id);
      if (!building) return null;
      const owned = state.buildings[building.id] ?? 0;
      const buildingMult = state.buildingMultipliers[building.id] ?? 1;
      const perUnit = Object.entries(building.yield)
        .map(([resource, amount]) =>
          `+${formatRate((amount ?? 0) * buildingMult * getProdMultiplier(state))} ${resourceLabel(resource)}/s`)
        .join(' · ');
      return (
        <div className="tooltip" style={style}>
          <div className="tooltip-title">
            {building.name}
            <span className="tag">{owned}</span>
          </div>
          <p className="tooltip-flavor">{building.flavor}</p>
          <div className="tooltip-line">Cada unidade: {perUnit}</div>
          <div className="tooltip-line">
            Retorno: {formatRate(returnPerCost(state, building))} de produção por 1K de {resourceLabel(building.costRes)}
          </div>
          {owned > 0 ? <div className="tooltip-line">Total atual: {outputLabel(state, building)}</div> : null}
          <div className="tooltip-cost">
            Próxima: {formatNumber(buildingCost(building.baseCost, owned))} {resourceLabel(building.costRes)}
            {owned > 0 ? ` (produção x${buildingMult})` : ''}
          </div>
        </div>
      );
    }

    const upgrade = upgrades.find((entry) => entry.id === hover.id);
    if (!upgrade) return null;
    return (
      <div className="tooltip" style={style}>
        <div className="tooltip-title">{upgrade.name}</div>
        <p className="tooltip-line">{upgrade.desc}</p>
        <div className="tooltip-cost">
          {formatNumber(upgrade.cost)} {resourceLabel(upgrade.costRes)}
        </div>
      </div>
    );
  };

  const sellLabel = buyAmount === 'max' ? 'tudo' : `x${buyAmount}`;
  const activeSynergies = new Set(getActiveSynergies(state).map((synergy) => synergy.id));
  const activeTypes = Object.values(state.buildings).filter((count) => count > 0).length;
  const ruleActive = state.activeRule === 'fiveBuildings';
  const ruleAtCap = ruleActive && activeTypes >= MESA_ENXUTA_TYPE_LIMIT;
  const suggestedSale = ruleAtCap ? getWeakestBuildingType(state) : null;

  return (
    <aside
      className="panel shop"
      onTouchStart={(event) => {
        touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        const touch = event.changedTouches[0];
        if (!start || !touch) return;
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) < 60 || Math.abs(dy) > 45) return;
        const order = ['buildings', 'upgrades', 'quests'] as const;
        setTab((current) => {
          const index = order.indexOf(current) + (dx < 0 ? 1 : -1);
          return order[(index + order.length) % order.length];
        });
      }}
    >
      <div className="shop-tabs">
        <button
          type="button"
          className={`tab${tab === 'buildings' ? ' active' : ''}`}
          onClick={() => setTab('buildings')}
        >
          Construções
        </button>
        <button
          type="button"
          className={`tab${tab === 'upgrades' ? ' active' : ''}`}
          onClick={() => setTab('upgrades')}
        >
          Melhorias
          {availableUpgrades.length > 0 ? <span className="tab-count">{availableUpgrades.length}</span> : null}
        </button>
        <button
          type="button"
          className={`tab${tab === 'quests' ? ' active' : ''}`}
          onClick={() => setTab('quests')}
        >
          Missões
          {readyQuests > 0 ? <span className="tab-count">{readyQuests}</span> : null}
        </button>
      </div>

      {tab === 'buildings' ? (
        <>
          <div className="synergy-strip">
            <span className="synergy-count">
              Sinergias {activeSynergies.size}/{synergyData.length}
            </span>
            <div className="synergy-chips">
              {synergyData.map((synergy) => {
                const active = activeSynergies.has(synergy.id);
                const missing = getMissingSynergyBuildings(state, synergy)
                  .map((id) => buildings.find((building) => building.id === id)?.name ?? id);
                return (
                  <span
                    key={synergy.id}
                    className={`synergy-chip${active ? ' active' : ''}`}
                    title={active ? synergy.desc : `${synergy.name}: faltam ${missing.join(', ')}`}
                  >
                    <img src={synergy.icon} alt="" className="game-icon" />
                    {synergy.name}
                  </span>
                );
              })}
            </div>
          </div>

          {ruleActive ? (
            <div className={`rule-banner${ruleAtCap ? ' at-cap' : ''}`}>
              <strong>Mesa Enxuta</strong>
              <span>{activeTypes}/{MESA_ENXUTA_TYPE_LIMIT} tipos em uso</span>
              <span className="rule-banner-hint">
                {ruleAtCap
                  ? 'Venda um tipo inteiro para abrir espaço para outro.'
                  : 'Cada tipo novo ocupa uma vaga até o fim da campanha.'}
              </span>
              {suggestedSale ? (
                <button
                  type="button"
                  className="btn btn-ghost rule-sell"
                  onClick={() => {
                    const confirmed = window.confirm(
                      `Vender todas as ${suggestedSale.owned} unidades de ${suggestedSale.name}?\n\n`
                      + `Isso devolve ${formatNumber(suggestedSale.refund)} e abre uma vaga de tipo.`,
                    );
                    if (confirmed) onSellBuilding(suggestedSale.id, 'max');
                  }}
                >
                  Vender {suggestedSale.name} ({suggestedSale.owned})
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="shop-toolbar">
            <div className="trade-mode">
              <button
                type="button"
                className={`trade-btn${mode === 'buy' ? ' active' : ''}`}
                onClick={() => setMode('buy')}
              >
                Comprar
              </button>
              <button
                type="button"
                className={`trade-btn sell${mode === 'sell' ? ' active' : ''}`}
                onClick={() => setMode('sell')}
              >
                Vender
              </button>
            </div>
            <label className="shop-sort">
              Ordenar
              <select value={sort} onChange={(event) => setSort(event.target.value as 'price' | 'roi')}>
                <option value="price">Preço</option>
                <option value="roi">Melhor retorno</option>
              </select>
            </label>
            <div className="buy-amounts">
              {BUY_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  className={`buy-amount${buyAmount === amount ? ' active' : ''}`}
                  onClick={() => onBuyAmountChange(amount)}
                >
                  {amount === 'max' ? 'Max' : `x${amount}`}
                </button>
              ))}
            </div>
          </div>

          <div className="shop-scroll">
            {sortedBuildings.map(({ building, locked }) => {
              const owned = state.buildings[building.id] ?? 0;
              const affordableCount = maxAffordable(building.baseCost, owned, state[building.costRes]);
              const amount = buyAmount === 'max' ? affordableCount : buyAmount;
              const total = amount > 0 ? bulkCost(building.baseCost, owned, amount) : 0;
              const refund = sellRefund(
                building.baseCost,
                owned,
                buyAmount === 'max' ? owned : Math.min(buyAmount, owned),
              );
              const selling = mode === 'sell';
              const sellable = selling && owned > 0;
              const ruleBlocked = !selling && ruleAtCap && owned === 0;
              const canAct = selling
                ? sellable
                : !locked && !ruleBlocked && amount > 0 && state[building.costRes] >= total;

              return (
                <div
                  key={building.id}
                  className={`building-row${locked ? ' locked' : ''}${ruleBlocked ? ' rule-blocked' : ''}${suggestedSale?.id === building.id ? ' suggested-sale' : ''}${canAct ? (selling ? ' selling' : ' affordable') : ''}`}
                  onClick={() => {
                    if (!canAct) return;
                    if (selling) onSellBuilding(building.id, buyAmount);
                    else onBuyBuilding(building.id, buyAmount);
                  }}
                  onMouseEnter={(event) =>
                    setHover({ kind: 'building', id: building.id, x: event.clientX, y: event.clientY })}
                  onMouseLeave={() => setHover(null)}
                  role="button"
                  tabIndex={locked || (selling && !sellable) ? -1 : 0}
                  onKeyDown={(event) => {
                    if ((event.key !== 'Enter' && event.key !== ' ') || !canAct) return;
                    event.preventDefault();
                    if (selling) onSellBuilding(building.id, buyAmount);
                    else onBuyBuilding(building.id, buyAmount);
                  }}
                >
                  <img
                    src={locked ? '/icons/scroll.svg' : building.icon}
                    alt=""
                    className={`row-icon${locked ? ' hidden' : ''}`}
                  />
                  <div className="row-main">
                    <div className="row-top">
                      <span className="row-name">{locked ? '???' : building.name}</span>
                      {!locked && owned > 0 ? <span className="row-count">x{owned}</span> : null}
                    </div>
                    <div className="row-desc">
                      {locked
                        ? building.reqHint
                        : ruleBlocked
                          ? `Mesa Enxuta cheia (${MESA_ENXUTA_TYPE_LIMIT} tipos). Venda um tipo inteiro para abrir espaço.`
                          : suggestedSale?.id === building.id
                            ? `${building.desc} · menor contribuição agora, sugerida para troca.`
                            : building.desc}
                    </div>
                    {!locked && owned > 0 ? (
                      <div className="row-yield">{outputLabel(state, building)}</div>
                    ) : null}
                    {!locked && expanded === building.id ? (
                      <div className="row-details">
                        <span>Cada unidade: {perUnitLabel(state, building)}</span>
                        <span>Total atual: {owned > 0 ? outputLabel(state, building) : '—'}</span>
                        <span>
                          Próxima: {formatNumber(buildingCost(building.baseCost, owned))}{' '}
                          {resourceLabel(building.costRes)}
                          {owned > 0 ? ` · produção x${state.buildingMultipliers[building.id] ?? 1}` : ''}
                        </span>
                        <span>
                          Retorno: {formatRate(returnPerCost(state, building))} por 1K de {resourceLabel(building.costRes)}
                        </span>
                      </div>
                    ) : null}
                  </div>
                  {!locked ? (
                    <button
                      type="button"
                      className={`row-info${expanded === building.id ? ' open' : ''}`}
                      aria-label={`Detalhes de ${building.name}`}
                      aria-expanded={expanded === building.id}
                      onClick={(event) => {
                        event.stopPropagation();
                        setExpanded(expanded === building.id ? null : building.id);
                      }}
                    >
                      i
                    </button>
                  ) : null}
                  {!locked ? (
                    <div className="row-right">
                      {selling ? (
                        <>
                          <span className={`row-cost${sellable ? ' refund' : ''}`}>
                            {sellable ? `+${formatNumber(refund)}` : '—'}
                          </span>
                          <span className="row-res">{resourceLabel(building.costRes)}</span>
                          {sellable && owned > 0 ? (
                            <span className="row-amount">
                              vender {buyAmount === 'max' ? 'tudo' : Math.min(buyAmount, owned)}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span className={`row-cost${canAct ? ' ok' : ''} res-${building.costRes}`}>
                            {amount > 0 ? formatNumber(total) : '—'}
                          </span>
                          <span className={`row-res res-${building.costRes}`}>{resourceLabel(building.costRes)}</span>
                          {amount > 1 ? <span className="row-amount">x{amount}</span> : null}
                        </>
                      )}
                    </div>
                  ) : (
                    <span className="row-lock">🔒</span>
                  )}
                </div>
              );
            })}
          </div>
          <p className="shop-hint">
            {mode === 'sell'
              ? `Clique numa construção para vender ${sellLabel} e receber metade do valor pago.`
              : 'Clique numa construção para comprar. Toque no ⓘ para ver os detalhes.'}
          </p>
        </>
      ) : tab === 'quests' ? (
        <div className="shop-scroll">
          <p className="shop-hint">
            Missões de entrada, resgatadas à mão. As recompensas valem para a campanha atual.
          </p>
          <QuestTab state={state} quests={quests} onClaimQuest={onClaimQuest} />
        </div>
      ) : (
        <div className="shop-scroll">
          {availableUpgrades.length === 0 ? (
            <p className="shop-empty">
              Nenhuma melhoria disponível agora. Construa mais e ganhe recursos para desbloquear novas.
            </p>
          ) : (
            <>
              <div className="shop-toolbar">
                <span className="shop-count">{availableUpgrades.length} disponíveis</span>
                <button
                  type="button"
                  className="btn btn-ghost buy-all"
                  onClick={onBuyAllUpgrades}
                  disabled={affordableUpgrades.length === 0}
                >
                  Comprar tudo ({affordableUpgrades.length})
                </button>
              </div>
              <div className="upgrade-list">
                {availableUpgrades.map((upgrade) => {
                  const affordable = state[upgrade.costRes] >= upgrade.cost;
                  return (
                    <button
                      key={upgrade.id}
                      type="button"
                      className={`upgrade-card${affordable ? ' affordable' : ''}`}
                      disabled={!affordable}
                      onClick={() => onBuyUpgrade(upgrade.id)}
                      onMouseEnter={(event) =>
                        setHover({ kind: 'upgrade', id: upgrade.id, x: event.clientX, y: event.clientY })}
                      onMouseLeave={() => setHover(null)}
                    >
                      <img src={upgrade.icon} alt="" />
                      <span className="upgrade-body">
                        <span className="upgrade-name">{upgrade.name}</span>
                        <span className="upgrade-desc">{upgrade.desc}</span>
                      </span>
                      <span className={`upgrade-price res-${upgrade.costRes}`}>
                        {formatNumber(upgrade.cost)}
                        <small>{resourceLabel(upgrade.costRes)}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {renderTooltip()}
    </aside>
  );
}
