/**
 * Transporte entre o navegador e o backend Google Apps Script.
 *
 * - Em produção (HtmlService), usa google.script.run.api(acao, payloadJSON).
 * - Em desenvolvimento/testes locais, usa POST /__gas (servidor de emulação do Vite).
 */

declare global {
  interface Window {
    google?: {
      script?: {
        run: any;
        host?: any;
      };
    };
  }
}

const TOKEN_KEY = 'cnj_tjac_token';
const EDICAO_KEY = 'cnj_tjac_edicao';

let memoryToken: string | null = null;
let memoryEdicao: string | null = null;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* localStorage indisponível (iframe restrito) — mantém só em memória */
  }
}

export function getToken(): string | null {
  return memoryToken ?? safeGet(TOKEN_KEY);
}
export function setToken(token: string | null) {
  memoryToken = token;
  safeSet(TOKEN_KEY, token);
}

export function getEdicao(): string {
  return memoryEdicao ?? safeGet(EDICAO_KEY) ?? '';
}
export function setEdicao(edicao: string) {
  memoryEdicao = edicao;
  safeSet(EDICAO_KEY, edicao);
}

export interface GasResponse<T = any> {
  data: T;
  error: { message: string; code?: string } | null;
  count?: number | null;
}

const isGas = () => typeof window !== 'undefined' && !!window.google?.script?.run;

export async function callGas<T = any>(action: string, payload: Record<string, any> = {}): Promise<GasResponse<T>> {
  const envelope = JSON.stringify({ action, payload, token: getToken(), edicao: getEdicao() });

  let raw: string;
  try {
    if (isGas()) {
      raw = await new Promise<string>((resolve, reject) => {
        window.google!.script!.run
          .withSuccessHandler((r: string) => resolve(r))
          .withFailureHandler((e: any) => reject(e))
          .api(envelope);
      });
    } else {
      const res = await fetch('/__gas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: envelope,
      });
      raw = await res.text();
    }
  } catch (e: any) {
    return { data: null as any, error: { message: e?.message || String(e) || 'Falha de comunicação com o servidor' } };
  }

  let parsed: GasResponse<T>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { data: null as any, error: { message: 'Resposta inválida do servidor' } };
  }

  if (parsed.error?.code === 'SESSION_EXPIRED') {
    setToken(null);
    window.dispatchEvent(new CustomEvent('cnj:session-expired'));
  }
  return parsed;
}

/** Lê um File/Blob como base64 (sem o prefixo data:). */
export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.substring(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Edição selecionada (para textos de relatórios/exportações). */
export function edicaoAtual(): string {
  return getEdicao() || '2027';
}
