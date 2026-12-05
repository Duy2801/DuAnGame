import { useEffect, useRef, useState } from 'react';
import { ONLINE, TURNSTILE_SITE_KEY } from '../services/config';
import { USERNAME_RE, login, logout, pushAll, refreshBoards, useOnline } from '../services/online';
import { Turnstile, type TurnstileHandle } from './Turnstile';

/* ==================== Inline Crisp SVG Icons ==================== */

function IconUser() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function IconLock() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function IconEye() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconEyeOff() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

function IconArrowRight() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function IconSparkles() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function IconCloud() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconTrophy() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

function IconLogOut() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" x2="9" y1="12" y2="12" />
    </svg>
  );
}

/** Chú thích nguồn dữ liệu dưới mỗi bảng xếp hạng */
export function BoardSource({ offline }: { offline: string }) {
  const syncedAt = useOnline((s) => s.syncedAt);
  const [busy, setBusy] = useState(false);
  if (!ONLINE) return <p className="muted small center">{offline}</p>;
  return (
    <p className="muted small center online-note">
      <i className="online-dot" /> Người chơi thật · cập nhật {syncedAt ? new Date(syncedAt).toLocaleTimeString('vi-VN') : '…'} ·
      <button
        type="button"
        className="link-btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await pushAll();
          await refreshBoards();
          setBusy(false);
        }}
      >
        {busy ? 'đang tải…' : '🔄 làm mới'}
      </button>
    </p>
  );
}

/** Khối quản lý tài khoản & đăng xuất hiện đại trong Cài Đặt */
export function AccountSection() {
  const username = useOnline((s) => s.username);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (
      !confirm(
        `Đăng xuất khỏi tài khoản "${username || 'Cần thủ'}"?\n\nNhân vật cố định và toàn bộ tiến trình của bạn sẽ được lưu an toàn lên máy chủ đám mây.`,
      )
    ) {
      return;
    }
    setLoggingOut(true);
    try {
      await logout();
    } catch (err) {
      console.error(err);
      setLoggingOut(false);
      alert('Đã xảy ra lỗi khi đăng xuất, vui lòng thử lại.');
    }
  };

  return (
    <div className="ml-acct-card">
      <style>{ACCOUNT_CARD_CSS}</style>

      <div className="ml-acct-head">
        <div className="ml-acct-identity">
          <div className="ml-acct-avatar">
            <IconUser />
          </div>
          <div className="ml-acct-meta">
            <span className="ml-acct-eyebrow">{ONLINE ? 'TÀI KHOẢN ĐÁM MÂY' : 'CHẾ ĐỘ CỤC BỘ'}</span>
            <b className="ml-acct-name">{ONLINE ? `@${username || 'angler'}` : 'Hồ Sơ Trên Máy'}</b>
          </div>
        </div>
        <span className={`ml-acct-status ${ONLINE ? 'cloud' : 'local'}`}>
          <i className="ml-acct-dot" />
          {ONLINE ? 'Supabase Cloud' : 'Lưu cục bộ'}
        </span>
      </div>

      <p className="ml-acct-desc">
        {ONLINE
          ? 'Nhân vật đã gắn cố định với tài khoản đám mây. Toàn bộ tiến trình, tủ đồ và bộ sưu tập cá được tự động đồng bộ an toàn.'
          : 'Nhân vật đã gắn cố định với hồ sơ trên thiết bị này. Tiến trình câu cá và tủ đồ được tự động lưu an toàn.'}
      </p>

      {ONLINE && (
        <div className="ml-acct-actions">
          <button
            type="button"
            className="ml-acct-btn logout"
            disabled={loggingOut}
            onClick={handleLogout}
          >
            <IconLogOut />
            <span>{loggingOut ? 'Đang lưu & đăng xuất…' : '🚪 Đăng xuất'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export const AccountLine = AccountSection;

function passwordStrength(pass: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (!pass) return { score: 0, label: 'Tối thiểu 6 ký tự' };
  if (pass.length < 6) return { score: 1, label: `Cần thêm ${6 - pass.length} ký tự` };
  let pts = 1;
  if (pass.length >= 8 && /[a-zA-Z]/.test(pass) && /\d/.test(pass)) pts = 2;
  if (pass.length >= 10 && /[A-Z]/.test(pass) && /\d/.test(pass) && (/[^a-zA-Z0-9]/.test(pass) || pass.length >= 12)) {
    pts = 3;
  }
  const label = pts === 3 ? 'Mật khẩu rất mạnh' : pts === 2 ? 'Mật khẩu khá mạnh' : 'Đủ điều kiện · nên thêm số';
  return { score: pts as 1 | 2 | 3, label };
}

export interface AuthPanelProps {
  onAuthenticated?: () => void;
  onStartGame?: () => void;
}

/** Thẻ đăng nhập / đăng ký hiện đại bằng kính mờ (frosted glass) đồng bộ Supabase */
export function AuthPanel({ onAuthenticated, onStartGame }: AuthPanelProps) {
  const { status, username, error, lockedUntil } = useOnline();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [localErr, setLocalErr] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const turnstileRef = useRef<TurnstileHandle>(null);

  const onEnter = onAuthenticated ?? onStartGame;

  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockedUntil) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  if (status === 'checking') {
    return (
      <div className="ml-auth-card ml-auth-loading" onClick={(e) => e.stopPropagation()}>
        <style>{AUTH_PANEL_CSS}</style>
        <div className="ml-ring-spinner" />
        <h3>Đang kết nối máy chủ</h3>
        <p>Đang kiểm tra phiên đăng nhập và đồng bộ dữ liệu đám mây…</p>
      </div>
    );
  }

  if (status === 'in') {
    return (
      <div className="ml-auth-card ml-auth-signed" onClick={(e) => e.stopPropagation()}>
        <style>{AUTH_PANEL_CSS}</style>
        <div className="ml-signed-pill">
          <i className="ml-live-dot" />
          <span>Đã xác thực · Supabase Cloud</span>
        </div>
        <div className="ml-signed-head">
          <div className="ml-signed-avatar">
            <IconUser />
          </div>
          <div className="ml-signed-info">
            <small>Tài khoản đang hoạt động</small>
            <strong>@{username || 'angler'}</strong>
          </div>
        </div>
        <p className="ml-signed-sub">
          Nhân vật cố định và toàn bộ bộ sưu tập của bạn đã sẵn sàng trên đám mây.
        </p>
        <button type="button" className="ml-submit-btn" onClick={() => onEnter?.()}>
          <span>Vào Sảnh Nhân Vật</span>
          <IconArrowRight />
        </button>
        <button
          type="button"
          className="ml-ghost-link"
          onClick={() => void logout()}
        >
          <IconLogOut />
          <span>Chuyển tài khoản khác</span>
        </button>
      </div>
    );
  }

  const busy = status === 'loading';
  const remainSec = lockedUntil > now ? Math.ceil((lockedUntil - now) / 1000) : 0;
  const needCaptcha = Boolean(TURNSTILE_SITE_KEY);
  const minPassLen = 6;
  const cleanName = name.trim().toLowerCase();
  const nameValid = USERNAME_RE.test(cleanName);
  const strength = passwordStrength(pass);

  const submit = async () => {
    setLocalErr('');
    setSuccessMsg('');
    if (remainSec > 0) return;

    if (!cleanName) return setLocalErr('Vui lòng nhập tên tài khoản');
    if (!nameValid) return setLocalErr('Tên tài khoản gồm 3–16 ký tự thường (a–z), số hoặc _');
    if (pass.length < minPassLen) return setLocalErr('Mật khẩu cần ít nhất 6 ký tự');
    if (needCaptcha && !captchaToken) return setLocalErr('Vui lòng hoàn thành xác minh chống bot');

    const tok = captchaToken;
    try {
      if (mode === 'signup') {
        const ok = await login(cleanName, pass, true, tok);
        if (ok) {
          setMode('login');
          setPass('');
          setSuccessMsg('Tạo tài khoản thành công! Đăng nhập để tạo nhân vật cố định.');
        }
      } else {
        const ok = await login(cleanName, pass, false, tok);
        if (ok) {
          onEnter?.();
        }
      }
    } finally {
      turnstileRef.current?.reset();
    }
  };

  return (
    <form
      className="ml-auth-card"
      autoComplete="off"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <style>{AUTH_PANEL_CSS}</style>

      <header className="ml-auth-header">
        <h2>{mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản mới'}</h2>
        <p>
          {mode === 'login'
            ? 'Đồng bộ nhân vật và câu cá trực tuyến cùng bạn bè'
            : 'Khởi tạo hồ sơ miễn phí — lưu trữ nhân vật cố định trên mây'}
        </p>
      </header>

      {/* Segmented pill tabs */}
      <div className="ml-seg" role="tablist" aria-label="Chế độ tài khoản">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={`ml-seg-btn ${mode === 'login' ? 'active' : ''}`}
          onClick={() => {
            setMode('login');
            setLocalErr('');
            setSuccessMsg('');
          }}
        >
          Đăng nhập
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          className={`ml-seg-btn ${mode === 'signup' ? 'active' : ''}`}
          onClick={() => {
            setMode('signup');
            setLocalErr('');
            setSuccessMsg('');
          }}
        >
          Đăng ký
        </button>
      </div>

      {/* Username input */}
      <div className="ml-field">
        <div className="ml-field-head">
          <label htmlFor="ml-username">Tên tài khoản</label>
          <span className={`ml-counter ${cleanName.length > 0 ? (nameValid ? 'ok' : 'warn') : ''}`}>
            {nameValid && <IconCheck />}
            <span>{name.length}/16</span>
          </span>
        </div>
        <div className="ml-input-shell">
          <span className="ml-input-ico">
            <IconUser />
          </span>
          <input
            id="ml-username"
            type="text"
            placeholder="vd: canthu_thanhbinh"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={name}
            onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16))}
            maxLength={16}
          />
        </div>
        <div className={`ml-helper ${cleanName.length > 0 && !nameValid ? 'warn' : nameValid ? 'ok' : ''}`}>
          3–16 ký tự thường (a–z), số hoặc gạch dưới _
        </div>
      </div>

      {/* Password input */}
      <div className="ml-field">
        <div className="ml-field-head">
          <label htmlFor="ml-password">Mật khẩu</label>
          <span className="ml-counter">{pass.length >= minPassLen ? 'Hợp lệ' : 'Tối thiểu 6 ký tự'}</span>
        </div>
        <div className="ml-input-shell">
          <span className="ml-input-ico">
            <IconLock />
          </span>
          <input
            id="ml-password"
            type={showPass ? 'text' : 'password'}
            placeholder="Nhập mật khẩu bảo mật"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={pass}
            onChange={(e) => setPass(e.target.value.slice(0, 72))}
            maxLength={72}
          />
          <button
            type="button"
            className="ml-eye-btn"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            title={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            tabIndex={-1}
          >
            {showPass ? <IconEyeOff /> : <IconEye />}
          </button>
        </div>

        {mode === 'signup' && (
          <div className="ml-strength">
            <div className="ml-strength-bars" aria-hidden="true">
              <span className={strength.score >= 1 ? `lv-${strength.score}` : ''} />
              <span className={strength.score >= 2 ? `lv-${strength.score}` : ''} />
              <span className={strength.score >= 3 ? `lv-${strength.score}` : ''} />
            </div>
            <small>{strength.label}</small>
          </div>
        )}
      </div>

      {needCaptcha && <Turnstile ref={turnstileRef} onToken={setCaptchaToken} />}

      {/* Fixed-height feedback banner */}
      <div className="ml-feedback-slot" aria-live="polite">
        {remainSec > 0 ? (
          <div className="ml-banner err">Tạm khóa đăng nhập do nhập sai nhiều lần · thử lại sau {remainSec}s</div>
        ) : localErr || error ? (
          <div className="ml-banner err">{localErr || error}</div>
        ) : successMsg ? (
          <div className="ml-banner ok">{successMsg}</div>
        ) : null}
      </div>

      <button
        type="submit"
        className="ml-submit-btn"
        disabled={busy || remainSec > 0 || !cleanName || pass.length < minPassLen || (needCaptcha && !captchaToken)}
      >
        {busy ? (
          <>
            <span className="ml-btn-spin" />
            <span>Đang xử lý…</span>
          </>
        ) : remainSec > 0 ? (
          <span>Tạm khóa ({remainSec}s)</span>
        ) : mode === 'login' ? (
          <>
            <span>Đăng Nhập</span>
            <IconArrowRight />
          </>
        ) : (
          <>
            <IconSparkles />
            <span>Tạo Tài Khoản</span>
          </>
        )}
      </button>

      <div className="ml-footer-strip">
        <span>
          <IconCloud /> Đồng bộ đa thiết bị
        </span>
        <span>
          <IconUsers /> Gặp gỡ trực tiếp
        </span>
        <span>
          <IconTrophy /> BXH thời gian thực
        </span>
        <span>
          <IconSparkles /> 1 nhân vật cố định
        </span>
      </div>
    </form>
  );
}

const AUTH_PANEL_CSS = `
.ml-auth-card {
  width: 100%;
  max-width: 420px;
  padding: 28px 26px 22px;
  border-radius: 24px;
  background: linear-gradient(160deg, rgba(13, 25, 42, 0.78) 0%, rgba(8, 17, 30, 0.88) 100%);
  backdrop-filter: blur(24px) saturate(160%);
  -webkit-backdrop-filter: blur(24px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    0 24px 64px rgba(2, 8, 18, 0.56),
    0 0 0 1px rgba(56, 189, 248, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  display: flex;
  flex-direction: column;
  gap: 15px;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  box-sizing: border-box;
  text-align: left;
}
.ml-auth-loading {
  align-items: center;
  text-align: center;
  padding: 44px 28px;
  gap: 10px;
}
.ml-auth-loading h3 {
  margin: 6px 0 0;
  font-size: 18px;
  font-weight: 800;
  color: #f8fafc;
}
.ml-auth-loading p {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
  line-height: 1.5;
}
.ml-ring-spinner {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 3px solid rgba(56, 189, 248, 0.22);
  border-top-color: #38bdf8;
  animation: mlSpin 0.85s linear infinite;
}
@keyframes mlSpin {
  to { transform: rotate(360deg); }
}

.ml-auth-header h2 {
  margin: 0 0 5px;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #ffffff;
}
.ml-auth-header p {
  margin: 0;
  font-size: 12.8px;
  line-height: 1.45;
  color: #94a3b8;
}

.ml-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  border-radius: 14px;
  background: rgba(2, 10, 20, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.ml-seg-btn {
  border: none;
  border-radius: 10px;
  padding: 9px 12px;
  font: inherit;
  font-size: 13.5px;
  font-weight: 700;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}
.ml-seg-btn:hover:not(.active) {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.05);
}
.ml-seg-btn.active {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.92), rgba(20, 184, 166, 0.92));
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.3);
}

.ml-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ml-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ml-field-head label {
  font-size: 12.5px;
  font-weight: 700;
  color: #e2e8f0;
}
.ml-counter {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
}
.ml-counter.ok { color: #34d399; }
.ml-counter.warn { color: #fbbf24; }

.ml-input-shell {
  position: relative;
  display: flex;
  align-items: center;
}
.ml-input-ico {
  position: absolute;
  left: 13px;
  display: grid;
  place-items: center;
  color: #64748b;
  pointer-events: none;
  transition: color 0.16s ease;
}
.ml-input-shell input {
  width: 100%;
  height: 44px;
  padding: 0 42px 0 40px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.72);
  color: #f8fafc;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
  box-sizing: border-box;
}
.ml-input-shell input::placeholder {
  color: #64748b;
  font-weight: 500;
}
.ml-input-shell input:focus {
  outline: none;
  border-color: #38bdf8;
  background: rgba(15, 23, 42, 0.92);
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.2);
}
.ml-input-shell:focus-within .ml-input-ico {
  color: #38bdf8;
}
.ml-eye-btn {
  position: absolute;
  right: 8px;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #94a3b8;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: color 0.15s ease, background 0.15s ease;
}
.ml-eye-btn:hover {
  color: #f8fafc;
  background: rgba(255, 255, 255, 0.08);
}

.ml-helper {
  font-size: 11px;
  color: #64748b;
  line-height: 1.3;
}
.ml-helper.ok { color: #6ee7b7; }
.ml-helper.warn { color: #fcd34d; }

.ml-strength {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 2px;
}
.ml-strength-bars {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  flex: 1;
}
.ml-strength-bars span {
  height: 4px;
  border-radius: 99px;
  background: rgba(148, 163, 184, 0.22);
  transition: background 0.2s ease;
}
.ml-strength-bars span.lv-1 { background: #f59e0b; }
.ml-strength-bars span.lv-2 { background: #38bdf8; }
.ml-strength-bars span.lv-3 { background: #10b981; }
.ml-strength small {
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
  white-space: nowrap;
}

.ml-feedback-slot {
  min-height: 20px;
  display: flex;
  align-items: center;
}
.ml-banner {
  width: 100%;
  padding: 9px 12px;
  border-radius: 11px;
  font-size: 12.2px;
  font-weight: 600;
  line-height: 1.38;
  box-sizing: border-box;
}
.ml-banner.err {
  background: rgba(244, 63, 94, 0.16);
  border: 1px solid rgba(251, 113, 133, 0.45);
  color: #fecdd3;
}
.ml-banner.ok {
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #a7f3d0;
}

.ml-submit-btn {
  width: 100%;
  height: 46px;
  border: 1px solid rgba(125, 211, 252, 0.45);
  border-radius: 14px;
  background: linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%);
  color: #ffffff;
  font: inherit;
  font-size: 14.5px;
  font-weight: 800;
  letter-spacing: 0.01em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  box-shadow:
    0 10px 26px rgba(14, 165, 233, 0.34),
    inset 0 1px 0 rgba(255, 255, 255, 0.34);
  transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.18s ease;
}
.ml-submit-btn:hover:not(:disabled) {
  filter: brightness(1.07);
  transform: translateY(-1px);
  box-shadow:
    0 14px 32px rgba(20, 184, 166, 0.42),
    inset 0 1px 0 rgba(255, 255, 255, 0.42);
}
.ml-submit-btn:active:not(:disabled) {
  transform: translateY(1px);
}
.ml-submit-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
  filter: saturate(0.6);
}
.ml-btn-spin {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  animation: mlSpin 0.75s linear infinite;
}

.ml-footer-strip {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 7px 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}
.ml-footer-strip span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
  white-space: nowrap;
}

/* Signed-in quick card */
.ml-auth-signed {
  gap: 14px;
}
.ml-signed-pill {
  width: fit-content;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(52, 211, 153, 0.36);
  color: #a7f3d0;
  font-size: 11.5px;
  font-weight: 700;
}
.ml-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 8px #34d399;
}
.ml-signed-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ml-signed-avatar {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.25), rgba(20, 184, 166, 0.25));
  border: 1px solid rgba(125, 211, 252, 0.35);
  color: #7dd3fc;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.ml-signed-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ml-signed-info small {
  font-size: 11.5px;
  color: #94a3b8;
}
.ml-signed-info strong {
  font-size: 18px;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ml-signed-sub {
  margin: 0;
  font-size: 13px;
  color: #cbd5e1;
  line-height: 1.5;
}
.ml-ghost-link {
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  color: #cbd5e1;
  padding: 9px 12px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.ml-ghost-link:hover {
  background: rgba(244, 63, 94, 0.14);
  border-color: rgba(251, 113, 133, 0.42);
  color: #fecdd3;
}
@media (max-width: 520px) {
  .ml-auth-card {
    padding: 20px 16px 18px;
    border-radius: 20px;
    gap: 12px;
  }
  .ml-auth-header h2 {
    font-size: 19.5px;
  }
  .ml-auth-header p {
    font-size: 12.2px;
  }
  .ml-input-shell input {
    height: 46px;
    font-size: 16px;
    padding: 0 46px 0 38px;
  }
  .ml-eye-btn {
    width: 38px;
    height: 38px;
    right: 4px;
  }
  .ml-strength small {
    white-space: normal;
    text-align: right;
  }
  .ml-ghost-link {
    min-height: 40px;
  }
  .ml-footer-strip {
    gap: 6px 8px;
  }
  .ml-footer-strip span {
    font-size: 10.4px;
    white-space: normal;
    line-height: 1.25;
  }
}
@media (max-height: 500px) {
  .ml-auth-card {
    padding: 14px 16px 12px;
    border-radius: 18px;
    gap: 9px;
  }
  .ml-auth-header h2 { font-size: 17px; margin-bottom: 2px; }
  .ml-auth-header p { font-size: 11.5px; }
  .ml-seg-btn { padding: 7px 10px; font-size: 12.5px; }
  .ml-input-shell input { height: 40px; font-size: 16px; }
  .ml-submit-btn { height: 40px; font-size: 13.5px; }
  .ml-footer-strip { display: none; }
}
`;

const ACCOUNT_CARD_CSS = `
.ml-acct-card {
  width: 100%;
  box-sizing: border-box;
  padding: 15px 16px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.24);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.ml-acct-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.ml-acct-identity {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ml-acct-avatar {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: rgba(14, 165, 233, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.34);
  color: #7dd3fc;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.ml-acct-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.ml-acct-eyebrow {
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #7dd3fc;
}
.ml-acct-name {
  font-size: 15px;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ml-acct-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
}
.ml-acct-status.cloud {
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(52, 211, 153, 0.36);
  color: #a7f3d0;
}
.ml-acct-status.local {
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.34);
  color: #bae6fd;
}
.ml-acct-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 8px currentColor;
}
.ml-acct-desc {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.48;
}
.ml-acct-actions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
}
.ml-acct-btn {
  height: 38px;
  border-radius: 11px;
  padding: 0 12px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.15s ease, background 0.15s ease;
}
.ml-acct-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.ml-acct-btn.logout {
  border: 1px solid rgba(251, 113, 133, 0.38);
  background: rgba(244, 63, 94, 0.14);
  color: #fecdd3;
}
.ml-acct-btn.logout:hover:not(:disabled) {
  background: rgba(244, 63, 94, 0.28);
  color: #ffffff;
  transform: translateY(-1px);
}
`;
