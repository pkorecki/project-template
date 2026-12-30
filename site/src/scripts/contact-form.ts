interface TurnstileRenderOptions {
  sitekey: string;
  appearance?: 'always' | 'execute' | 'interaction-only';
  execution?: 'render' | 'execute';
  language?: string;
  retry?: 'auto' | 'never';
  refreshExpired?: 'auto' | 'manual' | 'never';
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
  'timeout-callback'?: () => void;
}

interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string;
  reset(widgetId?: string): void;
  execute(widgetId?: string): void;
  remove(widgetId?: string): void;
  getResponse(widgetId?: string): string | undefined;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface FormMessages {
  submit: string;
  sending: string;
  configError: string;
  networkError: string;
  turnstileError: string;
  success: string;
  errors: {
    validation: string;
    captcha: string;
    server: string;
    default: string;
  };
}

interface ApiResponse {
  ok?: boolean;
  code?: string;
  message?: string;
}

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile-script]');
    const attach = (script: HTMLScriptElement) => {
      script.addEventListener('load', () => {
        if (window.turnstile) {
          resolve(window.turnstile);
        } else {
          reject(new Error('Turnstile unavailable'));
        }
      });
      const fail = () => reject(new Error('Turnstile failed to load'));
      script.addEventListener('error', fail);
    };

    if (existing) {
      if (existing.dataset.loaded === 'true' && window.turnstile) {
        resolve(window.turnstile);
      } else {
        attach(existing);
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.turnstileScript = '';
    attach(script);
    document.head.appendChild(script);
  });
}

export function initContactForm(): void {
  const forms = document.querySelectorAll<HTMLFormElement>('[data-contact-form]');
  forms.forEach((form) => setupForm(form));
}

function setupForm(form: HTMLFormElement): void {
  const endpoint = (form.dataset.endpoint ?? '').trim();
  const locale = form.dataset.locale ?? '';
  const messagesRaw = form.dataset.messages;

  if (!messagesRaw) {
    return;
  }

  const messages = JSON.parse(messagesRaw) as FormMessages;
  const slot = form.querySelector<HTMLElement>('[data-turnstile-slot]');
  const turnstileStatus = form.querySelector<HTMLElement>('[data-turnstile-status]');
  const statusEl = form.querySelector<HTMLElement>('[data-form-status]');
  const submitButton = form.querySelector<HTMLButtonElement>('[data-submit]');
  const emailInput = form.querySelector<HTMLInputElement>('input[name="email"]');

  if (!slot || !statusEl || !submitButton) {
    return;
  }

  const sitekey = slot.dataset.sitekey ?? '';
  let widgetId: string | null = null;
  let token = '';
  let submitting = false;
  let tokenWaiters: Array<(value: string) => void> = [];

  const setStatus = (text: string, state: 'success' | 'error' | '' = '') => {
    statusEl.textContent = text;
    statusEl.classList.toggle('form-status--success', state === 'success');
    statusEl.classList.toggle('form-status--error', state === 'error');
    statusEl.setAttribute('aria-live', state === 'error' ? 'assertive' : 'polite');
  };

  const setTurnstileStatus = (text: string) => {
    if (turnstileStatus) {
      turnstileStatus.textContent = text;
    }
  };

  const resolveWaiters = (value: string) => {
    const waiters = tokenWaiters;
    tokenWaiters = [];
    waiters.forEach((waiter) => waiter(value));
  };

  const resetTurnstile = () => {
    token = '';
    if (widgetId && window.turnstile) {
      window.turnstile.reset(widgetId);
    }
  };

  const requestToken = (): Promise<string> => {
    if (token) {
      return Promise.resolve(token);
    }
    if (!widgetId || !window.turnstile) {
      return Promise.resolve('');
    }
    const api = window.turnstile;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value: string) => {
        if (settled) {
          return;
        }
        settled = true;
        window.clearTimeout(timer);
        resolve(value);
      };
      const timer = window.setTimeout(() => finish(''), 20000);
      tokenWaiters.push(finish);
      try {
        api.execute(widgetId ?? undefined);
      } catch {
        finish('');
      }
    });
  };

  if (!sitekey) {
    setTurnstileStatus(messages.turnstileError);
  } else {
    loadTurnstile()
      .then((turnstile) => {
        widgetId = turnstile.render(slot, {
          sitekey,
          appearance: 'interaction-only',
          execution: 'execute',
          language: locale,
          retry: 'auto',
          refreshExpired: 'auto',
          callback: (value) => {
            token = value;
            setTurnstileStatus('');
            resolveWaiters(value);
          },
          'expired-callback': () => {
            token = '';
          },
          'error-callback': () => {
            token = '';
            setTurnstileStatus(messages.turnstileError);
            resolveWaiters('');
          },
          'timeout-callback': () => {
            token = '';
            resolveWaiters('');
          },
        });
        setTurnstileStatus('');
      })
      .catch(() => {
        setTurnstileStatus(messages.turnstileError);
      });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setStatus('');

    const formData = new FormData(form);
    const name = String(formData.get('name') ?? '').trim();
    const company = String(formData.get('company') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim();
    const message = String(formData.get('message') ?? '').trim();

    const emailValid = emailInput ? emailInput.checkValidity() : /.+@.+\..+/.test(email);
    if (!name || !email || !message || !emailValid || message.length > 5000) {
      setStatus(messages.errors.validation, 'error');
      return;
    }

    if (!endpoint) {
      setStatus(messages.configError, 'error');
      return;
    }

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = messages.sending;

    try {
      const currentToken = await requestToken();
      if (!currentToken) {
        setStatus(messages.errors.captcha, 'error');
        return;
      }

      let response: Response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, company, email, message, locale, token: currentToken }),
        });
      } catch {
        setStatus(messages.networkError, 'error');
        return;
      }

      let payload: ApiResponse | null = null;
      try {
        payload = (await response.json()) as ApiResponse;
      } catch {
        payload = null;
      }

      if (response.ok && payload?.ok) {
        form.reset();
        setStatus(payload.message || messages.success, 'success');
        return;
      }

      const fallback =
        payload?.code === 'captcha'
          ? messages.errors.captcha
          : response.status >= 500
            ? messages.errors.server
            : messages.errors.default;
      setStatus(payload?.message || fallback, 'error');
    } finally {
      resetTurnstile();
      submitting = false;
      submitButton.disabled = false;
      submitButton.textContent = messages.submit;
    }
  });
}
