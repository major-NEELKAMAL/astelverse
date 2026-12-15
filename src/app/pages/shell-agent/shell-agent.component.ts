import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { IconComponent } from '../../icon.component';

/** The Shell Agent server (shell-agent-api); a local one while developing with `ng serve`. */
const API = location.hostname === 'localhost' ? 'http://127.0.0.1:8000' : 'https://api.astelverse.com';
const SESSION_KEY = 'shellAgentSession';
const INSTALL = 'curl -fsSL https://raw.githubusercontent.com/major-NEELKAMAL/shell-agent-terminal/main/get.sh | bash';

type View = 'signin' | 'signup' | 'verify' | 'forgot' | 'reset' | 'account';

interface AgentToken {
  id: number;
  name: string;
  hint: string | null;
  created_at: string;
  last_used_at: string | null;
}

interface Account {
  email: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
  token_created_at: string | null;
  approved: boolean;
}

/**
 * Shell Agent page: how to install the terminal app, and an account area where
 * people sign up (email + password, confirmed with an emailed code), sign in,
 * reset a forgotten password, and create the token the terminal app asks for.
 */
@Component({
  selector: 'app-shell-agent',
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent],
  templateUrl: './shell-agent.component.html',
  styleUrl: './shell-agent.component.css',
})
export class ShellAgentComponent implements OnInit {
  private http = inject(HttpClient);

  readonly install = INSTALL;
  view = signal<View>('signin');
  busy = signal(false);
  error = signal('');
  notice = signal('');
  account = signal<Account | null>(null);
  tokens = signal<AgentToken[]>([]);
  maxTokens = signal(10);
  newToken = signal<(AgentToken & { token: string }) | null>(null);  // shown once, right after it is created
  confirmDelete = signal<number | null>(null);
  tokenName = '';
  copied = signal('');

  email = '';
  password = '';
  name = '';
  code = '';

  async ngOnInit() {
    if (localStorage.getItem(SESSION_KEY)) {
      try {
        this.account.set(await this.call<Account>('GET', '/v1/account'));
        this.view.set('account');
        await this.loadTokens();
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }

  go(view: View) {
    this.view.set(view);
    this.error.set('');
    this.notice.set('');
    this.code = '';
  }

  async signup() {
    await this.run(async () => {
      const r = await this.call<{ email: string; minutes: number }>('POST', '/v1/auth/signup',
        { email: this.email, password: this.password, name: this.name });
      this.email = r.email;
      this.go('verify');
      this.notice.set(`We sent a 6-digit code to ${r.email}. It works for ${r.minutes} minutes.`);
    });
  }

  async verify() {
    await this.run(async () => await this.signedIn(
      await this.call('POST', '/v1/auth/verify', { email: this.email, code: this.code })));
  }

  async resend() {
    await this.run(async () => {
      await this.call('POST', '/v1/auth/resend', { email: this.email });
      this.notice.set(`A new code is on its way to ${this.email}.`);
    });
  }

  async signin() {
    await this.run(async () => {
      try {
        await this.signedIn(await this.call('POST', '/v1/auth/login', { email: this.email, password: this.password }));
      } catch (e) {
        if (e instanceof HttpErrorResponse && e.status === 403) {   // email not confirmed yet
          this.go('verify');
          this.notice.set(this.detail(e));
          return;
        }
        throw e;
      }
    });
  }

  async forgot() {
    await this.run(async () => {
      const r = await this.call<{ minutes: number }>('POST', '/v1/auth/forgot', { email: this.email });
      this.go('reset');
      this.notice.set(`If ${this.email} has an account, we sent it a 6-digit code (works for ${r.minutes} minutes).`);
    });
  }

  async reset() {
    await this.run(async () => await this.signedIn(await this.call('POST', '/v1/auth/reset',
      { email: this.email, code: this.code, password: this.password })));
  }

  async loadTokens() {
    const r = await this.call<{ tokens: AgentToken[]; max: number }>('GET', '/v1/account/tokens');
    this.tokens.set(r.tokens);
    this.maxTokens.set(r.max);
  }

  async createToken() {
    await this.run(async () => {
      this.newToken.set(await this.call('POST', '/v1/account/tokens', { name: this.tokenName }));
      this.tokenName = '';
      await this.loadTokens();
    });
  }

  async deleteToken(t: AgentToken) {
    if (this.confirmDelete() !== t.id) {
      this.confirmDelete.set(t.id);
      return;
    }
    await this.run(async () => {
      await this.call('DELETE', `/v1/account/tokens/${t.id}`);
      this.confirmDelete.set(null);
      if (this.newToken()?.id === t.id) this.newToken.set(null);
      await this.loadTokens();
    });
  }

  async signout() {
    try { await this.call('POST', '/v1/auth/logout'); } catch { /* signed out locally anyway */ }
    localStorage.removeItem(SESSION_KEY);
    this.account.set(null);
    this.tokens.set([]);
    this.newToken.set(null);
    this.password = '';
    this.go('signin');
  }

  async copy(text: string, what: string) {
    await navigator.clipboard.writeText(text);
    this.copied.set(what);
    setTimeout(() => this.copied.set(''), 2000);
  }

  private async signedIn(r: any) {
    localStorage.setItem(SESSION_KEY, r.session);
    this.account.set(r.account);
    this.password = '';
    this.go('account');
    await this.loadTokens();
  }

  private async run(fn: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status === 401 && this.view() === 'account') {
        localStorage.removeItem(SESSION_KEY);
        this.account.set(null);
        this.go('signin');
      }
      this.error.set(this.detail(e));
    } finally {
      this.busy.set(false);
    }
  }

  private detail(e: unknown): string {
    if (e instanceof HttpErrorResponse) {
      if (e.status === 0) return 'Cannot reach the Shell Agent server. Check your connection and try again.';
      const d = e.error?.detail;
      if (typeof d === 'string') return d;
      if (Array.isArray(d)) return 'Please check the form: ' + d.map((x: any) => x.loc?.at(-1)).join(', ') + '.';
    }
    return 'Something went wrong. Please try again.';
  }

  private call<T = any>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: object): Promise<T> {
    const session = localStorage.getItem(SESSION_KEY);
    const headers: Record<string, string> = session ? { Authorization: `Bearer ${session}` } : {};
    return firstValueFrom(this.http.request<T>(method, API + path, { body, headers }));
  }
}
