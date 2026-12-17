import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, LoaderCircle, LockKeyhole, Phone, X } from 'lucide-react';

export interface AuthUser {
  phone: string;
  createdAt: number;
}

type AuthMode = 'register' | 'login';

interface ApiResponse {
  message?: string;
  user?: AuthUser;
}

async function readApiResponse(response: Response): Promise<ApiResponse> {
  const raw = await response.text();
  if (raw) {
    try {
      return JSON.parse(raw) as ApiResponse;
    } catch {
      // Reverse proxies can return HTML or an empty body when the API is unavailable.
    }
  }
  if (response.status >= 500) {
    return { message: '注册服务暂不可用，请确认 API 已启动后重试。' };
  }
  return { message: `服务返回了无法识别的响应（HTTP ${response.status}）。` };
}

function getRequestErrorMessage(error: unknown): string {
  if (error instanceof TypeError) {
    return '无法连接注册服务，请确认前后端已启动（npm run dev）后重试。';
  }
  return error instanceof Error ? error.message : '网络暂不可用，请稍后重试。';
}

export default function AuthDialog({
  onClose,
  onAuthenticated,
}: {
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}) {
  const [mode, setMode] = useState<AuthMode>('register');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const phoneRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    phoneRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const changeMode = (next: AuthMode) => {
    setMode(next);
    setCode('');
    setSent(false);
    setError('');
  };

  const requestCode = async () => {
    setError('');
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      setError('请输入有效的中国大陆手机号。');
      phoneRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/auth/send-code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, purpose: mode }),
      });
      const result = await readApiResponse(response);
      if (!response.ok) throw new Error(result.message || '验证码发送失败，请稍后重试。');
      setSent(true);
      setCountdown(60);
    } catch (requestError) {
      setError(getRequestErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!/^1[3-9]\d{9}$/.test(phone)) return setError('请输入有效的中国大陆手机号。');
    if (!/^\d{6}$/.test(code)) return setError('请输入 6 位短信验证码。');
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code }),
      });
      const result = await readApiResponse(response);
      if (!response.ok || !result.user) throw new Error(result.message || '操作失败，请检查验证码。');
      onAuthenticated(result.user);
      onClose();
    } catch (requestError) {
      setError(getRequestErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#13282d]/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="relative w-full max-w-[440px] overflow-hidden rounded-[28px] border border-white/70 bg-[#fbfaf7] shadow-[0_30px_100px_rgba(15,35,40,.28)]"
      >
        <div className="relative overflow-hidden bg-[#183139] px-7 pb-7 pt-6 text-white sm:px-9 sm:pt-8">
          <div className="pointer-events-none absolute -right-10 -top-20 h-52 w-52 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-1 -top-12 h-36 w-36 rounded-full border border-white/10" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[.24em] text-[#b7dbce]">MI CHAO · GUANGDONG</p>
              <h2 id="auth-title" className="mt-3 font-display text-3xl font-semibold tracking-wide">
                {mode === 'register' ? '注册觅巢账户' : '欢迎回来'}
              </h2>
              <p className="mt-2 text-sm text-white/65">
                {mode === 'register' ? '用手机号保存你的找房进度。' : '使用手机号验证码安全登录。'}
              </p>
            </div>
            <button type="button" onClick={onClose} disabled={busy} aria-label="关闭" className="rounded-full p-2 text-white/65 transition hover:bg-white/10 hover:text-white disabled:opacity-50">
              <X size={18} />
            </button>
          </div>
          <div className="relative mt-6 grid grid-cols-2 rounded-xl bg-white/10 p-1 text-sm">
            <button type="button" onClick={() => changeMode('register')} aria-pressed={mode === 'register'} className={`rounded-lg px-3 py-2.5 font-semibold transition ${mode === 'register' ? 'bg-[#f6f4ef] text-[#183139] shadow-sm' : 'text-white/70 hover:text-white'}`}>
              手机号注册
            </button>
            <button type="button" onClick={() => changeMode('login')} aria-pressed={mode === 'login'} className={`rounded-lg px-3 py-2.5 font-semibold transition ${mode === 'login' ? 'bg-[#f6f4ef] text-[#183139] shadow-sm' : 'text-white/70 hover:text-white'}`}>
              手机号登录
            </button>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-5 px-6 pb-7 pt-6 sm:px-9 sm:pb-9">
          <div>
            <label htmlFor="auth-phone" className="mb-2 block text-xs font-semibold tracking-wide text-charcoal-600">手机号</label>
            <div className="relative">
              <Phone size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-400" />
              <input
                ref={phoneRef}
                id="auth-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={11}
                value={phone}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 11))}
                placeholder="请输入 11 位手机号"
                className="h-12 w-full rounded-xl border border-[#e6e4df] bg-white pl-10 pr-4 text-sm text-[#183139] outline-none transition placeholder:text-charcoal-300 focus:border-[#32816e] focus:ring-4 focus:ring-[#32816e]/10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-code" className="mb-2 block text-xs font-semibold tracking-wide text-charcoal-600">短信验证码</label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-400" />
                <input
                  id="auth-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6 位验证码"
                  className="h-12 w-full rounded-xl border border-[#e6e4df] bg-white pl-10 pr-3 text-sm tracking-[.18em] text-[#183139] outline-none transition placeholder:tracking-normal placeholder:text-charcoal-300 focus:border-[#32816e] focus:ring-4 focus:ring-[#32816e]/10"
                />
              </div>
              <button type="button" onClick={requestCode} disabled={busy || countdown > 0} className="inline-flex h-12 min-w-[116px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#cddbd4] bg-[#edf4ef] px-3 text-xs font-semibold text-[#286858] transition hover:bg-[#e3eee7] disabled:cursor-not-allowed disabled:opacity-60">
                {busy ? <LoaderCircle size={14} className="animate-spin" /> : sent && countdown === 0 ? <ArrowLeft size={14} className="rotate-180" /> : sent ? <Check size={14} /> : null}
                {countdown > 0 ? `${countdown}s 后重发` : sent ? '重新发送' : '获取验证码'}
              </button>
            </div>
          </div>

          {error && <p role="alert" className="rounded-xl border border-[#f1d1c5] bg-[#fff2ed] px-3.5 py-3 text-sm leading-relaxed text-[#a83f27]">{error}</p>}

          <button type="submit" disabled={busy} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#e95e40] text-sm font-bold text-white shadow-md shadow-[#e95e40]/20 transition hover:-translate-y-0.5 hover:bg-[#d95034] disabled:cursor-wait disabled:opacity-70">
            {busy ? <LoaderCircle size={17} className="animate-spin" /> : null}
            {mode === 'register' ? '注册并开始找房' : '登录觅巢'}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-charcoal-400">
            手机号仅用于账户验证与找房体验。验证码 5 分钟内有效，请勿向他人透露。
          </p>
        </form>
      </div>
    </div>
  );
}
