import { GameState } from '../types';
import { normalizeSave, serializeSave } from './save';

export interface CloudSaveConfig {
  provider: 'mantle';
  url: string; // full MantleDB entry URL, e.g. https://mantledb.sh/v2/tabletop-tavern/<uuid>
}

const CLOUD_CONFIG_KEY = 'tabletop-tavern-cloud-save-v1';
const NAMESPACE = 'tabletop-tavern';
const MANTLE_HOSTS = ['mantledb.sh', 'www.mantledb.sh'];

export function getCloudConfig(): CloudSaveConfig | null {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudSaveConfig>;
    if (typeof parsed.url !== 'string' || !parsed.url.trim()) return null;
    return { provider: 'mantle', url: parsed.url.trim() };
  } catch {
    return null;
  }
}

export function setCloudConfig(config: CloudSaveConfig): void {
  try {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(config));
  } catch {
    /* ignore */
  }
}

export function clearCloudConfig(): void {
  try {
    localStorage.removeItem(CLOUD_CONFIG_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Liga um link colado no jogo à sincronização automática.
 * Só links de entrada do MantleDB são graváveis, então só eles viram config de nuvem.
 */
export function cloudConfigFromUrl(url: string): CloudSaveConfig | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (!MANTLE_HOSTS.includes(parsed.hostname.toLowerCase())) return null;
  const segments = parsed.pathname.split('/').filter(Boolean);
  // https://mantledb.sh/v2/<namespace>/<entrada...>
  if (segments.length < 3 || segments[0] !== 'v2') return null;
  return {
    provider: 'mantle',
    url: `${parsed.origin}/v2/${segments[1]}/${segments.slice(2).join('/')}`,
  };
}

function randomId(): string {
  try {
    if (typeof crypto !== 'undefined') {
      if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      if (typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
      }
    }
  } catch {
    /* fall through */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Cria uma nova URL de save na nuvem (namespace não-reivindicado, caminho UUID). */
export function createCloudSaveUrl(): string {
  return `https://mantledb.sh/v2/${NAMESPACE}/${randomId()}`;
}

export interface CloudPullResult {
  state: GameState | null;
  /** Entrada nova ou vazia: não existe save na nuvem para proteger. */
  empty: boolean;
  error?: string;
}

export async function pullCloudSave(config: CloudSaveConfig): Promise<CloudPullResult> {
  try {
    // Sem cache: o navegador não pode devolver um save antigo como se fosse o atual.
    const response = await fetch(config.url, { cache: 'no-store' });
    if (response.status === 404 || response.status === 204) return { state: null, empty: true };
    if (!response.ok) return { state: null, empty: false, error: `HTTP ${response.status}` };
    const text = (await response.text()).trim();
    if (!text) return { state: null, empty: true };
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { state: null, empty: false, error: 'o conteúdo não é JSON' };
    }
    const state = normalizeSave(parsed);
    if (!state) return { state: null, empty: false, error: 'o conteúdo não parece um save da Taverna' };
    return { state, empty: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { state: null, empty: false, error: `falha de rede (${message})` };
  }
}

export async function pushCloudSave(
  config: CloudSaveConfig,
  state: GameState,
  options?: { keepalive?: boolean },
): Promise<{ ok: boolean; error?: string; status?: number }> {
  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: serializeSave(state),
      // Ao fechar ou trocar de aba o navegador pode matar a página no meio do
      // envio; keepalive deixa a requisição terminar em segundo plano.
      keepalive: options?.keepalive === true,
    });
    if (!response.ok) {
      let detail = '';
      try {
        const json = await response.json();
        detail =
          (typeof json?.error === 'string' && json.error) ||
          (typeof json?.message === 'string' && json.message) ||
          (typeof json?.details === 'string' && json.details) ||
          '';
      } catch {
        try {
          detail = (await response.text()).slice(0, 200);
        } catch {
          /* ignore */
        }
      }
      let error: string;
      if (response.status === 413) {
        error = 'Save muito grande (limite 64 KB da nuvem). O save local foi mantido.';
      } else if (response.status === 429) {
        error = 'Muitas requisições à nuvem. O save local foi mantido; tente em instantes.';
      } else {
        error = detail ? `${response.status} ${detail}` : `HTTP ${response.status}`;
      }
      return { ok: false, error, status: response.status };
    }
    return { ok: true, status: response.status };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Falha de rede: ${message}. Save local mantido.` };
  }
}

export interface ImportResult {
  state: GameState | null;
  error?: string;
  /** Preenchido quando o link é uma entrada do MantleDB: dá para continuar sincronizando nele. */
  cloud?: CloudSaveConfig;
}

export async function importSaveFromUrl(url: string): Promise<ImportResult> {
  const trimmed = url.trim();
  if (!trimmed) return { state: null, error: 'Cole uma URL.' };
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return { state: null, error: 'URL inválida.' };
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    return { state: null, error: 'A URL precisa começar com http:// ou https://.' };
  }
  try {
    const response = await fetch(trimmed, { cache: 'no-store' });
    if (!response.ok) return { state: null, error: `Não foi possível baixar: HTTP ${response.status}` };
    const text = await response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { state: null, error: 'O conteúdo não é um save JSON válido.' };
    }
    const next = normalizeSave(parsed);
    if (!next) return { state: null, error: 'Esse conteúdo não parece um save da Taverna.' };
    return { state: next, cloud: cloudConfigFromUrl(trimmed) ?? undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/cors|failed to fetch|network/i.test(message)) {
      return {
        state: null,
        error: 'Não foi possível ler a URL (CORS bloqueado). Use um link que permita leitura pública.',
      };
    }
    return { state: null, error: message };
  }
}
