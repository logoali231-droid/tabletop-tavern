import { MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import { BossEncounter, BuyAmount, GameState, ModalId } from './types';
import { achievementsData, buildingsData, prestigeUpgradesData, questsData, researchData, upgradesData } from './data/gameData';
import { shadowAchievementsData } from './data/shadowAchievements';
import { formatNumber, setNumberNotation } from './utils/format';
import { playSound } from './utils/sound';
import {
  BOSS_FIRST_DELAY,
  BOSS_MIN_PLAYERS,
  LARVA_FIRST_DELAY,
  LARVA_MAX,
  FAMILIAR_XP_BOSS,
  FAMILIAR_XP_CLICK,
  FAMILIAR_XP_HARVEST,
  FAMILIAR_XP_PRESTIGE,
  FAMILIAR_XP_PUBLISH,

  PEST_CLICKS,
  PEST_FIRST_DELAY,
  PEST_MIN_PLAYERS,

  addFamiliarXp,
  addFestivalPoints,
  advanceGame,
  addResource,
  applyBossVictory,
  bossAttack,
  bossRitual,
  bossTaunt,
  bossTick,
  claimDaily,
  claimDailyReward,
  claimQuest,
  getDailyRewardStatus,
  getDailyRewardLabel,
  claimFestivalTier,
  clearPantheonSlot,
  foremanTick,
  recordDailyClick,
  setPendingCampaignRule,
  tryBuyForeman,
  expelPest,
  finishResearch,
  getReadyResearch,
  grantArtificerDice,
  isTavernHungry,
  nextLarvaDelay,
  nextPestDelay,
  popLarva as popLarvaAt,
  spawnLarva,
  startResearch,
  RESEARCH_HUNGER_ID,
  tryBuyEditorial,
  tryBuyMastery,
  affordableUpgrades,
  applyAchievements,
  applyDiceRoll,
  applyGoldenEffect,
  collectStormDie,
  createBoss,
  diceRollMessage,
  getAdvantageCost,
  getClickValue,
  getCrossbreed,
  getFateGain,
  getGardenSlots,
  getGoldenDelayMult,
  getGoldenDuration,
  getGoldClickValue,
  getLegendGain,
  getPlotStatus,
  getProduction,
  getRollCost,
  getStormCount,
  hasBlessing,

  nextBossDelay,

  pickBuildingSpecial,
  pickGoldenEffect,
  prestigeReset,
  publishReset,
  resolveRoll,
  rollGoldReward,

  setFamiliarAura,
  stormDieReward,

  tryBuyBuilding,
  tryBuyPrestige,
  tryBuyStudio,
  tryBuyUpgrade,
  tryEquipDie,
  tryHarvestPlot,
  trySeatGod,
  tryPlantSeed,
  trySellBuilding,
  trySpeedPlot,
} from './utils/game';
import { LEGACY_SAVE_KEY, SAVE_KEY, loadGame, normalizeSave, saveGame, serializeSave } from './utils/save';
import { buildAdvice, isAdvisorUnlocked, type AdvisorTip } from './utils/advisor';
import { getSystemUnlock, getVisibleSystems } from './utils/unlocks';
import {
  getCloudConfig,
  setCloudConfig,
  clearCloudConfig,
  pullCloudSave,
  pushCloudSave,
  createCloudSaveUrl,
  importSaveFromUrl,
  CloudSaveConfig,
} from './utils/cloudSave';
import ResourceBar from './components/ResourceBar';
import ClickerArea from './components/ClickerArea';
import Shop from './components/Shop';
import AchievementsModal from './components/AchievementsModal';
import StatsModal from './components/StatsModal';
import AdvisorModal from './components/AdvisorModal';
import AdvisorDock from './components/AdvisorDock';
import ResetModal from './components/ResetModal';
import SettingsModal from './components/SettingsModal';
import ChronicleModal from './components/ChronicleModal';
import PrestigeTree from './components/PrestigeTree';
import PublishModal from './components/PublishModal';
import DiceMinigame from './components/DiceMiniGame';
import GoldenDice from './components/GoldenDice';
import DailyReward from './components/DailyReward';
import BossFight from './components/BossFight';
import EditoraModal from './components/EditoraModal';
import ArtificeModal from './components/ArtificeModal';
import GoblinPest from './components/GoblinPest';
import NewsTicker from './components/NewsTicker';
import OfflineModal from './components/OfflineModal';
import GardenModal from './components/GardenModal';
import StudioModal from './components/StudioModal';
import FamiliarModal from './components/FamiliarModal';
import FestivalModal from './components/FestivalModal';
import PantheonModal from './components/PantheonModal';
import ResearchModal from './components/ResearchModal';
import HelpModal from './components/HelpModal';
import Tutorial from './components/Tutorial';
import {
  DICE_TUTORIAL_KEY,
  diceTutorialSteps,
  GARDEN_TUTORIAL_KEY,
  gardenTutorialSteps,
  STUDIO_TUTORIAL_KEY,
  studioTutorialSteps,
  TUTORIAL_KEY,
  tutorialSteps,
} from './data/tutorial';

interface Particle {
  id: number;
  x: number;
  y: number;
  value: number;
}

interface Toast {
  id: number;
  title: string;
  desc: string;
  icon: string;
}

/** Evento recente da sessão, mostrado nas Crônicas. */
interface GameEvent {
  id: number;
  at: number;
  icon: string;
  text: string;
}

/** Estado anterior de uma compra em lote, com prazo para desfazer. */
interface UndoSnapshot {
  state: GameState;
  label: string;
  kind: 'compra' | 'venda';
  expires: number;
}

interface GoldenSpawn {
  id: number;
  x: number;
  y: number;
  bonus?: boolean;
}

/** Nuvem gravada depois deste navegador, mas com menos progresso: quem decide é a pessoa. */
interface CloudConflict {
  cloud: GameState;
  cloudAt: number;
  localAt: number;
}

const STORM_DIE_VISIBLE_MS = 6000;
/** MantleDB free tier permite 10.000 requisições/24h; a 2s a cota acabaria em ~5h30 de jogo. */
const CLOUD_SYNC_MS = 15000;

function randomPosition() {
  return { x: 8 + Math.random() * 78, y: 16 + Math.random() * 60 };
}

/** Painel que resolve a dica da faixa de próximo passo. */
function adviceModal(tip: AdvisorTip): ModalId {
  if (tip.id.startsWith('research')) return 'research';
  if (tip.id.startsWith('garden')) return 'garden';
  if (tip.id.startsWith('artificer')) return 'artifice';
  if (tip.id.startsWith('studio') || tip.id === 'cursed-plots') return 'studio';
  if (tip.id.startsWith('next-blessing') || tip.id.startsWith('blessing-impact')
    || tip.id.startsWith('research-center') || tip.id.startsWith('gold-fingers')
    || tip.id === 'reset') {
    return 'prestige';
  }
  return 'advisor';
}

function adviceAction(tip: AdvisorTip): string {
  switch (adviceModal(tip)) {
    case 'research': return 'Pesquisa';
    case 'garden': return 'Grimório';
    case 'artifice': return 'Artífice';
    case 'studio': return 'Ideias';
    case 'prestige': return 'Prestígio';
    default: return 'Conselheiro';
  }
}

export default function App() {
  const [boot] = useState(loadGame);
  const [state, setState] = useState<GameState>(boot.state);
  const [offlineReport, setOfflineReport] = useState(boot.offline);
  const [modal, setModal] = useState<ModalId | null>(null);
  const [buyAmount, setBuyAmount] = useState<BuyAmount>(1);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [golden, setGolden] = useState<GoldenSpawn | null>(null);
  const [saveText, setSaveText] = useState('');
  const [savedAt, setSavedAt] = useState(Date.now());
  const [cloudStatus, setCloudStatus] = useState('');
  const [cloudUrl, setCloudUrl] = useState<string>(getCloudConfig()?.url ?? '');
  const cloudConfigRef = useRef<CloudSaveConfig | null>(getCloudConfig());
  // Só envia depois de ler a nuvem: um save antigo nunca deve sobrescrever um mais novo.
  const cloudReady = useRef(getCloudConfig() === null);
  const cloudPushInFlight = useRef(false);
  const cloudConflictRef = useRef<CloudConflict | null>(null);
  const [cloudConflict, setCloudConflict] = useState<CloudConflict | null>(null);
  const [multiTab, setMultiTab] = useState(false);
  const multiTabWarned = useRef(false);
  const [resetPrompt, setResetPrompt] = useState<'prestige' | 'publish' | null>(null);
  const [eventLog, setEventLog] = useState<GameEvent[]>([]);
  const [undo, setUndo] = useState<UndoSnapshot | null>(null);
  const undoTimer = useRef<number | null>(null);
  /** Último resultado de compra ou venda, lido em voz alta pela região aria-live. */
  const [announcement, setAnnouncement] = useState('');
  const eventId = useRef(0);
  /** Momento do último save local; a nuvem só sobrescreve se estiver mais nova que isto. */
  const lastSaveAt = useRef(boot.state.lastSeen);
  /** Último tique do jogo, para medir o tempo real decorrido. */
  const lastTick = useRef(Date.now());
  const [boss, setBoss] = useState<BossEncounter | null>(null);
  const [tutorialStep, setTutorialStep] = useState<number | null>(() => {
    try {
      return localStorage.getItem(TUTORIAL_KEY) === 'done' ? null : 0;
    } catch {
      return 0;
    }
  });
  const [gardenStep, setGardenStep] = useState<number | null>(null);
  const [diceStep, setDiceStep] = useState<number | null>(null);
  const [studioStep, setStudioStep] = useState<number | null>(null);

  const stateRef = useRef(state);
  const particleId = useRef(0);
  const toastId = useRef(0);
  const skipSave = useRef(false);
  const seenAchievements = useRef(new Set(boot.state.achievements));
  const seenShadowAchievements = useRef(new Set(boot.state.shadowAchievements));
  const goldenRef = useRef<{ until: number } | null>(null);
  const nextGoldenAt = useRef(0);
  const stormQueue = useRef<number[]>([]);
  const bossRef = useRef<BossEncounter | null>(null);
  const nextBossAt = useRef(Date.now() + BOSS_FIRST_DELAY * 1000);
  const nextPestAt = useRef(Date.now() + PEST_FIRST_DELAY);
  const nextLarvaAt = useRef(Date.now() + LARVA_FIRST_DELAY);
  const modalRef = useRef<ModalId | null>(null);
  const tutorialRef = useRef<number | null>(null);
  const gardenTutorialRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /* ---------------- preferências de exibição ---------------- */
  useEffect(() => {
    setNumberNotation(state.notation);
    document.documentElement.dataset.contrast = state.highContrast ? 'high' : 'normal';
    document.documentElement.dataset.motion = state.reducedMotion ? 'reduced' : 'auto';
  }, [state.notation, state.highContrast, state.reducedMotion]);

  /* ---------------- guided tour ---------------- */
  useEffect(() => {
    if (tutorialStep === null) return;
    setModal(tutorialSteps[tutorialStep]?.modal ?? null);
  }, [tutorialStep]);

  const finishTutorial = () => {
    try {
      localStorage.setItem(TUTORIAL_KEY, 'done');
    } catch {
      /* storage blocked: the tour simply returns on the next visit */
    }
    setTutorialStep(null);
    setModal(null);
  };

  const tutorialNext = () => {
    if (tutorialStep === null) return;
    if (tutorialStep + 1 >= tutorialSteps.length) {
      finishTutorial();
      return;
    }
    setTutorialStep(tutorialStep + 1);
  };

  const tutorialPrev = () => {
    if (tutorialStep === null || tutorialStep === 0) return;
    setTutorialStep(tutorialStep - 1);
  };

  /* ---------------- guided tour of the Grimório ---------------- */
  useEffect(() => {
    if (gardenStep === null) return;
    setModal('garden');
  }, [gardenStep]);

  /* Opens once on the first visit to the Grimório, never behind the main tour. */
  useEffect(() => {
    if (modal !== 'garden' || tutorialStep !== null || gardenStep !== null) return;
    try {
      if (localStorage.getItem(GARDEN_TUTORIAL_KEY) !== 'done') setGardenStep(0);
    } catch {
      /* storage blocked: the tour simply returns next time */
    }
  }, [modal, tutorialStep, gardenStep]);

  const startGardenTutorial = () => setGardenStep(0);

  const finishGardenTutorial = () => {
    try {
      localStorage.setItem(GARDEN_TUTORIAL_KEY, 'done');
    } catch {
      /* storage blocked: the tour simply returns on the next visit */
    }
    setGardenStep(null);
  };

  const gardenNext = () => {
    if (gardenStep === null) return;
    if (gardenStep + 1 >= gardenTutorialSteps.length) {
      finishGardenTutorial();
      return;
    }
    setGardenStep(gardenStep + 1);
  };

  const gardenPrev = () => {
    if (gardenStep === null || gardenStep === 0) return;
    setGardenStep(gardenStep - 1);
  };

  /* ---------------- micro-tours do D20 e do Estúdio ---------------- */
  useEffect(() => {
    if (diceStep !== null) setModal('minigame');
  }, [diceStep]);

  useEffect(() => {
    if (studioStep !== null) setModal('studio');
  }, [studioStep]);

  useEffect(() => {
    if (modal !== 'minigame' || tutorialStep !== null || diceStep !== null) return;
    try {
      if (localStorage.getItem(DICE_TUTORIAL_KEY) !== 'done') setDiceStep(0);
    } catch {
      /* storage blocked: o tour volta na próxima visita */
    }
  }, [modal, tutorialStep, diceStep]);

  useEffect(() => {
    if (modal !== 'studio' || tutorialStep !== null || studioStep !== null) return;
    try {
      if (localStorage.getItem(STUDIO_TUTORIAL_KEY) !== 'done') setStudioStep(0);
    } catch {
      /* storage blocked: o tour volta na próxima visita */
    }
  }, [modal, tutorialStep, studioStep]);

  const finishDiceTutorial = () => {
    try {
      localStorage.setItem(DICE_TUTORIAL_KEY, 'done');
    } catch {
      /* storage blocked */
    }
    setDiceStep(null);
  };

  const finishStudioTutorial = () => {
    try {
      localStorage.setItem(STUDIO_TUTORIAL_KEY, 'done');
    } catch {
      /* storage blocked */
    }
    setStudioStep(null);
  };

  const diceNext = () => {
    if (diceStep === null) return;
    if (diceStep + 1 >= diceTutorialSteps.length) finishDiceTutorial();
    else setDiceStep(diceStep + 1);
  };

  const dicePrev = () => {
    if (diceStep === null || diceStep === 0) return;
    setDiceStep(diceStep - 1);
  };

  const studioNext = () => {
    if (studioStep === null) return;
    if (studioStep + 1 >= studioTutorialSteps.length) finishStudioTutorial();
    else setStudioStep(studioStep + 1);
  };

  const studioPrev = () => {
    if (studioStep === null || studioStep === 0) return;
    setStudioStep(studioStep - 1);
  };

  /* ---------------- Mesas ao Vivo (bosses) ---------------- */
  useEffect(() => {
    bossRef.current = boss;
  }, [boss]);

  useEffect(() => {
    modalRef.current = modal;
  }, [modal]);

  useEffect(() => {
    tutorialRef.current = tutorialStep;
  }, [tutorialStep]);

  useEffect(() => {
    gardenTutorialRef.current = gardenStep;
  }, [gardenStep]);

  const resetBossClock = () => {
    bossRef.current = null;
    setBoss(null);
    nextBossAt.current = Date.now() + nextBossDelay();
    nextPestAt.current = Date.now() + PEST_FIRST_DELAY;
  };

  const pushEvent = useCallback((icon: string, text: string) => {
    const id = eventId.current + 1;
    eventId.current = id;
    setEventLog((previous) => [{ id, at: Date.now(), icon, text }, ...previous].slice(0, 5));
  }, []);

  const pushToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = toastId.current + 1;
    toastId.current = id;
    setToasts((previous) => [...previous, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  /* ---------------- segunda aba no mesmo save ---------------- */
  const flagMultiTab = useCallback(() => {
    setMultiTab(true);
    if (multiTabWarned.current) return;
    multiTabWarned.current = true;
    pushToast({
      title: 'Duas abas abertas',
      desc: 'Outra aba já gravou neste save. Jogue em uma só para uma não sobrescrever a outra.',
      icon: '/icons/scroll.svg',
    });
  }, [pushToast]);

  useEffect(() => {
    // O evento `storage` só chega nas outras abas: é a prova de que este save está em uso.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SAVE_KEY || !event.newValue) return;
      flagMultiTab();
    };
    window.addEventListener('storage', onStorage);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('tabletop-tavern-tabs');
    } catch {
      channel = null;
    }
    const id = Math.random().toString(36).slice(2);
    if (channel) {
      channel.onmessage = (event: MessageEvent) => {
        const message = event.data as { type?: string; id?: string } | null;
        if (!message || message.id === id) return;
        if (message.type === 'hello') channel?.postMessage({ type: 'here', id });
        flagMultiTab();
      };
      channel.postMessage({ type: 'hello', id });
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      channel?.close();
    };
  }, [flagMultiTab]);

  /* ---------------- cloud save ---------------- */
  const adoptCloudState = useCallback((cloud: GameState, message: string) => {
    const hydrated = applyAchievements(grantArtificerDice(cloud));
    // stateRef anda junto: o autosave de 2s não pode gravar o estado antigo por cima do novo.
    stateRef.current = hydrated;
    setState(hydrated);
    saveGame(hydrated);
    lastSaveAt.current = Date.now();
    cloudReady.current = true;
    setCloudStatus(message);
  }, []);

  const syncCloud = useCallback(async (options?: { keepalive?: boolean }) => {
    const cloud = cloudConfigRef.current;
    // Um envio por vez: com a nuvem lenta, os ciclos viravam fila e batiam no limite de requisições.
    if (!cloud || !cloudReady.current || cloudConflictRef.current || cloudPushInFlight.current) return;
    cloudPushInFlight.current = true;
    try {
      const result = await pushCloudSave(cloud, stateRef.current, options);
      setCloudStatus(result.ok ? 'Sincronizado com a nuvem.' : `Erro na nuvem: ${result.error}`);
    } catch {
      setCloudStatus('Erro na nuvem.');
    } finally {
      cloudPushInFlight.current = false;
    }
  }, []);

  /**
   * Compara a nuvem com este navegador antes de qualquer envio. Um save remoto
   * mais novo é adotado; se a nuvem foi gravada depois mas este navegador tem
   * mais progresso, nada é sobrescrito até a escolha em Opções.
   */
  const reconcileCloud = useCallback(async (reason: 'boot' | 'focus') => {
    const config = cloudConfigRef.current;
    if (!config || cloudPushInFlight.current || cloudConflictRef.current) return;

    const cloud = await pullCloudSave(config);
    if (cloudConflictRef.current) return;
    if (!cloud.state) {
      if (!cloud.empty) {
        // Uma entrada que não conseguimos ler não é sobrescrita: o envio fica pausado.
        cloudReady.current = false;
        setCloudStatus(`Nuvem não lida: ${cloud.error}. Envio pausado para não sobrescrever.`);
        return;
      }
      cloudReady.current = true;
      setCloudStatus('Nuvem conectada (nenhum save gravado ainda).');
      await syncCloud();
      return;
    }

    const local = stateRef.current;
    const cloudAt = cloud.state.lastSeen;
    const localAt = lastSaveAt.current;
    const cloudIsNewer = cloudAt > localAt + 5000;
    // playTime agora usa o relógio real, então mede o quanto cada lado jogou.
    const cloudHasProgress = cloud.state.playTime >= local.playTime - 30;

    // Navegador sem progresso: qualquer save da nuvem é melhor que o vazio.
    if (local.playersEarned === 0 && cloud.state.playersEarned > 0) {
      adoptCloudState(cloud.state, 'Save da nuvem carregado.');
      pushToast({ title: 'Save da nuvem', desc: 'Progresso sincronizado de outra máquina.', icon: '/icons/gear.svg' });
      return;
    }

    if (cloudIsNewer && !cloudHasProgress) {
      cloudConflictRef.current = { cloud: cloud.state, cloudAt, localAt };
      setCloudConflict(cloudConflictRef.current);
      cloudReady.current = false;
      setCloudStatus('Conflito com a nuvem: escolha qual save manter em Opções.');
      pushToast({
        title: 'Conflito com a nuvem',
        desc: 'A nuvem e este navegador têm progresso diferente. Escolha qual manter em Opções.',
        icon: '/icons/gear.svg',
      });
      return;
    }

    if (cloudIsNewer) {
      adoptCloudState(cloud.state, 'Save da nuvem carregado.');
      if (reason === 'focus') {
        pushToast({ title: 'Save da nuvem', desc: 'Outra máquina avançou a taverna; progresso atualizado.', icon: '/icons/gear.svg' });
      }
      return;
    }

    cloudReady.current = true;
    setCloudStatus(reason === 'boot' ? 'Nuvem conectada (save local mais recente).' : 'Nuvem em dia.');
    // Ao voltar para a aba, envia só se este navegador gravou depois do último envio.
    if (reason === 'focus' && localAt > cloudAt + 1000) await syncCloud();
  }, [adoptCloudState, pushToast, syncCloud]);

  useEffect(() => {
    void reconcileCloud('boot');
  }, [reconcileCloud]);

  const resolveCloudConflict = async (choice: 'cloud' | 'local') => {
    const conflict = cloudConflictRef.current;
    if (!conflict) return;
    cloudConflictRef.current = null;
    setCloudConflict(null);
    if (choice === 'cloud') {
      adoptCloudState(conflict.cloud, 'Save da nuvem carregado (conflito resolvido).');
      pushToast({ title: 'Save da nuvem', desc: 'A versão da nuvem foi aplicada neste navegador.', icon: '/icons/gear.svg' });
      return;
    }
    cloudReady.current = true;
    await syncCloud();
    pushToast({ title: 'Save enviado', desc: 'A versão deste navegador substituiu a da nuvem.', icon: '/icons/gear.svg' });
  };

  /* ---------------- save recuperado do backup ---------------- */
  useEffect(() => {
    if (!boot.recovered) return;
    pushToast({
      title: 'Save recuperado',
      desc: 'O save principal estava ilegível; usei o backup de quando esta sessão começou.',
      icon: '/icons/scroll.svg',
    });
  }, [boot.recovered, pushToast]);

  /* ---------------- advisor unlock ---------------- */
  const advisorUnlocked = isAdvisorUnlocked(state);
  const advisorWasUnlocked = useRef(advisorUnlocked);
  /* ---------------- próximo passo (faixa fixa) ---------------- */
  const [nextStep, setNextStep] = useState<AdvisorTip | null>(null);
  useEffect(() => {
    // A dica é recalculada devagar: o estado muda 10x por segundo, mas o plano
    // não muda a cada tique, e medir toda a loja é caro.
    const refresh = () => setNextStep(buildAdvice(stateRef.current, 'general')[0] ?? null);
    refresh();
    const interval = window.setInterval(refresh, 5000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!advisorWasUnlocked.current && advisorUnlocked) {
      pushToast({
        title: 'Conselheiro desbloqueado',
        desc: 'A taverna já tem história para contar: peça dicas para o seu próximo passo.',
        icon: '/icons/lute.svg',
      });
    }
    advisorWasUnlocked.current = advisorUnlocked;
  }, [advisorUnlocked, pushToast]);

  /* ---------------- sistemas revelados aos poucos ---------------- */
  const knownSystems = useRef<Set<string>>(new Set(getVisibleSystems(state)));
  useEffect(() => {
    // Cada sistema novo ganha um aviso no momento em que aparece: é assim que
    // a pessoa descobre o que existe, em vez de ver dez abas de uma vez.
    const current = getVisibleSystems(state);
    const known = knownSystems.current;
    const fresh = current.filter((id) => !known.has(id));
    knownSystems.current = new Set(current);
    for (const id of fresh) {
      const system = getSystemUnlock(id);
      pushToast({ title: `Novo: ${system.label}`, desc: system.desc, icon: system.icon });
    }
  }, [state, pushToast]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      // Paused while a panel or the tour is open, so no fight is wasted in the background.
      if (modalRef.current !== null || tutorialRef.current !== null || gardenTutorialRef.current !== null) return;

      const current = stateRef.current;
      const active = bossRef.current;

      if (!active) {
        if (current.playersEarned < BOSS_MIN_PLAYERS) return;
        if (Date.now() >= nextBossAt.current) {
          const created = createBoss(current);
          bossRef.current = created;
          setBoss(created);
        }
        return;
      }

      const tick = bossTick(current, active, 0.5);
      if (tick.expired) {
        bossRef.current = null;
        setBoss(null);
        nextBossAt.current = Date.now() + nextBossDelay();
        pushToast({
          title: 'Mesa ao Vivo encerrada',
          desc: `${active.name} cansou de esperar e foi embora.`,
          icon: active.icon,
        });
        return;
      }

      bossRef.current = tick.boss;
      setBoss(tick.boss);
    }, 500);
    return () => window.clearInterval(interval);
  }, [pushToast]);

  /* ---------------- Goblins na Taverna (pestes) ---------------- */
  useEffect(() => {
    const interval = window.setInterval(() => {
      // Like the boss clock, a pest never spawns behind a panel or the tour.
      if (modalRef.current !== null || tutorialRef.current !== null || gardenTutorialRef.current !== null) return;
      const current = stateRef.current;
      if (current.pest || current.playersEarned < PEST_MIN_PLAYERS) return;
      if (Date.now() < nextPestAt.current) return;

      setState((previous) => (previous.pest
        ? previous
        : { ...previous, pest: { spawnedAt: Date.now(), clicks: 0 } }));
      nextPestAt.current = Date.now() + nextPestDelay();
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  /* ---------------- Centro de Pesquisa e a Taverna Insaciável ---------------- */
  useEffect(() => {
    const interval = window.setInterval(() => {
      const ready = getReadyResearch(stateRef.current);
      if (!ready) return;
      setState((previous) => finishResearch(previous, ready.id));
      const hungry = ready.id === RESEARCH_HUNGER_ID;
      pushEvent(ready.icon, `Pesquisa concluída: ${ready.name}.`);
      pushToast({
        title: hungry ? 'A Taverna Insaciável despertou' : `Pesquisa concluída: ${ready.name}`,
        desc: hungry
          ? 'Larvas vão começar a grudar na taverna. Estoure-as para receber tudo o que guardaram.'
          : 'O próximo projeto já está disponível no Centro de Pesquisa.',
        icon: ready.icon,
      });
      if (hungry) nextLarvaAt.current = Date.now() + LARVA_FIRST_DELAY;
    }, 1000);
    return () => window.clearInterval(interval);
  }, [pushToast]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = stateRef.current;
      if (!isTavernHungry(current) || current.larvae.length >= LARVA_MAX) return;
      if (Date.now() < nextLarvaAt.current) return;
      if (!spawnLarva(current)) return;
      setState((previous) => spawnLarva(previous) ?? previous);
      nextLarvaAt.current = Date.now() + nextLarvaDelay();
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  /* ---------------- game loop ---------------- */
  useEffect(() => {
    lastTick.current = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const seconds = (now - lastTick.current) / 1000;
      lastTick.current = now;
      // O delta real cobre timers atrasados ou congelados; o teto fica no advanceGame.
      if (seconds <= 0) return;
      setState((previous) => advanceGame(previous, seconds));
    }, 100);
    return () => window.clearInterval(interval);
  }, []);

  /* ---------------- relógio de parede ao voltar para a aba ---------------- */
  useEffect(() => {
    const catchUp = () => {
      const now = Date.now();
      const seconds = (now - lastTick.current) / 1000;
      lastTick.current = now;
      if (seconds >= 1) setState((previous) => advanceGame(previous, seconds));
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      catchUp();
      void reconcileCloud('focus');
    };
    // iOS/Android às vezes restauram a página do cache de navegação.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onVisible();
    };
    const onOnline = () => {
      void reconcileCloud('focus');
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('online', onOnline);
    };
  }, [reconcileCloud]);

  /* ---------------- persistence ---------------- */
  useEffect(() => {
    const saveLocal = () => {
      if (skipSave.current) return;
      saveGame(stateRef.current);
      lastSaveAt.current = Date.now();
    };
    const saveAndSync = () => {
      saveLocal();
      // keepalive: a página pode ser encerrada antes de um fetch normal terminar.
      void syncCloud({ keepalive: true });
    };
    const localInterval = window.setInterval(() => {
      saveLocal();
      setSavedAt(Date.now());
    }, 2000);
    const cloudInterval = window.setInterval(() => {
      void syncCloud();
    }, CLOUD_SYNC_MS);
    const onHidden = () => {
      if (document.visibilityState !== 'hidden') return;
      saveAndSync();
    };
    window.addEventListener('pagehide', saveAndSync);
    window.addEventListener('beforeunload', saveAndSync);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.clearInterval(localInterval);
      window.clearInterval(cloudInterval);
      window.removeEventListener('pagehide', saveAndSync);
      window.removeEventListener('beforeunload', saveAndSync);
      document.removeEventListener('visibilitychange', onHidden);
      saveAndSync();
    };
  }, [syncCloud]);

  /* ---------------- Contramestre (automação comprada com Lendas) ---------------- */
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (stateRef.current.foreman <= 0) return;
      const result = foremanTick(stateRef.current);
      if (!result) return;
      // stateRef anda junto para o autosave não gravar o estado de antes do ciclo.
      stateRef.current = result.state;
      setState(result.state);
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  /* ---------------- achievement toasts ---------------- */
  useEffect(() => {
    const fresh = state.achievements.filter((id) => !seenAchievements.current.has(id));
    if (fresh.length === 0) return;
    for (const id of fresh) {
      seenAchievements.current.add(id);
      const achievement = achievementsData.find((entry) => entry.id === id);
      if (achievement) {
        pushToast({
          title: 'Conquista desbloqueada',
          desc: achievement.name,
          icon: achievement.icon,
        });
      }
    }
    playSound('achievement', stateRef.current.soundOn);
  }, [state.achievements, pushToast]);

  /* ---------------- shadow achievement toasts ---------------- */
  useEffect(() => {
    const fresh = state.shadowAchievements.filter((id) => !seenShadowAchievements.current.has(id));
    if (fresh.length === 0) return;
    for (const id of fresh) {
      seenShadowAchievements.current.add(id);
      const achievement = shadowAchievementsData.find((entry) => entry.id === id);
      if (achievement) {
        pushToast({
          title: 'Conquista-sombra desbloqueada',
          desc: `${achievement.name} — ${achievement.desc}`,
          icon: achievement.icon,
        });
      }
    }
    playSound('achievement', stateRef.current.soundOn);
  }, [state.shadowAchievements, pushToast]);

  /* ---------------- golden dice scheduling ---------------- */
  const scheduleGolden = useCallback(() => {
    const delay = (60000 + Math.random() * 90000) * getGoldenDelayMult(stateRef.current);
    nextGoldenAt.current = Date.now() + delay;
  }, []);

  useEffect(() => {
    scheduleGolden();
    const interval = window.setInterval(() => {
      const now = Date.now();
      if (goldenRef.current) {
        if (now < goldenRef.current.until) return;
        goldenRef.current = null;
        setGolden(null);
        if (stormQueue.current.length === 0) scheduleGolden();
        return;
      }

      const stormAt = stormQueue.current[0];
      if (stormAt !== undefined) {
        if (now < stormAt) return;
        stormQueue.current.shift();
        goldenRef.current = { until: now + STORM_DIE_VISIBLE_MS };
        setGolden({ id: now, ...randomPosition(), bonus: true });
        return;
      }

      if (now >= nextGoldenAt.current) {
        goldenRef.current = { until: now + getGoldenDuration(stateRef.current) };
        setGolden({ id: now, ...randomPosition() });
      }
    }, 400);
    return () => window.clearInterval(interval);
  }, [scheduleGolden]);

  /* ---------------- auto harvest (Bibliotecário) ---------------- */
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = stateRef.current;
      if (!hasBlessing(current, 'librarian')) return;
      const slots = getGardenSlots(current);
      const ready = Array.from({ length: slots }, (_, index) => index)
        .filter((index) => getPlotStatus(current, index)?.mature);
      if (ready.length === 0) return;

      const hybrid = ready
        .map((index) => getCrossbreed(current, index))
        .find((seed) => seed && !current.hybridSeeds.includes(seed.id));

      setState((previous) => {
        let next = previous;
        for (const index of ready) next = tryHarvestPlot(next, index)?.state ?? next;
        return next;
      });
      playSound('achievement', current.soundOn);
      pushToast({
        title: 'Bibliotecário Eterno',
        desc: `${ready.length} trama(s) colhida(s) automaticamente.${hybrid ? ` Híbrido: ${hybrid.name}!` : ''}`,
        icon: '/icons/scroll.svg',
      });
    }, 2000);
    return () => window.clearInterval(interval);
  }, [pushToast]);

  /* ---------------- actions ---------------- */
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const current = stateRef.current;
    const gain = getClickValue(current);
    const production = getProduction(current);
    const goldGain = getGoldClickValue(current);
    const diceGod = hasBlessing(current, 'diceGod');
    playSound('click', current.soundOn);

    setState((previous) => {
      const next: GameState = { ...previous, clicks: previous.clicks + 1 };
      addResource(next, 'players', gain);
      if (goldGain > 0) addResource(next, 'gold', goldGain);
      if (Math.random() < (diceGod ? 0.2 : 0.1)) addResource(next, 'dice', 1);
      if (Math.random() < (diceGod ? 0.04 : 0.02)) addResource(next, 'inspiration', 1);
      if (Math.random() < 0.01) addResource(next, 'gold', Math.max(5, production.gold * 12));
      return applyAchievements(addFamiliarXp(addFestivalPoints(recordDailyClick(next), 1), FAMILIAR_XP_CLICK));
    });

    if (event.clientX > 0 || event.clientY > 0) {
      const id = particleId.current + 1;
      particleId.current = id;
      setParticles((previous) => [...previous, { id, x: event.clientX, y: event.clientY, value: gain }]);
      window.setTimeout(() => {
        setParticles((previous) => previous.filter((item) => item.id !== id));
      }, 950);
    }
  };

  const offerUndo = (snapshot: GameState, label: string, kind: 'compra' | 'venda' = 'compra') => {
    if (undoTimer.current) window.clearTimeout(undoTimer.current);
    setUndo({ state: snapshot, label, kind, expires: Date.now() + 5000 });
    undoTimer.current = window.setTimeout(() => setUndo(null), 5000);
  };

  const undoPurchase = () => {
    if (!undo) return;
    if (undoTimer.current) window.clearTimeout(undoTimer.current);
    stateRef.current = undo.state;
    setState(undo.state);
    const kind = undo.kind;
    setUndo(null);
    pushToast({
      title: kind === 'venda' ? 'Venda desfeita' : 'Compra desfeita',
      desc: 'O saldo e a loja voltaram ao momento anterior.',
      icon: '/icons/scroll.svg',
    });
  };

  const buyBuilding = (id: string, amount: BuyAmount) => {
    const before = stateRef.current;
    const next = tryBuyBuilding(before, id, amount);
    if (!next) return;
    playSound('buy', before.soundOn);
    stateRef.current = next;
    setState(next);
    const bought = buildingsData.find((entry) => entry.id === id);
    setAnnouncement(
      `${bought?.name ?? 'Construção'} comprada. Agora você tem ${next.buildings[id] ?? 0}.`,
    );
    if (amount !== 1) {
      offerUndo(before, bought ? `${bought.name} em lote` : 'compra em lote');
    }
  };

  const sellBuilding = (id: string, amount: BuyAmount) => {
    const before = stateRef.current;
    const next = trySellBuilding(before, id, amount);
    if (!next) return;
    playSound('click', before.soundOn);
    stateRef.current = next;
    setState(next);
    const sold = buildingsData.find((entry) => entry.id === id);
    setAnnouncement(
      `${sold?.name ?? 'Construção'} vendida. Agora você tem ${next.buildings[id] ?? 0}.`,
    );
    if (amount !== 1) {
      offerUndo(before, sold ? `${sold.name} em lote` : 'venda em lote', 'venda');
    }
  };

  const buyUpgrade = (id: string) => {
    if (!tryBuyUpgrade(stateRef.current, id)) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState((previous) => tryBuyUpgrade(previous, id) ?? previous);
  };

  const buyAllUpgrades = () => {
    const before = stateRef.current;
    const ids = affordableUpgrades(before);
    if (ids.length === 0) return;
    playSound('upgrade', before.soundOn);
    const next = ids.reduce(
      (current, id) => tryBuyUpgrade(current, id) ?? current,
      before,
    );
    stateRef.current = next;
    setState(next);
    offerUndo(before, `${ids.length} melhoria${ids.length > 1 ? 's' : ''} de uma vez`);
  };

  const buyPrestige = (id: string, cost: number) => {
    if (!tryBuyPrestige(stateRef.current, id, cost)) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState((previous) => tryBuyPrestige(previous, id, cost) ?? previous);
    const blessing = prestigeUpgradesData.find((entry) => entry.id === id);
    setAnnouncement(`${blessing?.name ?? 'Bênção'} comprada por ${cost} Destino.`);
  };

  const doPrestige = () => {
    const current = stateRef.current;
    const gained = getFateGain(current);
    if (gained < 1) return;
    const next = addFamiliarXp(prestigeReset(current), FAMILIAR_XP_PRESTIGE);
    stateRef.current = next;
    setUndo(null);
    playSound('prestige', current.soundOn);
    stormQueue.current = [];
    resetBossClock();
    setState(next);
    setResetPrompt(null);
    setModal(null);
    pushEvent('/icons/fate.svg', `Campanha ${next.campaigns} concluída (+${gained} Destino).`);
    pushToast({ title: 'Nova campanha', desc: `Você ganhou ${gained} Destino.`, icon: '/icons/fate.svg' });
    scheduleGolden();
  };

  const doPublish = () => {
    const current = stateRef.current;
    const gained = getLegendGain(current);
    if (gained < 1) return;
    const next = addFamiliarXp(publishReset(current), FAMILIAR_XP_PUBLISH);
    stateRef.current = next;
    setUndo(null);
    playSound('prestige', current.soundOn);
    stormQueue.current = [];
    resetBossClock();
    setState(next);
    setResetPrompt(null);
    setModal(null);
    pushEvent('/icons/crown.svg', `Saga publicada: +${gained} Lendas.`);
    pushToast({ title: 'Saga publicada', desc: `Você ganhou ${gained} Lendas.`, icon: '/icons/crown.svg' });
    scheduleGolden();
  };

  const finishBoss = (current: BossEncounter, source?: GameState) => {
    const game = source ?? stateRef.current;
    const result = applyBossVictory(game, current);
    setState(addFamiliarXp(addFestivalPoints(result.state, 50), FAMILIAR_XP_BOSS));
    resetBossClock();
    playSound('golden', game.soundOn);
    pushEvent(current.icon, `${current.name} caiu (+${result.gains.fate} Destino).`);
    pushToast({
      title: 'Mesa ao Vivo vencida',
      desc: `${current.name} caiu: +${result.gains.fate} Destino, Troféu da Mesa (x3 por 30s) e recompensa extra pela pressa.`,
      icon: current.icon,
    });
  };

  const hitBoss = () => {
    const current = bossRef.current;
    if (!current) return;
    playSound('click', stateRef.current.soundOn);
    const next = bossAttack(stateRef.current, current);
    if (next.hp <= 0) {
      finishBoss(next);
      return;
    }
    bossRef.current = next;
    setBoss(next);
  };

  const tauntBoss = () => {
    const current = bossRef.current;
    if (!current) return;
    const result = bossTaunt(stateRef.current, current);
    if (!result) return;
    playSound('click', result.state.soundOn);
    setState(result.state);
    bossRef.current = result.boss;
    setBoss(result.boss);
  };

  const ritualBoss = () => {
    const current = bossRef.current;
    if (!current) return;
    const result = bossRitual(stateRef.current, current);
    if (!result) return;
    playSound('upgrade', result.state.soundOn);
    setState(result.state);
    if (result.boss.hp <= 0) {
      finishBoss(result.boss, result.state);
      return;
    }
    bossRef.current = result.boss;
    setBoss(result.boss);
  };

  const buyEditorial = (id: string) => {
    const next = tryBuyEditorial(stateRef.current, id);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
  };

  const buyMastery = (id: string) => {
    const next = tryBuyMastery(stateRef.current, id);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
  };

  const hitPest = () => {
    const current = stateRef.current;
    if (!current.pest) return;
    playSound('click', current.soundOn);

    if (current.pest.clicks + 1 < PEST_CLICKS) {
      setState({
        ...current,
        pest: { ...current.pest, clicks: current.pest.clicks + 1 },
      });
      return;
    }

    const result = expelPest(current);
    if (!result) return;
    setState(result.state);
    playSound('golden', current.soundOn);
    pushEvent('/icons/goblin.svg', `Goblin expulso (+${formatNumber(result.reward.gold)} ouro).`);
    pushToast({
      title: 'Goblin expulso',
      desc: `Baú: +${formatNumber(result.reward.gold)} ouro, +${formatNumber(result.reward.dice)} dados`
        + (result.reward.artificerDice > 0 ? ' e +1 Dado de Artífice!' : '.'),
      icon: '/icons/goblin.svg',
    });
  };

  const startProject = (id: string) => {
    const next = startResearch(stateRef.current, id);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
    const project = researchData.find((entry) => entry.id === id);
    if (project) {
      pushToast({
        title: `Pesquisa iniciada: ${project.name}`,
        desc: `Fica pronto em ${project.minutes} min, mesmo com a aba fechada.`,
        icon: project.icon,
      });
    }
  };

  const popLarvaHandler = (index: number) => {
    const current = stateRef.current;
    const result = popLarvaAt(current, index);
    if (!result) return;
    playSound('golden', current.soundOn);
    setState(result.state);
    pushToast({
      title: 'Larva estourada',
      desc: `+${formatNumber(result.reward)} jogadores que ela tinha guardado.`,
      icon: '/icons/larva.svg',
    });
  };

  const buyStudio = (id: string) => {
    const next = tryBuyStudio(stateRef.current, id);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
  };

  const equipDie = (id: string) => {
    const next = tryEquipDie(stateRef.current, id);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
  };

  /** Charges the dice and resolves the roll immediately, so closing the modal cannot eat it. */
  const spinDice = (withAdvantage: boolean): { result: number; message: string } | null => {
    const current = stateRef.current;
    const freeAdvantage = hasBlessing(current, 'advantage');
    const cost = withAdvantage ? getAdvantageCost(current) : getRollCost(current);
    if (current.dice < cost) return null;

    const first = Math.floor(Math.random() * 20) + 1;
    const second = withAdvantage || freeAdvantage ? Math.floor(Math.random() * 20) + 1 : first;
    const result = resolveRoll(current, Math.max(first, second));
    const goldReward = rollGoldReward(result, getProduction(current), current);

    playSound(result >= 16 ? 'golden' : 'click', current.soundOn);
    setState((previous) => {
      if (previous.dice < cost) return previous;
      return applyDiceRoll({ ...previous, dice: previous.dice - cost }, result, goldReward);
    });

    return { result, message: diceRollMessage(result, goldReward) };
  };

  const collectGolden = (event?: MouseEvent<HTMLButtonElement>) => {
    if (!golden) return;
    goldenRef.current = null;
    setGolden(null);
    const current = stateRef.current;
    playSound('golden', current.soundOn);

    if (golden.bonus) {
      const gains = stormDieReward(current);
      setState((previous) => addFestivalPoints(collectStormDie(previous), 20));
      // Every storm die must visibly pay out, or the rain feels like decoration.
      if (event) {
        const id = particleId.current + 1;
        particleId.current = id;
        setParticles((previous) => [...previous, {
          id,
          x: event.clientX,
          y: event.clientY,
          value: gains.players,
        }]);
        window.setTimeout(() => {
          setParticles((previous) => previous.filter((item) => item.id !== id));
        }, 950);
      }
      if (stormQueue.current.length === 0) scheduleGolden();
      return;
    }

    const effect = pickGoldenEffect();
    const targetId = effect.id === 'buildingSpecial' ? pickBuildingSpecial(current) : null;
    setState((previous) => addFestivalPoints(applyGoldenEffect(previous, effect, targetId), 20));

    const target = targetId ? buildingsData.find((entry) => entry.id === targetId) : null;
    pushEvent('/icons/golden-d20.svg', `Dado Dourado: ${effect.name}.`);
    pushToast({
      title: effect.name,
      desc: target ? `${target.name} ganhou cópias grátis!` : effect.desc,
      icon: '/icons/golden-d20.svg',
    });

    if (effect.spawns) {
      const now = Date.now();
      const count = getStormCount(current, effect.spawns);
      stormQueue.current = Array.from(
        { length: count },
        (_, index) => now + 700 + index * 1000,
      );
    } else {
      scheduleGolden();
    }
  };

  /* ---------------- garden actions ---------------- */
  const plantSeed = (index: number, seedId: string) => {
    const next = tryPlantSeed(stateRef.current, index, seedId);
    if (!next) return;
    playSound('buy', stateRef.current.soundOn);
    setState(next);
  };

  const harvestPlot = (index: number) => {
    const result = tryHarvestPlot(stateRef.current, index);
    if (!result) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(addFamiliarXp(addFestivalPoints(result.state, 10), FAMILIAR_XP_HARVEST));
    pushToast({ title: 'Trama colhida', desc: result.message, icon: '/icons/scroll.svg' });
    if (result.hybrid) {
      pushToast({
        title: 'Híbrido descoberto',
        desc: `${result.hybrid.name} agora pode ser plantada.`,
        icon: result.hybrid.icon,
      });
    }
  };

  const speedPlot = (index: number) => {
    const next = trySpeedPlot(stateRef.current, index);
    if (!next) return;
    playSound('click', stateRef.current.soundOn);
    setState(next);
  };

  /* ---------------- familiar, festival e panteão ---------------- */
  const pickFamiliarAura = (id: string) => {
    const next = setFamiliarAura(stateRef.current, id);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
  };

  const claimTier = (id: string) => {
    const result = claimFestivalTier(stateRef.current, id);
    if (!result) return;
    playSound('golden', result.state.soundOn);
    setState(result.state);
    pushToast({ title: 'Festival do Mês', desc: result.message, icon: '/icons/crown.svg' });
  };

  const seatGod = (godId: string, slot: number) => {
    const next = trySeatGod(stateRef.current, godId, slot);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
  };

  const clearGod = (slot: number) => {
    const next = clearPantheonSlot(stateRef.current, slot);
    if (!next) return;
    playSound('click', stateRef.current.soundOn);
    setState(next);
  };

  /* ---------------- menu actions ---------------- */
  const openModal = (next: ModalId) => {
    if (next === 'settings') setSaveText(serializeSave(stateRef.current));
    setModal(next);
  };

  const toggleSound = () => {
    setState((previous) => ({ ...previous, soundOn: !previous.soundOn }));
  };

  const setNotation = (notation: GameState['notation']) => {
    setState((previous) => ({ ...previous, notation }));
  };

  const toggleHighContrast = () => {
    setState((previous) => ({ ...previous, highContrast: !previous.highContrast }));
  };

  const toggleReducedMotion = () => {
    setState((previous) => ({ ...previous, reducedMotion: !previous.reducedMotion }));
  };

  const saveNow = () => {
    saveGame(stateRef.current);
    setSavedAt(Date.now());
    pushToast({ title: 'Save gravado', desc: 'O progresso foi gravado agora neste navegador.', icon: '/icons/gear.svg' });
  };

  const importSave = (raw: string): string | null => {
    try {
      const next = normalizeSave(JSON.parse(raw));
      if (!next) return 'Esse texto não parece um save válido.';
      skipSave.current = true;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...next, activeBoosts: [] }));
      window.location.reload();
      return null;
    } catch {
      return 'Não foi possível ler esse save. Verifique se copiou o texto completo.';
    }
  };

  const importSaveFromLink = async (url: string): Promise<string | null> => {
    const result = await importSaveFromUrl(url);
    if (!result.state) return result.error ?? 'Não foi possível importar.';
    skipSave.current = true;
    // Link do MantleDB: o mesmo endereço vira a nuvem deste navegador, então o save
    // importado passa a ser sincronizado nele a cada 2 segundos.
    if (result.cloud) {
      setCloudConfig(result.cloud);
      cloudConfigRef.current = result.cloud;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...result.state, activeBoosts: [] }));
    window.location.reload();
    return null;
  };

  const connectCloud = async (): Promise<string | null> => {
    // Cria uma nova URL de save na nuvem (namespace não-reivindicado, caminho UUID).
    const url = createCloudSaveUrl();
    const config: CloudSaveConfig = { provider: 'mantle', url };
    const result = await pushCloudSave(config, stateRef.current);
    if (!result.ok) {
      setCloudStatus(`Erro ao criar save na nuvem: ${result.error}`);
      return result.error ?? 'Erro ao criar save na nuvem.';
    }
    cloudConfigRef.current = config;
    cloudReady.current = true;
    cloudConflictRef.current = null;
    setCloudConflict(null);
    setCloudConfig(config);
    setCloudUrl(url);
    lastSaveAt.current = Date.now();
    setCloudStatus('Save na nuvem criado e sincronizado.');
    return null;
  };

  const disconnectCloud = () => {
    cloudConfigRef.current = null;
    cloudConflictRef.current = null;
    setCloudConflict(null);
    clearCloudConfig();
    setCloudUrl('');
    setCloudStatus('Desconectado da nuvem.');
  };

  const buyForeman = () => {
    const next = tryBuyForeman(stateRef.current);
    if (!next) return;
    playSound('upgrade', stateRef.current.soundOn);
    setState(next);
    pushToast({
      title: 'Contramestre contratado',
      desc: 'Ele assume as compras repetitivas da taverna. Nível ' + next.foreman + ' de 4.',
      icon: '/icons/artificer.svg',
    });
  };

  const chooseCampaignRule = (ruleId: string | null) => {
    const next = setPendingCampaignRule(stateRef.current, ruleId);
    if (!next) return;
    playSound('click', stateRef.current.soundOn);
    setState(next);
  };

  const claimDailyChallenge = () => {
    const next = claimDaily(stateRef.current);
    if (!next) return;
    playSound('golden', stateRef.current.soundOn);
    setState(next);
    pushToast({
      title: 'Mesa do Dia',
      desc: '+1 Dado de Artífice e produção x3 por 3 minutos.',
      icon: '/icons/trophy.svg',
    });
  };

  const claimLoginReward = () => {
    const current = stateRef.current;
    const status = getDailyRewardStatus(current);
    const next = claimDailyReward(current);
    if (!next) return;
    const label = getDailyRewardLabel(current, status.cycleDay);
    stateRef.current = next;
    playSound('golden', current.soundOn);
    setState(next);
    setModal(null);
    pushToast({
      title: `Recompensa diária · dia ${status.cycleDay}`,
      desc: `+${label} na taverna.`,
      icon: '/icons/gold.svg',
    });
  };

  const handleClaimQuest = (id: string) => {
    const current = stateRef.current;
    const quest = questsData.find((entry) => entry.id === id);
    const next = claimQuest(current, id);
    if (!next || !quest) return;
    stateRef.current = next;
    playSound('upgrade', current.soundOn);
    setState(next);
    pushToast({
      title: `Missão concluída: ${quest.name}`,
      desc: `Recompensa coletada: ${quest.rewardDesc}.`,
      icon: '/icons/scroll.svg',
    });
  };

  const resetSave = () => {
    if (!window.confirm('Apagar todo o progresso e começar do zero? Essa ação não pode ser desfeita.')) return;
    skipSave.current = true;
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(LEGACY_SAVE_KEY);
    } catch {
      /* ignore storage errors */
    }
    window.location.reload();
  };

  return (
    <div className="app">
      <ResourceBar state={state} onOpen={openModal} savedAt={savedAt} multiTab={multiTab} />

      <AdvisorDock state={state} onBuy={(id) => buyBuilding(id, 1)} onOpen={() => openModal('advisor')} />

      {nextStep ? (
        <button
          type="button"
          className={`next-step${nextStep.tone === 'warning' ? ' warning' : ''}`}
          onClick={() => openModal(adviceModal(nextStep))}
          title={nextStep.text}
        >
          <img src="/icons/lute.svg" alt="" className="game-icon" />
          <span className="next-step-body">
            <span className="next-step-title">{nextStep.title}</span>
            <span className="next-step-text">{nextStep.text}</span>
          </span>
          <span className="next-step-go">{adviceAction(nextStep)}</span>
        </button>
      ) : null}

      <div className="layout">
        <ClickerArea
          state={state}
          onClick={handleClick}
          onOpen={openModal}
          onPopLarva={popLarvaHandler}
        />
        <Shop
          state={state}
          buildings={buildingsData}
          upgrades={upgradesData}
          quests={questsData}
          buyAmount={buyAmount}
          onBuyAmountChange={setBuyAmount}
          onBuyBuilding={buyBuilding}
          onSellBuilding={sellBuilding}
          onBuyUpgrade={buyUpgrade}
          onBuyAllUpgrades={buyAllUpgrades}
          onClaimQuest={handleClaimQuest}
        />
      </div>

      <NewsTicker />

      {particles.map((particle) => (
        <div
          className="floating-text"
          key={particle.id}
          aria-hidden="true"
          style={{ left: particle.x, top: particle.y }}
        >
          +{formatNumber(particle.value)}
        </div>
      ))}

      {undo ? (
        <div className="undo-bar" role="status">
          <span>{undo.kind === 'venda' ? 'Venda feita' : 'Compra feita'}: {undo.label}.</span>
          <button type="button" className="btn btn-ghost" onClick={undoPurchase}>Desfazer</button>
        </div>
      ) : null}

      <div className="sr-only" role="status" aria-live="polite">{announcement}</div>

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div className="toast" key={toast.id}>
            <img src={toast.icon} alt="" className="toast-icon" />
            <div>
              <div className="toast-title">{toast.title}</div>
              <div className="toast-desc">{toast.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {golden ? (
        <GoldenDice x={golden.x} y={golden.y} bonus={golden.bonus} onCollect={collectGolden} />
      ) : null}

      {boss ? (
        <BossFight
          boss={boss}
          state={state}
          onHit={hitBoss}
          onTaunt={tauntBoss}
          onRitual={ritualBoss}
        />
      ) : null}

      {state.pest ? <GoblinPest pest={state.pest} onHit={hitPest} raised={boss !== null} /> : null}

      {modal === 'garden' ? (
        <GardenModal
          state={state}
          onPlant={plantSeed}
          onHarvest={harvestPlot}
          onSpeed={speedPlot}
          onTutorial={startGardenTutorial}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'studio' ? (
        <StudioModal
          state={state}
          onBuy={buyStudio}
          onTutorial={() => setStudioStep(0)}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'familiar' ? (
        <FamiliarModal state={state} onPickAura={pickFamiliarAura} onClose={() => setModal(null)} />
      ) : null}

      {modal === 'festival' ? (
        <FestivalModal state={state} onClaim={claimTier} onClose={() => setModal(null)} />
      ) : null}

      {modal === 'pantheon' ? (
        <PantheonModal
          state={state}
          onSeat={seatGod}
          onClear={clearGod}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'research' ? (
        <ResearchModal state={state} onStart={startProject} onClose={() => setModal(null)} />
      ) : null}

      {modal === 'prestige' ? (
        <PrestigeTree
          state={state}
          onBuyPrestige={buyPrestige}
          onPrestige={() => setResetPrompt('prestige')}
          onOpenPublish={() => setModal('publish')}
          onChooseRule={chooseCampaignRule}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'publish' ? (
        <PublishModal
          state={state}
          onPublish={() => setResetPrompt('publish')}
          onOpenEditora={() => setModal('editora')}
          onBuyForeman={buyForeman}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'editora' ? (
        <EditoraModal state={state} onBuy={buyEditorial} onClose={() => setModal('publish')} />
      ) : null}

      {modal === 'artifice' ? (
        <ArtificeModal state={state} onBuy={buyMastery} onClose={() => setModal(null)} />
      ) : null}

      {modal === 'minigame' ? (
        <DiceMinigame
          state={state}
          onSpin={spinDice}
          onEquip={equipDie}
          onTutorial={() => setDiceStep(0)}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'achievements' ? (
        <AchievementsModal state={state} onClose={() => setModal(null)} />
      ) : null}

      {modal === 'stats' ? (
        <StatsModal state={state} onClose={() => setModal(null)} />
      ) : null}

      {modal === 'advisor' ? (
        <AdvisorModal state={state} onClose={() => setModal(null)} />
      ) : null}

      {modal === 'settings' ? (
        <SettingsModal
          state={state}
          saveText={saveText}
          cloudStatus={cloudStatus}
          onToggleSound={toggleSound}
          onImport={importSave}
          onImportUrl={importSaveFromLink}
          cloudUrl={cloudUrl}
          cloudConflict={cloudConflict !== null}
          onResolveCloudConflict={resolveCloudConflict}
          savedAt={savedAt}
          onSaveNow={saveNow}
          onSetNotation={setNotation}
          onToggleHighContrast={toggleHighContrast}
          onToggleReducedMotion={toggleReducedMotion}
          onConnectCloud={connectCloud}
          onDisconnectCloud={disconnectCloud}
          onReset={resetSave}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'chronicle' ? (
        <ChronicleModal
          state={state}
          recentEvents={eventLog}
          onClaimDaily={claimDailyChallenge}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'daily' ? (
        <DailyReward
          state={state}
          onClaim={claimLoginReward}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'help' ? (
        <HelpModal
          onStartTutorial={() => {
            setGardenStep(null);
            setModal(null);
            setTutorialStep(0);
          }}
          onClose={() => setModal(null)}
        />
      ) : null}

      {resetPrompt ? (
        <ResetModal
          kind={resetPrompt}
          state={state}
          onConfirm={resetPrompt === 'prestige' ? doPrestige : doPublish}
          onClose={() => setResetPrompt(null)}
        />
      ) : null}

      {offlineReport ? (
        <OfflineModal report={offlineReport} onClose={() => setOfflineReport(null)} />
      ) : null}

      {tutorialStep !== null && tutorialSteps[tutorialStep] ? (
        <Tutorial
          steps={tutorialSteps}
          step={tutorialStep}
          onNext={tutorialNext}
          onPrev={tutorialPrev}
          onClose={finishTutorial}
        />
      ) : null}

      {gardenStep !== null && gardenTutorialSteps[gardenStep] ? (
        <Tutorial
          steps={gardenTutorialSteps}
          step={gardenStep}
          label="Grimório"
          onNext={gardenNext}
          onPrev={gardenPrev}
          onClose={finishGardenTutorial}
        />
      ) : null}

      {diceStep !== null && diceTutorialSteps[diceStep] ? (
        <Tutorial
          steps={diceTutorialSteps}
          step={diceStep}
          label="Mesa de Dados"
          onNext={diceNext}
          onPrev={dicePrev}
          onClose={finishDiceTutorial}
        />
      ) : null}

      {studioStep !== null && studioTutorialSteps[studioStep] ? (
        <Tutorial
          steps={studioTutorialSteps}
          step={studioStep}
          label="Estúdio"
          onNext={studioNext}
          onPrev={studioPrev}
          onClose={finishStudioTutorial}
        />
      ) : null}

    </div>
  );
}
