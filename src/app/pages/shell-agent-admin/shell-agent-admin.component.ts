import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { WEBSITE_VERSION } from '../../version';
import { IconComponent } from '../../icon.component';

const API = location.hostname === 'localhost' ? 'http://127.0.0.1:8000' : 'https://api.astelverse.com';
const SESSION_KEY = 'shellAgentAdminSession';

interface Overview { [k: string]: number; }
interface AccountRow {
  id: number; email: string | null; username: string; display_name: string; email_verified: number;
  is_admin: number; active: number; approved: number; created_at: string; last_seen_at: string | null;
  tokens: number; requests: number; last_request_at: string | null;
}
interface VersionRow { id: number; component: string; version: string; notes: string | null; created_at: string; updated_at: string; }
interface ConfiguredModel { provider: string; model: string; ready: boolean; default: boolean; }
interface ModelRow {
  provider: string; model: string; ok_calls: number; failed_calls: number;
  input_tokens: number; cached_tokens: number; output_tokens: number;
  last_ok_at: string | null; last_error_at: string | null; last_status: string | null;
  last_error_kind: string | null; last_error: string | null;
  limits: Record<string, string> | null; limits_at: string | null;
}
interface LogEvent { n: number; ts: string; session: string; event: string; [k: string]: any; }
interface LogPage {
  days: string[]; day: string; events: LogEvent[]; event_types: string[]; next_before: number | null; total: number;
}
type Tab = 'overview' | 'requests' | 'accounts' | 'versions' | 'models' | 'logs';
interface RequestPage { requests: RequestRow[]; page: number; page_size: number; total: number; pages: number; }
interface RequestRow {
  id: number; created_at: string; user_id: number | null; user: string | null; text: string;
  status: string; steps: number; provider: string | null; client_os: string | null; commands_run: number;
}

/**
 * Shell Agent admin: sign in with an administrator account (no sign-up; accounts are
 * made on the server), then see the numbers, every account and what people asked.
 */
@Component({
  selector: 'app-shell-agent-admin',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe, IconComponent],
  templateUrl: './shell-agent-admin.component.html',
  styleUrl: './shell-agent-admin.component.css',
})
export class ShellAgentAdminComponent implements OnInit {
  private http = inject(HttpClient);

  readonly tabs: [Tab, string][] = [
    ['overview', 'Overview'], ['requests', 'Requests'], ['accounts', 'Accounts'],
    ['versions', 'Versions'], ['models', 'Models'], ['logs', 'Logs'],
  ];
  tab = signal<Tab>('overview');
  reqPage = signal(1);
  reqPages = signal(1);
  reqTotal = signal(0);
  reqPageSize = 25;

  signedIn = signal(false);
  busy = signal(false);
  error = signal('');
  overview = signal<Overview | null>(null);
  accounts = signal<AccountRow[]>([]);
  requests = signal<RequestRow[]>([]);
  filterUser = signal<AccountRow | null>(null);
  detail = signal<any>(null);
  confirmToggle = signal<number | null>(null);
  versions = signal<VersionRow[]>([]);
  readonly websiteVersion = WEBSITE_VERSION;
  apiVersion = signal('');                         // what the running API reports
  configured = signal<ConfiguredModel[]>([]);
  models = signal<ModelRow[]>([]);
  modelDays = 30;
  logs = signal<LogEvent[]>([]);
  logDays = signal<string[]>([]);
  logTypes = signal<string[]>([]);
  logMore = signal<number | null>(null);
  logOpen = signal<number | null>(null);         // line number of the event shown in full
  logFilter = { day: '', event: '', session: '', q: '' };
  editing = signal<number | null>(null);          // version row being edited (0 = new)
  confirmDeleteVersion = signal<number | null>(null);
  vForm = { component: 'terminal', version: '', notes: '' };
  readonly components = ['terminal', 'api', 'website'];

  email = '';
  password = '';

  readonly stats: [string, string, string][] = [
    ['waiting', 'Waiting for approval', 'clock'], ['users', 'Users', 'accounts'], ['verified', 'Email confirmed', 'mail'],
    ['new_7d', 'New (7 days)', 'user'], ['active_7d', 'Active (7 days)', 'power'], ['tokens', 'Tokens', 'key'],
    ['requests_24h', 'Requests (24 h)', 'requests'], ['requests_7d', 'Requests (7 days)', 'requests'],
    ['requests_total', 'Requests (all)', 'chart'], ['commands_run', 'Commands run', 'terminal'],
    ['commands_blocked', 'Commands blocked', 'ban'],
  ];

  async ngOnInit() {
    const fromUrl = location.hash.slice(1) as Tab;            // #requests keeps the section on reload
    if (this.tabs.some(t => t[0] === fromUrl)) this.tab.set(fromUrl);
    if (localStorage.getItem(SESSION_KEY)) {
      await this.run(() => this.load());
    }
  }

  /** Open a section of the menu and load what it shows. */
  async go(t: Tab) {
    this.tab.set(t);
    // The full path, not just '#tab': with <base href="/"> a bare '#tab' resolves to the
    // home page ('/#tab'), so a reload would open the home page.
    history.replaceState(history.state, '', location.pathname + location.search + '#' + t);
    this.detail.set(null);
    await this.run(() => this.loadTab());
  }

  tabName(): string {
    return (this.tabs.find(t => t[0] === this.tab())?.[1] || '').toLowerCase();
  }

  refresh() {
    return this.run(() => this.loadTab());
  }

  private async loadTab() {
    switch (this.tab()) {
      case 'overview': {
        const [o, v] = await Promise.all([
          this.call<Overview>('GET', '/v1/admin/overview'),
          this.call<{ versions: VersionRow[] }>('GET', '/v1/admin/versions'),
        ]);
        this.overview.set(o);
        this.versions.set(v.versions);
        break;
      }
      case 'requests': await this.loadRequests(); break;
      case 'accounts': {
        const [o, a] = await Promise.all([
          this.call<Overview>('GET', '/v1/admin/overview'),
          this.call<{ accounts: AccountRow[] }>('GET', '/v1/admin/accounts'),
        ]);
        this.overview.set(o);
        this.accounts.set(a.accounts);
        break;
      }
      case 'versions':
        this.versions.set((await this.call<{ versions: VersionRow[] }>('GET', '/v1/admin/versions')).versions);
        break;
      case 'models': await this.loadModels(); break;
      case 'logs': await this.loadLogs(); break;
    }
  }

  async goPage(page: number) {
    this.reqPage.set(Math.max(1, page));
    this.detail.set(null);
    await this.run(() => this.loadRequests());
  }

  isMain(component: string): boolean {
    return this.components.includes(component);
  }

  hasPart(component: string): boolean {
    return this.versions().some(v => v.component === (component || '').trim().toLowerCase());
  }

  async signin() {
    await this.run(async () => {
      const r = await this.call<{ session: string }>('POST', '/v1/auth/login', { email: this.email, password: this.password });
      localStorage.setItem(SESSION_KEY, r.session);
      this.password = '';
      await this.load();
    });
  }

  async signout() {
    try { await this.call('POST', '/v1/auth/logout'); } catch { /* signed out locally anyway */ }
    localStorage.removeItem(SESSION_KEY);
    this.signedIn.set(false);
    this.detail.set(null);
  }

  /** After sign-in: the open section, plus the waiting-for-approval count for the menu. */
  async load() {
    this.overview.set(await this.call<Overview>('GET', '/v1/admin/overview'));
    await this.loadTab();
    this.call<{ version?: string }>('GET', '/health')
      .then(h => this.apiVersion.set(h.version || 'older than 1.1.0'), () => this.apiVersion.set('?'));
    this.signedIn.set(true);
  }

  async loadModels() {
    const m = await this.call<{ configured: ConfiguredModel[]; models: ModelRow[] }>(
      'GET', `/v1/admin/models?days=${this.modelDays}`);
    this.configured.set(m.configured);
    this.models.set(m.models);
  }

  async loadLogs(older = false) {
    const f = this.logFilter;
    const p = new URLSearchParams({ day: f.day, event: f.event, session: f.session, q: f.q, limit: '100' });
    if (older && this.logMore() !== null) p.set('before', String(this.logMore()));
    const r = await this.call<LogPage>('GET', `/v1/admin/logs?${p}`);
    this.logDays.set(r.days);
    this.logTypes.set(r.event_types);
    f.day = r.day;
    this.logs.set(older ? [...this.logs(), ...r.events] : r.events);
    this.logMore.set(r.next_before);
  }

  showLogs(older = false) {
    return this.run(() => this.loadLogs(older));
  }

  async logsBy(session: string) {
    this.logFilter.session = session;
    await this.run(() => this.loadLogs());
  }

  isProblem(e: LogEvent): boolean {
    return e.event === 'error' || e.event === 'safety_block' || (e.event === 'check' && e['kind'] !== 'retry');
  }

  /** One line about an event, for the table. */
  summary(e: LogEvent): string {
    const s = (v: any) => (v === undefined || v === null ? '' : typeof v === 'string' ? v : JSON.stringify(v));
    switch (e.event) {
      case 'session_start': return [e['provider'], e['model'], e['user'], e['context']?.os].filter(Boolean).join(' · ');
      case 'user_message': return s(e['text']);
      case 'llm_request': return `${s(e['provider'])} ${s(e['mode'])}, ${s(e['messages'] ?? e['items'])} messages`;
      case 'llm_reply': {
        const t = e['tokens'] || {};
        const calls = (e['calls'] || []).map((c: any) => c.name || c.tool || c).join(', ');
        return `${s(e['provider'])}: ${t.prompt ?? t.input ?? 0} in / ${t.output ?? 0} out` +
          (e['seconds'] ? `, ${e['seconds']} s` : '') + (calls ? ` → ${calls}` : ` → ${s(e['answer']).slice(0, 120)}`);
      }
      case 'tool_step': return `${s(e['tool'])} ${s(e['args']?.command ?? e['args']?.path ?? e['args']?.pattern ?? '')}` +
        (e['risk'] && e['risk'] !== 'normal' ? ` [${e['risk']}]` : '');
      case 'tool_result': return [e['tool'], e['declined'] ? 'declined' : '', e['is_error'] ? 'error' : '',
        e['chars'] !== undefined ? `${e['chars']} chars` : ''].filter(Boolean).join(' · ');
      case 'answer': return s(e['text']);
      case 'error': return s(e['message']);
      case 'check': return `${s(e['kind'])}: ${s(e['detail'])}`;
      case 'safety_block': return `${s(e['command'])} (${s(e['reason'])})`;
      default: {
        const { n, ts, session, event, ...rest } = e;
        return JSON.stringify(rest).slice(0, 200);
      }
    }
  }

  full(e: LogEvent): string {
    const { n, ...rest } = e;
    return JSON.stringify(rest, null, 2);
  }

  /** "LLM_NO_CREDITS" -> "no credits" for the table. */
  words(kind: string | null): string {
    return (kind || '').replace(/^LLM_/, '').replace(/_/g, ' ').toLowerCase();
  }

  limitList(l: Record<string, string> | null): [string, string][] {
    return l ? Object.entries(l) : [];
  }

  async loadRequests(): Promise<void> {
    const u = this.filterUser();
    const p = new URLSearchParams({ page: String(this.reqPage()), page_size: String(this.reqPageSize) });
    if (u) p.set('user_id', String(u.id));
    const r = await this.call<RequestPage>('GET', `/v1/admin/requests?${p}`);
    if (r.page > r.pages && r.total > 0) {                 // the page no longer exists (fewer rows now)
      this.reqPage.set(r.pages);
      return this.loadRequests();
    }
    this.requests.set(r.requests);
    this.reqPage.set(r.page);
    this.reqPages.set(r.pages);
    this.reqTotal.set(r.total);
  }

  async showUser(a: AccountRow | null) {
    this.filterUser.set(a);
    this.reqPage.set(1);
    await this.go('requests');
  }

  async open(r: RequestRow) {
    await this.run(async () => this.detail.set(await this.call('GET', `/v1/admin/requests/${r.id}`)));
  }

  async toggle(a: AccountRow) {
    if (this.confirmToggle() !== a.id) {
      this.confirmToggle.set(a.id);
      return;
    }
    await this.run(async () => {
      await this.call('POST', `/v1/admin/accounts/${a.id}/active`, { active: !a.active });
      this.confirmToggle.set(null);
      await this.loadTab();
    });
  }

  latest(component: string): VersionRow | undefined {
    return this.versions().find(v => v.component === component);   // the list comes newest first
  }

  newVersion() {
    const t = this.latest('terminal');
    this.vForm = { component: 'terminal', version: '', notes: t?.notes || '' };
    this.editing.set(0);
    this.confirmDeleteVersion.set(null);
  }

  editVersion(v: VersionRow) {
    this.vForm = { component: v.component, version: v.version, notes: v.notes || '' };
    this.editing.set(v.id);
    this.confirmDeleteVersion.set(null);
  }

  async saveVersion() {
    const id = this.editing();
    await this.run(async () => {
      if (id) await this.call('PUT', `/v1/admin/versions/${id}`, this.vForm);
      else await this.call('POST', '/v1/admin/versions', this.vForm);
      this.editing.set(null);
      this.versions.set((await this.call<{ versions: VersionRow[] }>('GET', '/v1/admin/versions')).versions);
    });
  }

  async deleteVersion(v: VersionRow) {
    if (this.confirmDeleteVersion() !== v.id) {
      this.confirmDeleteVersion.set(v.id);
      return;
    }
    await this.run(async () => {
      await this.call('DELETE', `/v1/admin/versions/${v.id}`);
      this.confirmDeleteVersion.set(null);
      this.versions.set((await this.call<{ versions: VersionRow[] }>('GET', '/v1/admin/versions')).versions);
    });
  }

  async approve(a: AccountRow, approved: boolean) {
    await this.run(async () => {
      await this.call('POST', `/v1/admin/accounts/${a.id}/approve`, { approved });
      await this.loadTab();
    });
  }

  status(a: AccountRow): string {
    if (!a.active) return 'disabled';
    if (a.email && !a.email_verified) return 'email not confirmed';
    if (!a.approved) return 'waiting for approval';
    return 'active';
  }

  args(json: string | null): string {
    try {
      const a = JSON.parse(json || '{}');
      return a.command || a.path || a.pattern || JSON.stringify(a);
    } catch { return json || ''; }
  }

  private async run(fn: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
    } catch (e) {
      if (e instanceof HttpErrorResponse && (e.status === 401 || e.status === 403)) {
        localStorage.removeItem(SESSION_KEY);
        this.signedIn.set(false);
      }
      this.error.set(this.message(e));
    } finally {
      this.busy.set(false);
    }
  }

  private message(e: unknown): string {
    if (e instanceof HttpErrorResponse) {
      if (e.status === 0) return 'Cannot reach the Shell Agent server.';
      if (typeof e.error?.detail === 'string') return e.error.detail;
    }
    return 'Something went wrong. Please try again.';
  }

  private call<T = any>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: object): Promise<T> {
    const session = localStorage.getItem(SESSION_KEY);
    const headers: Record<string, string> = session ? { Authorization: `Bearer ${session}` } : {};
    return firstValueFrom(this.http.request<T>(method, API + path, { body, headers }));
  }
}
