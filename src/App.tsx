import { useCallback, useEffect, useState } from 'react';
import { clockText, isNight } from './game/clock';
import { ALL_FISH_SPECIES } from './game/config/fishingZones';
import { getCurrentSeason } from './game/config/seasons';
import { ROD_BY_ID } from './game/config/shops';
import { fmt, fmtTime } from './game/utils';
import { loadCharacters, useCharacters } from './services/characterApi';
import { ONLINE } from './services/config';
import { initOnline, logout, useOnline } from './services/online';
import { useGame } from './store';
import { AuthPanel } from './ui/AuthPanel';
import { CharacterCreate } from './ui/CharacterCreate';
import { CharacterSelect } from './ui/CharacterSelect';
import { Modal, Toasts } from './ui/common';
import { Controls } from './ui/Controls';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { Hotbar } from './ui/Hotbar';
import { Hud } from './ui/Hud';
import { PanelHost } from './ui/PanelHost';
import { SocialOverlay } from './ui/SocialOverlay';
import { PhaserGame } from './world/PhaserGame';
import { unlockAudio } from './world/sfx';

type AppStage = 'login' | 'select' | 'create' | 'play';

export default function App() {
  const [stage, setStage] = useState<AppStage>('login');
  const [createSlot, setCreateSlot] = useState<1 | 2 | 3>(1);

  const welcome = useGame((s) => s.welcome);
  const dismissWelcome = useGame((s) => s.dismissWelcome);
  const onlineStatus = useOnline((s) => s.status);
  const authOutReason = useOnline((s) => s.authOutReason);

  // Khởi tạo âm thanh & kết nối phiên online / danh sách nhân vật cục bộ
  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    if (ONLINE) {
      void initOnline();
    } else {
      void loadCharacters();
    }
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Chỉ chạy tick thế giới khi đã vào game
  useEffect(() => {
    if (stage !== 'play') return;
    const id = window.setInterval(() => useGame.getState().tick(), 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  // Tự động chuyển sang Sảnh Nhân Vật khi đăng nhập thành công;
  // Khi đang trong thế giới ('play'), KHÔNG đột ngột hủy game khi mạng/phiên chập chờn — chỉ đá về Login khi người dùng đăng xuất chủ động!
  useEffect(() => {
    if (!ONLINE) return;
    if (onlineStatus === 'in' && stage === 'login') {
      setStage('select');
    } else if (onlineStatus === 'out' && stage !== 'login') {
      if (stage !== 'play' || authOutReason === 'manual') {
        setStage('login');
      }
    }
  }, [onlineStatus, authOutReason, stage]);

  const enterPlay = useCallback(() => {
    unlockAudio();
    setStage('play');
  }, []);

  const goToSelect = useCallback(() => {
    unlockAudio();
    void loadCharacters();
    setStage('select');
  }, []);

  const handleLogout = useCallback(async () => {
    await logout();
    setStage('login');
  }, []);

  if (stage === 'login') {
    return <ModernLoginScreen onEnterSelect={goToSelect} />;
  }

  if (stage === 'select') {
    return (
      <CharacterSelect
        onEnterWorld={enterPlay}
        onCreateSlot={(slot) => {
          if (useCharacters.getState().list.length > 0) return;
          setCreateSlot(slot);
          setStage('create');
        }}
        onLogout={ONLINE ? handleLogout : undefined}
      />
    );
  }

  if (stage === 'create') {
    return (
      <CharacterCreate
        key={`slot-${createSlot}`}
        slot={createSlot}
        canCancel
        onCancel={() => {
          setStage('select');
        }}
        onDone={enterPlay}
      />
    );
  }

  const showSessionBanner = ONLINE && stage === 'play' && onlineStatus === 'out' && authOutReason !== 'manual';

  return (
    <div className="app">
      <ErrorBoundary label="Bản đồ thế giới">
        <PhaserGame />
      </ErrorBoundary>
      <ErrorBoundary label="Thanh trạng thái">
        <Hud />
      </ErrorBoundary>
      <ErrorBoundary label="Điều khiển">
        <Controls />
      </ErrorBoundary>
      <ErrorBoundary label="Thanh nhanh">
        <Hotbar />
      </ErrorBoundary>
      <ErrorBoundary label="Cộng đồng">
        <SocialOverlay />
      </ErrorBoundary>
      <ErrorBoundary label="Cửa sổ chức năng">
        <PanelHost />
      </ErrorBoundary>
      <Toasts />

      {showSessionBanner && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 'calc(10px + env(safe-area-inset-top))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 80,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 14px',
            borderRadius: 999,
            background: 'rgba(15, 23, 42, 0.94)',
            border: '1px solid rgba(251, 191, 36, 0.65)',
            color: '#fef3c7',
            fontSize: 12.5,
            fontWeight: 700,
            boxShadow: '0 10px 28px rgba(0,0,0,0.48)',
            maxWidth: '92vw',
          }}
        >
          <span>📡 Mất kết nối tạm thời — tiến trình của bạn vẫn an toàn</span>
          <button
            type="button"
            onClick={() => {
              useGame.getState().saveNow();
              setStage('login');
            }}
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              border: '1px solid rgba(56, 189, 248, 0.65)',
              background: 'rgba(14, 165, 233, 0.25)',
              color: '#e0f2fe',
              fontSize: 11.5,
              fontWeight: 800,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Đăng nhập lại
          </button>
        </div>
      )}

      {welcome && <WelcomeLakeModal welcome={welcome} onClose={dismissWelcome} />}
    </div>
  );
}

function WelcomeLakeModal({
  welcome,
  onClose,
}: {
  welcome: { away: number; gold: number };
  onClose: () => void;
}) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const season = getCurrentSeason(now);
  const night = isNight(now);
  const rod = ROD_BY_ID[g.fishingGear?.rod] ?? ROD_BY_ID.rod_bamboo;

  return (
    <Modal title="🎣 Chào mừng cần thủ trở lại Hồ Thanh Bình!" onClose={onClose} className="welcome-sheet">
      <div className="welcome-lake-card">
        <p className="welcome-away">
          Bạn đã rời bến <b>{fmtTime(welcome.away)}</b>. Mặt hồ hôm nay trong xanh, từng đàn cá đang lượn quanh bến gỗ!
        </p>
        <div className="welcome-chips">
          <span>
            {night ? '🌙' : '☀️'} {clockText(now)}
          </span>
          <span style={{ color: season.color }}>
            {season.emoji} {season.name}
          </span>
          <span>🎣 {rod.name}</span>
        </div>
        <ul className="plain-list welcome-notes">
          <li>
            {season.emoji} <b>{season.name}</b>: {season.bonusDesc || season.desc}
          </li>
          <li>
            🐟 Kho cá hiện có <b>{(g.fishing?.fishBag ?? []).length}</b> con · Đã sưu tập{' '}
            <b>{Object.keys(g.fishing?.best ?? {}).length}</b> loài
          </li>
          {welcome.gold >= 1 && (
            <li>
              🪙 Quà giữ bến thuyền: <b>+{fmt(welcome.gold)} vàng</b>
            </li>
          )}
        </ul>
        <button type="button" className="btn gold block" onClick={onClose}>
          🚣 Ra Bến Câu Ngay
        </button>
      </div>
    </Modal>
  );
}

/* ==================== MODERN CINEMATIC LOGIN / ENTRY SCREEN ==================== */

function IconArrowRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function ModernLoginScreen({ onEnterSelect }: { onEnterSelect: () => void }) {
  const charList = useCharacters((s) => s.list);
  const activeId = useCharacters((s) => s.activeId);
  const activeChar = charList.find((c) => c.id === activeId) ?? charList[0] ?? null;

  return (
    <div className="ml-screen">
      <style>{LOGIN_SCREEN_CSS}</style>

      {/* Atmospheric vignette scrim leaving golden twilight water & lantern pier radiant */}
      <div className="ml-scrim" aria-hidden="true" />

      {/* Soft warm fireflies drifting over the twilight lakeside */}
      <div className="ml-fireflies" aria-hidden="true">
        <i className="ml-ff f1" />
        <i className="ml-ff f2" />
        <i className="ml-ff f3" />
        <i className="ml-ff f4" />
        <i className="ml-ff f5" />
        <i className="ml-ff f6" />
        <i className="ml-ff f7" />
        <i className="ml-ff f8" />
      </div>

      <main className="ml-shell">
        {/* LEFT EDITORIAL HERO COLUMN */}
        <section className="ml-hero">
          <h1 className="ml-title">HỒ THANH BÌNH</h1>

          <p className="ml-subtitle">
            Khám phá 6 thế giới câu cá · Tự do phối đồ · Sưu tầm {ALL_FISH_SPECIES.length} loài thủy sinh 4 mùa
          </p>
        </section>

        {/* RIGHT FLOATING FROSTED GLASS CARD */}
        <section className="ml-card-col">
          {ONLINE ? (
            <AuthPanel onAuthenticated={onEnterSelect} />
          ) : (
            <div className="ml-local-card">
              <header className="ml-local-head">
                <h2>Sẵn sàng ra bến câu</h2>
                <p>
                  {activeChar
                    ? `Chào mừng trở lại, ${activeChar.name}!`
                    : 'Tạo nhân vật của bạn để bắt đầu hành trình khám phá Hồ Thanh Bình.'}
                </p>
              </header>

              <button type="button" className="ml-local-cta" onClick={onEnterSelect}>
                <span>{activeChar ? 'Vào Sảnh Nhân Vật' : 'Tạo Nhân Vật Mới'}</span>
                <IconArrowRight />
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

const LOGIN_SCREEN_CSS = `
.ml-screen {
  position: fixed;
  inset: 0;
  height: 100dvh;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  background-image: url('./assets/bg-login.jpg');
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  overflow-x: hidden;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  padding:
    calc(clamp(16px, 3.6vw, 48px) + env(safe-area-inset-top))
    calc(clamp(14px, 3.6vw, 56px) + env(safe-area-inset-right))
    calc(clamp(16px, 3.6vw, 48px) + env(safe-area-inset-bottom))
    calc(clamp(14px, 3.6vw, 56px) + env(safe-area-inset-left));
  box-sizing: border-box;
}

.ml-scrim {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 24% 48%, rgba(8, 17, 32, 0.56) 0%, rgba(8, 17, 32, 0.14) 52%, transparent 78%),
    linear-gradient(90deg, rgba(6, 15, 28, 0.62) 0%, rgba(6, 15, 28, 0.22) 48%, rgba(6, 15, 28, 0.54) 100%),
    linear-gradient(180deg, rgba(6, 15, 28, 0.28) 0%, transparent 32%, rgba(5, 12, 24, 0.56) 100%);
}

/* Warm twilight fireflies */
.ml-fireflies {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.ml-ff {
  position: absolute;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #fde68a;
  box-shadow: 0 0 12px rgba(253, 224, 71, 0.9), 0 0 24px rgba(245, 158, 11, 0.6);
  opacity: 0;
  animation: mlFirefly 8.5s ease-in-out infinite;
}
.ml-ff.f1 { top: 76%; left: 16%; animation-delay: 0s; }
.ml-ff.f2 { top: 64%; left: 28%; animation-delay: 1.8s; }
.ml-ff.f3 { top: 82%; left: 39%; animation-delay: 3.4s; }
.ml-ff.f4 { top: 70%; left: 49%; animation-delay: 5.1s; }
.ml-ff.f5 { top: 58%; left: 12%; animation-delay: 2.6s; }
.ml-ff.f6 { top: 78%; left: 64%; animation-delay: 4.2s; }
.ml-ff.f7 { top: 62%; left: 78%; animation-delay: 6.0s; }
.ml-ff.f8 { top: 86%; left: 24%; animation-delay: 1.1s; }
@keyframes mlFirefly {
  0% { opacity: 0; transform: translate(0, 0) scale(0.6); }
  25% { opacity: 0.92; transform: translate(12px, -22px) scale(1.15); }
  60% { opacity: 0.35; transform: translate(-10px, -50px) scale(0.85); }
  85% { opacity: 0.85; transform: translate(9px, -74px) scale(1.05); }
  100% { opacity: 0; transform: translate(16px, -96px) scale(0.5); }
}

.ml-shell {
  position: relative;
  z-index: 4;
  width: 100%;
  max-width: 1180px;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(340px, 420px);
  gap: clamp(28px, 5vw, 72px);
  align-items: center;
}

/* ---- Left Editorial Hero Column ---- */
.ml-hero {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 14px;
  max-width: 560px;
}

.ml-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 8px 24px rgba(2, 10, 22, 0.28);
}
.ml-status-pill.online {
  background: rgba(6, 42, 36, 0.68);
  border: 1px solid rgba(52, 211, 153, 0.44);
  color: #a7f3d0;
}
.ml-status-pill.local {
  background: rgba(12, 26, 46, 0.7);
  border: 1px solid rgba(125, 211, 252, 0.4);
  color: #bae6fd;
}
.ml-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 10px currentColor;
  animation: mlPulse 2s ease-in-out infinite;
}
@keyframes mlPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.55; transform: scale(0.85); }
}

.ml-eyebrow {
  margin-top: 6px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.28em;
  color: #fde68a;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.55);
}

.ml-title {
  margin: 0;
  padding-top: 6px;
  overflow: visible;
  font-size: clamp(44px, 6.2vw, 76px);
  font-weight: 900;
  line-height: 1.18;
  letter-spacing: -0.025em;
  background: linear-gradient(180deg, #ffffff 15%, #e0f2fe 68%, #bae6fd 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 8px 28px rgba(4, 14, 28, 0.62));
}

.ml-subtitle {
  margin: 0;
  font-size: clamp(14.5px, 1.6vw, 17px);
  font-weight: 500;
  line-height: 1.6;
  color: rgba(241, 245, 249, 0.92);
  text-shadow: 0 2px 14px rgba(4, 12, 24, 0.72);
  max-width: 500px;
}

.ml-feature-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}
.ml-feat-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.56);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
  font-size: 12.2px;
  font-weight: 700;
  box-shadow: 0 6px 18px rgba(2, 10, 22, 0.24);
}
.ml-feat-pill svg {
  color: #7dd3fc;
}

/* ---- Right Floating Card Column ---- */
.ml-card-col {
  width: 100%;
  display: flex;
  justify-content: flex-end;
}

/* Local Entry Card (matches AuthPanel glass design 100%) */
.ml-local-card {
  width: 100%;
  max-width: 420px;
  padding: 28px 26px 24px;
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
  gap: 18px;
  box-sizing: border-box;
  text-align: left;
}
.ml-local-badge {
  width: fit-content;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.36);
  color: #bae6fd;
  font-size: 11.5px;
  font-weight: 700;
  margin-bottom: 10px;
}
.ml-local-head h2 {
  margin: 0 0 6px;
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #ffffff;
}
.ml-local-head p {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
  line-height: 1.5;
}
.ml-local-status {
  padding: 13px 15px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.18);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.ml-local-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}
.ml-local-row span { color: #94a3b8; font-weight: 600; }
.ml-local-row b { color: #f8fafc; font-weight: 800; }

.ml-local-cta {
  width: 100%;
  height: 48px;
  border-radius: 15px;
  border: 1px solid rgba(125, 211, 252, 0.5);
  background: linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%);
  color: #ffffff;
  font: inherit;
  font-size: 15px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  cursor: pointer;
  box-shadow:
    0 12px 30px rgba(14, 165, 233, 0.36),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
  transition: transform 0.14s ease, filter 0.16s ease, box-shadow 0.18s ease;
}
.ml-local-cta:hover {
  filter: brightness(1.07);
  transform: translateY(-1px);
  box-shadow:
    0 16px 36px rgba(20, 184, 166, 0.44),
    inset 0 1px 0 rgba(255, 255, 255, 0.42);
}
.ml-local-cta:active { transform: translateY(1px); }
.ml-local-foot {
  text-align: center;
  font-size: 11.5px;
  font-weight: 600;
  color: #64748b;
  padding-top: 10px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}

@media (max-width: 900px) {
  .ml-shell {
    grid-template-columns: 1fr;
    max-width: 460px;
    gap: 20px;
  }
  .ml-hero {
    align-items: center;
    text-align: center;
    gap: 10px;
  }
  .ml-feature-pills {
    justify-content: center;
  }
  .ml-card-col {
    justify-content: center;
  }
}
@media (max-width: 520px) {
  .ml-screen {
    align-items: flex-start;
    padding:
      calc(14px + env(safe-area-inset-top))
      calc(12px + env(safe-area-inset-right))
      calc(20px + env(safe-area-inset-bottom))
      calc(12px + env(safe-area-inset-left));
  }
  .ml-shell {
    gap: 16px;
  }
  .ml-title {
    font-size: clamp(32px, 10vw, 44px);
    padding-top: 2px;
  }
  .ml-subtitle {
    font-size: 13.2px;
    line-height: 1.5;
  }
  .ml-status-pill {
    font-size: 11px;
    padding: 5px 11px;
  }
  .ml-eyebrow {
    font-size: 10.5px;
    letter-spacing: 0.22em;
    margin-top: 2px;
  }
  .ml-feat-pill {
    padding: 5px 10px;
    font-size: 11px;
    gap: 5px;
  }
  .ml-local-card {
    padding: 20px 18px 18px;
    border-radius: 20px;
    gap: 14px;
  }
  .ml-local-head h2 {
    font-size: 20px;
  }
}
@media (max-height: 500px) and (min-width: 600px) {
  .ml-screen {
    align-items: flex-start;
    padding:
      calc(6px + env(safe-area-inset-top))
      calc(14px + env(safe-area-inset-right))
      calc(8px + env(safe-area-inset-bottom))
      calc(14px + env(safe-area-inset-left));
  }
  .ml-shell {
    grid-template-columns: minmax(0, 1fr) minmax(300px, 370px);
    max-width: 820px;
    gap: 18px;
    margin: auto;
  }
  .ml-hero {
    align-items: flex-start;
    text-align: left;
    gap: 7px;
  }
  .ml-title {
    font-size: clamp(28px, 4.4vw, 40px);
    padding-top: 0;
  }
  .ml-subtitle {
    font-size: 12.5px;
    line-height: 1.4;
  }
  .ml-feature-pills {
    justify-content: flex-start;
    gap: 5px;
    margin-top: 2px;
  }
  .ml-feat-pill {
    padding: 4px 9px;
    font-size: 10.5px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ml-ff, .ml-status-dot { animation: none !important; }
}
`;
