/**
 * Cliente compatível com a API do supabase-js usada pelo sistema, mas que
 * conversa com o backend Google Apps Script (Planilha Google + Google Drive).
 *
 * Mantém a mesma interface (supabase.from(...).select().eq()...), de modo que
 * as telas originais funcionam sem reescrita. Toda regra de permissão é
 * aplicada no servidor (Apps Script) — este arquivo não concede acesso algum.
 */
import { callGas, fileToBase64, getToken, setToken } from '@/integrations/gas/transport';

export type AppUser = {
  id: string;
  email: string;
  nome?: string;
  role?: string;
  must_change_password?: boolean;
  user_metadata?: Record<string, any>;
};
export type AppSession = { access_token: string; user: AppUser };

type Filter = { op: string; col: string; value: any };
type Result<T = any> = { data: T; error: { message: string; code?: string } | null; count?: number | null };

class QueryBuilder<T = any> implements PromiseLike<Result<T>> {
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private columns = '*';
  private filters: Filter[] = [];
  private orders: { col: string; ascending: boolean }[] = [];
  private limitN: number | null = null;
  private rangeFrom: number | null = null;
  private rangeTo: number | null = null;
  private values: any = null;
  private singleMode: 'single' | 'maybeSingle' | null = null;
  private countMode: string | null = null;
  private head = false;
  private onConflict: string | null = null;

  constructor(private table: string) {}

  select(columns = '*', opts?: { count?: string; head?: boolean }) {
    // .insert(...).select() mantém a operação de escrita
    if (this.op === 'select') this.columns = columns || '*';
    if (opts?.count) this.countMode = opts.count;
    if (opts?.head) this.head = true;
    return this;
  }
  insert(values: any) {
    this.op = 'insert';
    this.values = values;
    return this;
  }
  upsert(values: any, opts?: { onConflict?: string }) {
    this.op = 'upsert';
    this.values = values;
    this.onConflict = opts?.onConflict || null;
    return this;
  }
  update(values: any) {
    this.op = 'update';
    this.values = values;
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  private f(op: string, col: string, value: any) {
    this.filters.push({ op, col, value });
    return this;
  }
  eq(col: string, value: any) { return this.f('eq', col, value); }
  neq(col: string, value: any) { return this.f('neq', col, value); }
  gt(col: string, value: any) { return this.f('gt', col, value); }
  gte(col: string, value: any) { return this.f('gte', col, value); }
  lt(col: string, value: any) { return this.f('lt', col, value); }
  lte(col: string, value: any) { return this.f('lte', col, value); }
  like(col: string, value: any) { return this.f('like', col, value); }
  ilike(col: string, value: any) { return this.f('ilike', col, value); }
  is(col: string, value: any) { return this.f('is', col, value); }
  in(col: string, value: any[]) { return this.f('in', col, value); }
  contains(col: string, value: any) { return this.f('contains', col, value); }
  match(obj: Record<string, any>) {
    Object.entries(obj).forEach(([k, v]) => this.f('eq', k, v));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, ascending: opts?.ascending !== false });
    return this;
  }
  limit(n: number) { this.limitN = n; return this; }
  range(from: number, to: number) { this.rangeFrom = from; this.rangeTo = to; return this; }
  single() { this.singleMode = 'single'; return this as unknown as QueryBuilder<any>; }
  maybeSingle() { this.singleMode = 'maybeSingle'; return this as unknown as QueryBuilder<any>; }

  private async execute(): Promise<Result<T>> {
    const res = await callGas('db', {
      table: this.table,
      op: this.op,
      columns: this.columns,
      filters: this.filters,
      orders: this.orders,
      limit: this.limitN,
      range: this.rangeFrom !== null ? [this.rangeFrom, this.rangeTo] : null,
      values: this.values,
      count: this.countMode,
      head: this.head,
      onConflict: this.onConflict,
    });
    if (res.error) return { data: null as any, error: res.error, count: null };
    let data: any = res.data;
    if (this.singleMode) {
      const arr = Array.isArray(data) ? data : data ? [data] : [];
      if (arr.length === 0) {
        if (this.singleMode === 'maybeSingle') return { data: null as any, error: null, count: res.count ?? null };
        return { data: null as any, error: { message: 'Nenhum registro encontrado', code: 'PGRST116' }, count: null };
      }
      if (arr.length > 1 && this.singleMode === 'single') {
        return { data: null as any, error: { message: 'Mais de um registro encontrado', code: 'PGRST116' }, count: null };
      }
      data = arr[0];
    }
    if (this.head) data = null;
    return { data, error: null, count: res.count ?? null };
  }

  then<R1 = Result<T>, R2 = never>(
    onfulfilled?: ((value: Result<T>) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: any) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

/* ─────────────────────────── Autenticação ─────────────────────────── */

type AuthListener = (event: string, session: AppSession | null) => void;
const listeners = new Set<AuthListener>();
let currentSession: AppSession | null = null;

function emit(event: string) {
  listeners.forEach((l) => {
    try { l(event, currentSession); } catch (e) { console.error(e); }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('cnj:session-expired', () => {
    currentSession = null;
    emit('SIGNED_OUT');
  });
}

const auth = {
  async getSession(): Promise<{ data: { session: AppSession | null }; error: any }> {
    const token = getToken();
    if (!token) return { data: { session: null }, error: null };
    if (currentSession && currentSession.access_token === token) return { data: { session: currentSession }, error: null };
    const res = await callGas('auth.me');
    if (res.error || !res.data) {
      setToken(null);
      currentSession = null;
      return { data: { session: null }, error: null };
    }
    currentSession = { access_token: token, user: res.data };
    return { data: { session: currentSession }, error: null };
  },
  async getUser(): Promise<{ data: { user: AppUser | null }; error: any }> {
    const { data } = await auth.getSession();
    return { data: { user: data.session?.user ?? null }, error: null };
  },
  async refreshUser(): Promise<AppUser | null> {
    const res = await callGas('auth.me');
    if (res.error || !res.data) return null;
    if (currentSession) currentSession = { ...currentSession, user: res.data };
    emit('USER_UPDATED');
    return res.data;
  },
  onAuthStateChange(cb: AuthListener) {
    listeners.add(cb);
    return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    const res = await callGas('auth.login', { email, password });
    if (res.error) return { data: { user: null, session: null }, error: res.error };
    setToken(res.data.token);
    currentSession = { access_token: res.data.token, user: res.data.user };
    emit('SIGNED_IN');
    return { data: { user: res.data.user, session: currentSession }, error: null };
  },
  async updateUser({ password, currentPassword }: { password: string; currentPassword?: string }) {
    const res = await callGas('auth.changePassword', { password, currentPassword });
    if (res.error) return { data: { user: null }, error: res.error };
    if (currentSession) currentSession = { ...currentSession, user: res.data };
    emit('USER_UPDATED');
    return { data: { user: res.data }, error: null };
  },
  async signOut() {
    try { await callGas('auth.logout'); } catch { /* ignora */ }
    setToken(null);
    currentSession = null;
    emit('SIGNED_OUT');
    return { error: null };
  },
};

/* ─────────────────────────── Armazenamento (Drive) ─────────────────────────── */

function storageFrom(bucket: string) {
  return {
    async upload(path: string, file: File | Blob, opts?: { upsert?: boolean; contentType?: string }) {
      const base64 = await fileToBase64(file);
      const res = await callGas('storage.upload', {
        bucket,
        path,
        base64,
        name: (file as File).name || path.split('/').pop(),
        mimeType: opts?.contentType || file.type || 'application/octet-stream',
        upsert: !!opts?.upsert,
      });
      return { data: res.error ? null : { path, fullPath: `${bucket}/${path}`, ...res.data }, error: res.error };
    },
    async remove(paths: string[]) {
      const res = await callGas('storage.remove', { bucket, paths });
      return { data: res.data, error: res.error };
    },
    async createSignedUrl(path: string, _expiresIn?: number) {
      const res = await callGas('storage.url', { bucket, path });
      return { data: res.error ? null : { signedUrl: res.data?.url }, error: res.error };
    },
    getPublicUrl(path: string) {
      return { data: { publicUrl: path } };
    },
    async download(path: string) {
      const res = await callGas('storage.download', { bucket, path });
      if (res.error) return { data: null, error: res.error };
      const bin = atob(res.data.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { data: new Blob([bytes], { type: res.data.mimeType }), error: null };
    },
  };
}

/* ─────────────────────────── Cliente exportado ─────────────────────────── */

export const supabase = {
  from: (table: string) => new QueryBuilder(table),
  rpc: async (fn: string, args: Record<string, any> = {}) => {
    const res = await callGas('rpc', { fn, args });
    return { data: res.data, error: res.error };
  },
  functions: {
    invoke: async (name: string, opts: { body?: any } = {}) => {
      const res = await callGas('fn', { name, body: opts.body ?? {} });
      return { data: res.data, error: res.error };
    },
  },
  storage: { from: storageFrom },
  auth,
  // Tempo real não existe no Apps Script: as telas já usam atualização periódica.
  channel: () => {
    const ch: any = { on: () => ch, subscribe: () => ch, unsubscribe: () => undefined };
    return ch;
  },
  removeChannel: () => undefined,
};

export type User = AppUser;
export type Session = AppSession;
