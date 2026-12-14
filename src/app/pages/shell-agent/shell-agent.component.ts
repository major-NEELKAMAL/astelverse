import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/** The Shell Agent server (shell-agent-api); a local one while developing with `ng serve`. */
const API = location.hostname === 'localhost' ? 'http://127.0.0.1:8000' : 'https://api.astelverse.com';
const SESSION_KEY = 'shellAgentSession';
const INSTALL = 'curl -fsSL https://raw.githubusercontent.com/major-NEELKAMAL/shell-agent-terminal/main/get.sh | bash';

type View = 'signin' | 'signup' | 'verify' | 'forgot' | 'reset' | 'account';

interface Account {
  email: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
  token_created_at: string | null;
}

/**
 * Shell Agent page: how to install the terminal app, and an account area where
 * people sign up (email + password, confirmed with an emailed code), sign in,
 * reset a forgotten password, and create the token the terminal app asks for.
 */
@Component({
  selector: 'app-shell-agent',
  standalone: true,
  imports: [FormsModule, DatePipe],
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
  token = signal('');           // shown once, right after it is created
  confirmReplace = signal(false);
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
    await this.run(async () => this.signedIn(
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
        this.signedIn(await this.call('POST', '/v1/auth/login', { email: this.email, password: this.password }));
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
    await this.run(async () => this.signedIn(await this.call('POST', '/v1/auth/reset',
      { email: this.email, code: this.code, password: this.password })));
  }

  async createToken() {
    if (this.account()?.token_created_at && !this.confirmReplace()) {
      this.confirmReplace.set(true);
      return;
    }
    await this.run(async () => {
      const r = await this.call<{ token: string }>('POST', '/v1/account/token');
      this.token.set(r.token);
      this.confirmReplace.set(false);
      this.account.set(await this.call<Account>('GET', '/v1/account'));
    });
  }

  async signout() {
    try { await this.call('POST', '/v1/auth/logout'); } catch { /* signed out locally anyway */ }
    localStorage.removeItem(SESSION_KEY);
    this.account.set(null);
    this.token.set('');
    this.password = '';
    this.go('signin');
  }

  async copy(text: string, what: string) {
    await navigator.clipboard.writeText(text);
    this.copied.set(what);
    setTimeout(() => this.copied.set(''), 2000);
  }

  private signedIn(r: any) {
    localStorage.setItem(SESSION_KEY, r.session);
    this.account.set(r.account);
    this.password = '';
    this.go('account');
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

  private call<T = any>(method: 'GET' | 'POST', path: string, body?: object): Promise<T> {
    const session = localStorage.getItem(SESSION_KEY);
    const headers: Record<string, string> = session ? { Authorization: `Bearer ${session}` } : {};
    return firstValueFrom(this.http.request<T>(method, API + path, { body, headers }));
  }
}
