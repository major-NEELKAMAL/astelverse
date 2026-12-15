import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { WEBSITE_VERSION } from '../../version';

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
  imports: [FormsModule, DatePipe, DecimalPipe],
  templateUrl: './shell-agent-admin.component.html',
  styleUrl: './shell-agent-admin.component.css',
})
export class ShellAgentAdminComponent implements OnInit {
  private http = inject(HttpClient);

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
  editing = signal<number | null>(null);          // version row being edited (0 = new)
  confirmDeleteVersion = signal<number | null>(null);
  vForm = { component: 'terminal', version: '', notes: '' };
  readonly components = ['terminal', 'api', 'website'];

  email = '';
  password = '';

  readonly stats: [string, string][] = [
    ['waiting', 'Waiting for approval'], ['users', 'Users'], ['verified', 'Email confirmed'], ['new_7d', 'New (7 days)'], ['active_7d', 'Active (7 days)'],
    ['tokens', 'Tokens'], ['requests_24h', 'Requests (24 h)'], ['requests_7d', 'Requests (7 days)'],
    ['requests_total', 'Requests (all)'], ['commands_run', 'Commands run'], ['commands_blocked', 'Commands blocked'],
  ];

  async ngOnInit() {
    if (localStorage.getItem(SESSION_KEY)) {
      await this.run(() => this.load());
    }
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

  async load() {
    const [o, a] = await Promise.all([
      this.call<Overview>('GET', '/v1/admin/overview'),
      this.call<{ accounts: AccountRow[] }>('GET', '/v1/admin/accounts'),
    ]);
    this.overview.set(o);
    this.accounts.set(a.accounts);
    this.versions.set((await this.call<{ versions: VersionRow[] }>('GET', '/v1/admin/versions')).versions);
    await this.loadModels();
    this.call<{ version?: string }>('GET', '/health')
      .then(h => this.apiVersion.set(h.version || 'older than 1.1.0'), () => this.apiVersion.set('?'));
    await this.loadRequests();
    this.signedIn.set(true);
  }

  async loadModels() {
    const m = await this.call<{ configured: ConfiguredModel[]; models: ModelRow[] }>(
      'GET', `/v1/admin/models?days=${this.modelDays}`);
    this.configured.set(m.configured);
    this.models.set(m.models);
  }

  /** "no_credits" -> "no credits" for the table. */
  words(kind: string | null): string {
    return (kind || '').replace(/_/g, ' ');
  }

  limitList(l: Record<string, string> | null): [string, string][] {
    return l ? Object.entries(l) : [];
  }

  async loadRequests() {
    const u = this.filterUser();
    const r = await this.call<{ requests: RequestRow[] }>('GET', `/v1/admin/requests?limit=100${u ? '&user_id=' + u.id : ''}`);
    this.requests.set(r.requests);
  }

  async showUser(a: AccountRow | null) {
    this.filterUser.set(a);
    this.detail.set(null);
    await this.run(() => this.loadRequests());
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
      await this.load();
    });
  }

  async run2() {
    await this.run(() => this.load());
  }

  latest(component: string): VersionRow | undefined {
    return this.versions().find(v => v.component === component);   // the list comes newest first
  }

  newVersion() {
    this.vForm = { component: 'terminal', version: '', notes: '' };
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
      await this.load();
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
