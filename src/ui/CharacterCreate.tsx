import { useEffect, useMemo, useRef, useState } from 'react';
import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { CHIBI_MODELS, type ChibiModelDef } from '../art/chibiSprites';
import { fitsGender, type CosmeticKind } from '../game/config/shops';
import { STARTER_COSMETICS } from '../game/config/tackle';
import {
  checkCharacterNameAvailable,
  createCharacterInDb,
  normalizeCharName,
  useCharacters,
} from '../services/characterApi';
import { sfx, unlockAudio } from '../world/sfx';
import { AvatarView } from './AvatarView';
import { HeroDoll, type DollView } from './HeroDoll';

const SUGGEST = {
  m: [
    'Hải Đăng',
    'Minh Phong',
    'Bảo Nam',
    'Hoàng Lâm',
    'Tuấn Kiệt',
    'Quốc Anh',
    'Thiên Hải',
    'Gia Huy',
    'Đức Anh',
    'Nhật Minh',
    'Khải Nguyên',
    'Trường Giang',
  ],
  f: [
    'Ngọc Lan',
    'Hạ Vy',
    'Thảo Nhi',
    'Sen Hồng',
    'Khánh An',
    'Mai Phương',
    'Bích Thủy',
    'Linh Đan',
    'Thanh Trúc',
    'Minh Châu',
    'An Nhiên',
    'Thùy Dương',
  ],
};

const STARTER_SET = new Set(STARTER_COSMETICS);

const EMPTY_COSMETICS: Partial<Record<CosmeticKind, string | null>> = {
  hat: null,
  top: null,
  bottom: null,
  shoes: null,
  face: null,
  back: null,
  neck: null,
  ear: null,
  wings: null,
  pet: null,
};

const CREATE_DIRS: readonly { dir: DollView; label: string }[] = [
  { dir: 'down', label: 'Trước' },
  { dir: 'side', label: 'Phải' },
  { dir: 'up', label: 'Sau' },
  { dir: 'left', label: 'Trái' },
];

type NameStatus = 'empty' | 'invalid' | 'checking' | 'available' | 'taken';

/**
 * Chuẩn hóa màu hào quang bệ đứng cho cả 12 nhân vật (tránh trùng các mã hex đặt trước
 * của SSR/UR/MYTHIC bên trong HeroDoll như f_lotus #fbbf24 hay f_sailor #f472b6).
 */
const STAGE_AURA_SAFE_HEX: Record<string, string> = {
  '#fbbf24': '#fbbd26',
  '#f59e0b': '#f59f0d',
  '#eab308': '#eab40a',
  '#f472b6': '#f474b8',
  '#ec4899': '#ec4a9b',
  '#f43f5e': '#f44160',
  '#e11d48': '#e11f4a',
  '#22d3ee': '#24d3ec',
  '#06b6d4': '#08b6d2',
  '#00f5d4': '#04f3d2',
};

function normalizeStageAura(accent: string): string {
  const key = accent.trim().toLowerCase();
  return STAGE_AURA_SAFE_HEX[key] ?? accent;
}

/** Ánh xạ tên mã vật phẩm kế thừa sang ID chuẩn hiện có trong cấu hình trang phục */
const LEGACY_ITEM_ALIAS: Record<string, string> = {
  shoes_loafers: 'shoes_loafer',
};

/** Tính toán kiểu tóc & bộ trang phục tân thủ hợp lệ khi khởi tạo nhân vật mới */
function resolvePersistedModel(
  m: ChibiModelDef,
  owned: Set<string>,
): { hairStyle: HairStyle; slots: Partial<Record<CosmeticKind, string | null>> } {
  const slots: Partial<Record<CosmeticKind, string | null>> = {};
  const keys: CosmeticKind[] = ['hat', 'top', 'bottom', 'shoes', 'face', 'back', 'neck'];
  const pickOwned = (...candidates: (string | null | undefined)[]): string | null => {
    for (const raw of candidates) {
      if (!raw) continue;
      const mapped = LEGACY_ITEM_ALIAS[raw] ?? raw;
      if (owned.has(mapped) && fitsGender(mapped, m.gender)) return mapped;
    }
    return null;
  };

  for (const k of keys) {
    slots[k] = pickOwned(m.slots[k]);
  }

  // Fallback riêng theo từng mẫu để không bao giờ trống áo/mũ/giày tân thủ
  if (m.id === 'f_cozy' && !slots.top) {
    slots.top = pickOwned('top_hoodie', 'top_tee');
  }
  if (m.id === 'f_kimono' && !slots.top) {
    slots.top = pickOwned('top_sundress_daisy', 'top_tee');
  }
  if (m.id === 'm_captain') {
    if (!slots.top) slots.top = pickOwned('top_sailor', 'top_angler_vest', 'top_tee');
    if (!slots.hat) slots.hat = pickOwned('hat_cap');
  }
  if (!slots.top) {
    slots.top = pickOwned(m.gender === 'f' ? 'top_sundress_daisy' : 'top_tee', 'top_tee');
  }
  if (!slots.bottom) {
    slots.bottom = pickOwned(
      m.gender === 'f' ? 'bottom_denim_skirt' : 'bottom_jeans',
      'bottom_beach_shorts',
      'bottom_shorts',
    );
  }
  if (!slots.shoes && m.slots.shoes) {
    slots.shoes = pickOwned(m.slots.shoes, 'shoes_loafer', 'shoes_sneaker', 'shoes_sandals', 'shoes_boots');
  }
  return { hairStyle: m.hairStyle, slots };
}

/** Tạo AvatarLook sạch (nhân vật gốc, không đội mũ/phụ kiện che tóc) cho từng thẻ mẫu nhân vật */
function cleanBaseLookOf(m: ChibiModelDef): AvatarLook {
  return lookOf({
    chibiId: m.id,
    gender: m.gender,
    skin: 1,
    hair: m.hair,
    hairStyle: m.hairStyle,
    eyes: m.eyes,
    eyeStyle: 'sparkle',
    cloth: 0,
    armor: null,
    cosmetics: EMPTY_COSMETICS,
  });
}

/* ==================== Crisp Inline Icons ==================== */

function IconArrowLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  );
}

function IconArrowRight() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function IconDice() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="3" />
      <circle cx="8.5" cy="8.5" r="1" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="1" fill="currentColor" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
      <circle cx="8.5" cy="15.5" r="1" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1" fill="currentColor" />
    </svg>
  );
}

function IconCheck({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconAlert() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

export interface CharacterCreateProps {
  slot?: 1 | 2 | 3;
  editCharId?: string | null;
  canCancel?: boolean;
  onDone: () => void;
  onCancel?: () => void;
}

export function CharacterCreate({
  slot = 1,
  canCancel = false,
  onDone,
  onCancel,
}: CharacterCreateProps) {
  const { list, saving } = useCharacters();
  const isLocked = list.length >= 1;
  const initModel = CHIBI_MODELS[0];

  const [gender, setGender] = useState<'m' | 'f'>(initModel.gender);
  const [selectedModel, setSelectedModel] = useState<ChibiModelDef>(initModel);
  const [showStarterOutfit, setShowStarterOutfit] = useState<boolean>(false);
  const [stageDir, setStageDir] = useState<DollView>('down');
  const [zoom, setZoom] = useState<'full' | 'closeup'>('full');
  const [sparkleKey, setSparkleKey] = useState<number>(0);

  const [hairStyle, setHairStyle] = useState<HairStyle>(initModel.hairStyle);
  const [hair, setHair] = useState<number>(initModel.hair);
  const skin = 1;
  const [eyes, setEyes] = useState<number>(initModel.eyes);
  const eyeStyle = 'sparkle';
  const [name, setName] = useState<string>('');

  const [nameStatus, setNameStatus] = useState<NameStatus>('empty');
  const [nameReason, setNameReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const checkSeqRef = useRef(0);

  const modelsForGender = useMemo(
    () => CHIBI_MODELS.filter((m) => m.gender === gender),
    [gender],
  );

  const cardBaseLooks = useMemo(() => {
    const map = new Map<string, AvatarLook>();
    for (const m of CHIBI_MODELS) {
      map.set(m.id, cleanBaseLookOf(m));
    }
    return map;
  }, []);

  const trimmedName = normalizeCharName(name);

  // Kiểm tra trùng tên thời gian thực (debounce 260ms, đối chiếu toàn bộ DB & danh sách nhân vật đã có)
  useEffect(() => {
    const seq = ++checkSeqRef.current;

    if (trimmedName.length === 0) {
      setNameStatus('empty');
      setNameReason('');
      return;
    }

    if (trimmedName.length < 2 || trimmedName.length > 16) {
      setNameStatus('invalid');
      setNameReason('Tên nhân vật phải dài từ 2 đến 16 ký tự.');
      return;
    }

    setNameStatus('checking');
    setNameReason('');

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void checkCharacterNameAvailable(trimmedName, null).then((res) => {
        if (cancelled || seq !== checkSeqRef.current) return;
        if (res.available) {
          setNameStatus('available');
          setNameReason('');
        } else {
          setNameStatus('taken');
          setNameReason(res.reason || 'Tên nhân vật đã có người sử dụng, hãy chọn tên khác!');
        }
      });
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmedName, list]);

  const applyModel = (m: ChibiModelDef) => {
    sfx.click();
    setSelectedModel(m);
    setGender(m.gender);
    setHairStyle(m.hairStyle);
    setHair(m.hair);
    setEyes(m.eyes);
    setSparkleKey((n) => n + 1);
  };

  const pickGender = (g: 'm' | 'f') => {
    if (g === gender) return;
    setGender(g);
    const firstOfGender = CHIBI_MODELS.find((m) => m.gender === g) ?? CHIBI_MODELS[0];
    applyModel(firstOfGender);
  };

  const persistedStarter = useMemo(
    () => resolvePersistedModel(selectedModel, STARTER_SET),
    [selectedModel],
  );

  const stageCosmetics = useMemo(
    () =>
      showStarterOutfit
        ? ({
            ...EMPTY_COSMETICS,
            ...persistedStarter.slots,
          } as Partial<Record<CosmeticKind, string | null>>)
        : EMPTY_COSMETICS,
    [showStarterOutfit, persistedStarter.slots],
  );

  const look = useMemo(
    () =>
      lookOf({
        chibiId: selectedModel.id,
        gender,
        skin,
        hair,
        hairStyle,
        eyes,
        eyeStyle,
        cloth: 0,
        armor: null,
        cosmetics: stageCosmetics,
      }),
    [selectedModel.id, gender, hair, hairStyle, eyes, stageCosmetics],
  );

  // Gợi ý tên ngẫu nhiên, luôn bỏ qua tên đã tồn tại trong danh sách nhân vật
  const pickRandomName = () => {
    sfx.click();
    const usedLower = new Set(list.map((c) => normalizeCharName(c.name).toLowerCase()));
    const curLower = trimmedName.toLowerCase();
    const pool = SUGGEST[gender];
    const unused = pool.filter((n) => {
      const lo = normalizeCharName(n).toLowerCase();
      return !usedLower.has(lo) && lo !== curLower;
    });

    setSubmitError('');
    if (unused.length > 0) {
      setName(unused[Math.floor(Math.random() * unused.length)]);
      return;
    }

    const base = pool[Math.floor(Math.random() * pool.length)];
    for (let n = 2; n <= 99; n++) {
      const cand = `${base} ${n}`.slice(0, 16);
      const lo = cand.toLowerCase();
      if (!usedLower.has(lo) && lo !== curLower) {
        setName(cand);
        return;
      }
    }
  };

  const isBusy = submitting || saving;
  const canSubmit = !isLocked && nameStatus === 'available' && !isBusy;

  // Hỗ trợ phím Escape để quay lại khi được phép hủy
  useEffect(() => {
    if (!canCancel || !onCancel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        e.preventDefault();
        sfx.click();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canCancel, onCancel, isBusy]);

  const stageAuraColor = useMemo(() => normalizeStageAura(selectedModel.accent), [selectedModel.accent]);

  const handleSave = async () => {
    if (isLocked) {
      setSubmitError('Tài khoản này đã tạo nhân vật cố định và không thể tạo hoặc đổi nhân vật khác!');
      return;
    }
    if (!canSubmit) return;
    setSubmitError('');
    unlockAudio();
    setSubmitting(true);
    try {
      const created = await createCharacterInDb({
        slot,
        name: trimmedName,
        gender,
        chibiId: selectedModel.id,
        hair,
        hairStyle: persistedStarter.hairStyle,
        skin,
        eyes,
        eyeStyle,
        cloth: 0,
        presetSlots: persistedStarter.slots,
      });
      if (!created) {
        const apiErr = useCharacters.getState().error;
        const msg = apiErr || 'Không thể tạo nhân vật mới. Vui lòng thử lại.';
        setSubmitError(msg);
        const lower = msg.toLowerCase();
        if (lower.includes('tên') && (lower.includes('sử dụng') || lower.includes('tồn tại'))) {
          setNameStatus('taken');
          setNameReason(msg);
        }
        return;
      }
      onDone();
    } catch (e: any) {
      setSubmitError(e?.message || 'Đã xảy ra lỗi khi lưu nhân vật.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cc-root">
      <style>{CHARACTER_CREATE_CSS}</style>
      <div className="cc-scrim" aria-hidden="true" />

      {/* ==================== MINIMAL TOP BAR ==================== */}
      <header className="cc-topbar">
        <div className="cc-brand">HỒ THANH BÌNH</div>
        <div className="cc-top-badge">✨ 12 Nhân Vật Studio · Phối 175+ Trang Phục</div>
      </header>

      {/* ==================== CLEAN 2-COLUMN CREATE LAYOUT ==================== */}
      <main className="cc-main">
        {/* LEFT STAGE: PERMANENT IDENTITY LIVE SHOWCASE */}
        <section className="cc-stage-col">
          <div className="cc-showcase">
            {/* Preview Mode Toggle: Clean Base vs Starter Outfit + Zoom */}
            <div className="cc-stage-toolbar">
              <div className="cc-mode-toggle" role="group" aria-label="Chế độ xem nhân vật">
                <button
                  type="button"
                  aria-pressed={!showStarterOutfit}
                  className={`cc-mode-btn ${!showStarterOutfit ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setShowStarterOutfit(false);
                    setSparkleKey((n) => n + 1);
                  }}
                >
                  👤 Xem nhân vật gốc
                </button>
                <button
                  type="button"
                  aria-pressed={showStarterOutfit}
                  className={`cc-mode-btn ${showStarterOutfit ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setShowStarterOutfit(true);
                    setSparkleKey((n) => n + 1);
                  }}
                >
                  👗 Xem với đồ tân thủ
                </button>
              </div>

              <button
                type="button"
                aria-pressed={zoom === 'closeup'}
                className={`cc-zoom-btn ${zoom === 'closeup' ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setZoom((z) => (z === 'full' ? 'closeup' : 'full'));
                }}
                title={zoom === 'closeup' ? 'Chuyển về toàn thân' : 'Phóng to xem khuôn mặt & kiểu tóc'}
              >
                {zoom === 'closeup' ? '🔍 Toàn thân' : '🔎 Cận cảnh'}
              </button>
            </div>

            <div className={`cc-doll-stage ${zoom === 'closeup' ? 'is-closeup' : ''}`}>
              <div
                className="cc-pedestal-glow"
                style={{ ['--accent' as string]: selectedModel.accent }}
                aria-hidden="true"
              />
              <div className="cc-doll-holder">
                <HeroDoll
                  look={look}
                  chibiId={selectedModel.id}
                  held={showStarterOutfit ? 'rod_bamboo' : null}
                  wings={null}
                  pet={null}
                  baseOnly={!showStarterOutfit}
                  scale={4.7}
                  dir={stageDir}
                  onDirChange={setStageDir}
                  zoom={zoom}
                  sparkleKey={sparkleKey}
                  rarityAura={stageAuraColor}
                  showControls={false}
                />
              </div>
              <div className="cc-pier-pedestal" aria-hidden="true">
                <div className="cc-pier-inner" />
              </div>
            </div>

            {/* 4-Direction Turntable */}
            <div className="cc-dir-strip" role="group" aria-label="Xoay hướng nhân vật">
              {CREATE_DIRS.map(({ dir, label }) => (
                <button
                  key={dir}
                  type="button"
                  aria-pressed={stageDir === dir}
                  className={`cc-dir-btn ${stageDir === dir ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setStageDir(dir);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Character Identity Card */}
            <div className="cc-identity-card" style={{ ['--accent' as string]: selectedModel.accent }}>
              <div className="cc-identity-head">
                <span className="cc-identity-tag">{selectedModel.tag}</span>
                <strong className="cc-identity-name">{selectedModel.name}</strong>
              </div>
              <p className="cc-identity-desc">{selectedModel.desc}</p>
              <span className="cc-identity-hint">
                {showStarterOutfit
                  ? '👗 Đang thử bộ tân thủ · Khuôn mặt & mái tóc gốc luôn giữ nguyên 100%.'
                  : '✨ Diện mạo gốc vĩnh viễn · Tự do phối 175+ trang phục trong game!'}
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT GLASS CARD: PERMANENT CHARACTER IDENTITY PICKER */}
        <section className="cc-form-col">
          <div className="cc-card">
            <div className="cc-head">
              <span className="cc-eyebrow">DANH TÍNH NHÂN VẬT CỐ ĐỊNH</span>
              <h1 className="cc-title">Chọn nhân vật của bạn</h1>
            </div>

            {/* Step 1: Giới tính */}
            <div className="cc-step">
              <div className="cc-label-row">
                <span className="cc-label">1. Chọn giới tính</span>
                <span className="cc-char-count">6 Nữ · 6 Nam</span>
              </div>
              <div className="cc-gender-tabs" role="group" aria-label="Chọn giới tính">
                <button
                  type="button"
                  aria-pressed={gender === 'f'}
                  className={`cc-gender-btn f ${gender === 'f' ? 'on' : ''}`}
                  onClick={() => pickGender('f')}
                >
                  Nữ (6)
                </button>
                <button
                  type="button"
                  aria-pressed={gender === 'm'}
                  className={`cc-gender-btn m ${gender === 'm' ? 'on' : ''}`}
                  onClick={() => pickGender('m')}
                >
                  Nam (6)
                </button>
              </div>
            </div>

            {/* Step 2: Chọn 1 trong 12 nhân vật cố định (chân dung gốc sắc nét, không bị mũ che tóc) */}
            <div className="cc-step">
              <div className="cc-label-row">
                <span className="cc-label">2. Chọn khuôn mặt &amp; kiểu tóc yêu thích</span>
                <span className="cc-char-count">Cố định vĩnh viễn</span>
              </div>
              <div className="cc-model-grid">
                {modelsForGender.map((m) => {
                  const active = selectedModel.id === m.id;
                  const baseLook = cardBaseLooks.get(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={active}
                      className={`cc-model-card ${active ? 'on' : ''}`}
                      style={{ ['--accent' as string]: m.accent }}
                      onClick={() => applyModel(m)}
                    >
                      {active && (
                        <span className="cc-check-dot" aria-hidden="true">
                          <IconCheck size={10} />
                        </span>
                      )}
                      <div className="cc-portrait">
                        <AvatarView
                          chibiId={m.id}
                          look={baseLook}
                          baseOnly
                          head
                          scale={3.0}
                          animate={false}
                        />
                      </div>
                      <span className="cc-model-name">{m.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Tên nhân vật + Kiểm tra trùng tên thời gian thực */}
            <div className="cc-step">
              <div className="cc-label-row">
                <label htmlFor="cc-char-name" className="cc-label">
                  3. Đặt tên cần thủ
                </label>
                <span className="cc-char-count">{trimmedName.length}/16</span>
              </div>

              <div className="cc-input-wrap">
                <input
                  id="cc-char-name"
                  type="text"
                  className={`cc-input ${nameStatus}`}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (submitError) setSubmitError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && canSubmit) {
                      void handleSave();
                    }
                  }}
                  maxLength={16}
                  placeholder="Nhập tên nhân vật (2–16 ký tự)…"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="cc-dice-btn"
                  onClick={pickRandomName}
                  title="Gợi ý tên ngẫu nhiên"
                  aria-label="Gợi ý tên ngẫu nhiên"
                >
                  <IconDice />
                </button>
              </div>

              <div className={`cc-name-status ${nameStatus}`} role="status" aria-live="polite">
                {nameStatus === 'checking' && (
                  <>
                    <span className="cc-mini-spin" aria-hidden="true" />
                    <span>Đang kiểm tra tên…</span>
                  </>
                )}
                {nameStatus === 'taken' && (
                  <>
                    <IconAlert />
                    <span>{nameReason || 'Tên nhân vật đã có người sử dụng, hãy chọn tên khác!'}</span>
                  </>
                )}
                {nameStatus === 'invalid' && (
                  <>
                    <IconAlert />
                    <span>{nameReason || 'Tên nhân vật phải dài từ 2 đến 16 ký tự.'}</span>
                  </>
                )}
                {nameStatus === 'available' && (
                  <>
                    <IconCheck size={13} />
                    <span>Tên hợp lệ, có thể sử dụng</span>
                  </>
                )}
                {nameStatus === 'empty' && <span>Nhập 2–16 ký tự, không trùng với người chơi khác</span>}
              </div>
            </div>

            <div className="cc-lock-notice" role="note">
              🔒 Chọn 1 nhân vật cố định cho tài khoản — vào game bạn có thể câu cá kiếm tiền mua &amp; phối hàng trăm bộ trang phục lên chính nhân vật này!
            </div>

            {isLocked && (
              <div className="cc-err-banner" role="alert">
                Tài khoản này đã tạo nhân vật cố định và không thể tạo hoặc đổi nhân vật khác!
              </div>
            )}

            {!isLocked && submitError && nameStatus !== 'taken' && (
              <div className="cc-err-banner" role="alert">{submitError}</div>
            )}

            {/* Step 4: Footer actions */}
            <footer className="cc-footer">
              {canCancel && onCancel && (
                <button type="button" className="cc-back-btn" disabled={isBusy} onClick={onCancel}>
                  <IconArrowLeft />
                  <span>Quay lại</span>
                </button>
              )}

              <button
                type="button"
                className="cc-submit-btn"
                disabled={!canSubmit}
                onClick={() => void handleSave()}
              >
                {isBusy ? (
                  <>
                    <span className="cc-btn-spin" />
                    <span>Đang lưu…</span>
                  </>
                ) : (
                  <>
                    <span>Khóa Nhân Vật &amp; Bắt Đầu</span>
                    <IconArrowRight />
                  </>
                )}
              </button>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}

const CHARACTER_CREATE_CSS = `
.cc-root {
  position: fixed;
  inset: 0;
  height: 100dvh;
  z-index: 42;
  display: flex;
  flex-direction: column;
  background-image: url('./assets/bg-charselect.jpg');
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
}
.cc-scrim {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(6, 18, 32, 0.38) 0%, rgba(6, 18, 32, 0.1) 30%, rgba(6, 18, 32, 0.28) 76%, rgba(5, 14, 26, 0.62) 100%),
    linear-gradient(90deg, rgba(6, 18, 32, 0.14) 0%, rgba(6, 18, 32, 0.14) 48%, rgba(6, 18, 32, 0.54) 100%);
}

/* ---- Top Bar ---- */
.cc-topbar {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding:
    calc(10px + env(safe-area-inset-top))
    calc(clamp(14px, 3vw, 38px) + env(safe-area-inset-right))
    6px
    calc(clamp(14px, 3vw, 38px) + env(safe-area-inset-left));
}
.cc-brand {
  padding: 7px 15px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.66);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.18);
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.09em;
  color: #ffffff;
  box-shadow: 0 8px 24px rgba(2, 10, 22, 0.24);
}
.cc-top-badge {
  padding: 6px 13px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.62);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(251, 191, 36, 0.34);
  font-size: 11.8px;
  font-weight: 700;
  color: #fef3c7;
  box-shadow: 0 8px 22px rgba(2, 10, 22, 0.24);
}

/* ---- 2-Column Main ---- */
.cc-main {
  position: relative;
  z-index: 4;
  flex: 1;
  width: 100%;
  max-width: 1160px;
  margin: 0 auto;
  padding:
    2px
    calc(clamp(14px, 3vw, 38px) + env(safe-area-inset-right))
    calc(18px + env(safe-area-inset-bottom))
    calc(clamp(14px, 3vw, 38px) + env(safe-area-inset-left));
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(370px, 460px);
  gap: clamp(18px, 3.2vw, 46px);
  align-items: center;
  box-sizing: border-box;
}

/* ---- Left Stage ---- */
.cc-stage-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.cc-showcase {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
}
.cc-stage-toolbar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cc-mode-toggle {
  display: inline-flex;
  padding: 4px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.72);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 10px 24px rgba(2, 10, 22, 0.34);
}
.cc-mode-btn {
  border: none;
  border-radius: 999px;
  padding: 6px 13px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  white-space: nowrap;
}
.cc-mode-btn:hover:not(.on) {
  color: #f8fafc;
}
.cc-mode-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(14, 165, 233, 0.36);
}
.cc-zoom-btn {
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  padding: 8px 13px;
  background: rgba(10, 22, 38, 0.72);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #e2e8f0;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.cc-zoom-btn:hover {
  border-color: rgba(125, 211, 252, 0.6);
  color: #ffffff;
}
.cc-zoom-btn.on {
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.28), rgba(245, 158, 11, 0.24));
  border-color: rgba(253, 224, 71, 0.65);
  color: #fef08a;
}

.cc-doll-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  overflow: visible;
  min-height: 226px;
}
.cc-pedestal-glow {
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 300px;
  height: 128px;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--accent, #fbbf24) 36%, transparent) 0%,
    rgba(56, 189, 248, 0.18) 52%,
    transparent 74%
  );
  filter: blur(12px);
  pointer-events: none;
}
.cc-doll-holder {
  position: relative;
  z-index: 3;
  margin-bottom: -24px;
  filter: drop-shadow(0 8px 16px rgba(3, 12, 24, 0.36));
  transition: margin-bottom 0.28s ease;
}
.cc-pier-pedestal {
  position: relative;
  z-index: 2;
  width: 248px;
  height: 46px;
  border-radius: 50%;
  background:
    radial-gradient(ellipse at 50% 38%, rgba(254, 215, 170, 0.52) 0%, rgba(180, 114, 58, 0.72) 56%, rgba(92, 54, 28, 0.86) 100%);
  border: 1.5px solid rgba(253, 230, 138, 0.65);
  box-shadow:
    0 14px 30px rgba(2, 10, 22, 0.48),
    0 4px 0 rgba(74, 42, 20, 0.82),
    inset 0 2px 10px rgba(255, 251, 235, 0.42);
  display: grid;
  place-items: center;
  pointer-events: none;
  transition: opacity 0.24s ease, transform 0.26s ease, visibility 0.24s ease;
}
.cc-doll-stage.is-closeup .cc-doll-holder {
  margin-bottom: 0;
}
.cc-doll-stage.is-closeup .cc-pier-pedestal {
  opacity: 0;
  transform: scale(0.86) translateY(10px);
  visibility: hidden;
}
.cc-doll-stage.is-closeup .cc-pedestal-glow {
  bottom: 24px;
  opacity: 0.7;
}
.cc-pier-inner {
  width: 76%;
  height: 60%;
  border-radius: 50%;
  border: 1px solid rgba(255, 247, 224, 0.36);
  background: radial-gradient(ellipse at center, rgba(255, 251, 235, 0.22), transparent 74%);
}

.cc-dir-strip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.68);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.16);
}
.cc-dir-btn {
  border: none;
  border-radius: 999px;
  padding: 4px 12px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.cc-dir-btn:hover:not(.on) {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}
.cc-dir-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(14, 165, 233, 0.34);
}

.cc-identity-card {
  width: 100%;
  max-width: 400px;
  padding: 9px 14px;
  border-radius: 16px;
  background: rgba(10, 22, 38, 0.78);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid color-mix(in srgb, var(--accent, #38bdf8) 44%, rgba(255, 255, 255, 0.16));
  box-shadow: 0 12px 30px rgba(2, 10, 22, 0.36);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.cc-identity-head {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}
.cc-identity-tag {
  font-size: 10.6px;
  font-weight: 800;
  padding: 2px 9px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent, #38bdf8) 20%, rgba(15, 23, 42, 0.8));
  border: 1px solid color-mix(in srgb, var(--accent, #38bdf8) 55%, transparent);
  color: #fef3c7;
}
.cc-identity-name {
  font-size: 14.5px;
  font-weight: 800;
  color: #ffffff;
}
.cc-identity-desc {
  margin: 0;
  font-size: 11.8px;
  color: #e2e8f0;
  line-height: 1.38;
}
.cc-identity-hint {
  font-size: 10.6px;
  font-weight: 600;
  color: #94a3b8;
  line-height: 1.32;
}

/* ---- Right Glass Form Card ---- */
.cc-form-col {
  width: 100%;
  min-width: 0;
}
.cc-card {
  padding: 15px 18px;
  border-radius: 21px;
  background: linear-gradient(165deg, rgba(10, 22, 38, 0.80) 0%, rgba(7, 16, 29, 0.92) 100%);
  backdrop-filter: blur(22px) saturate(155%);
  -webkit-backdrop-filter: blur(22px) saturate(155%);
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow:
    0 24px 60px rgba(2, 8, 20, 0.54),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cc-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cc-eyebrow {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: #fde68a;
}
.cc-title {
  margin: 0;
  font-size: 18.5px;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.015em;
}

.cc-step {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.cc-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cc-label {
  font-size: 12px;
  font-weight: 700;
  color: #e2e8f0;
}
.cc-char-count {
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
}

/* 1. Gender 2-tab pill */
.cc-gender-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  padding: 3.5px;
  border-radius: 13px;
  background: rgba(2, 10, 22, 0.52);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.cc-gender-btn {
  height: 32px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}
.cc-gender-btn:hover:not(.on) {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.05);
}
.cc-gender-btn.m.on {
  background: linear-gradient(135deg, #0284c7, #0ea5e9);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(14, 165, 233, 0.34);
}
.cc-gender-btn.f.on {
  background: linear-gradient(135deg, #db2777, #ec4899);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(236, 72, 153, 0.34);
}

/* 2. 3x2 Model Grid */
.cc-model-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.cc-model-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 5px 6px;
  border-radius: 13px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 26, 46, 0.68);
  color: #e2e8f0;
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.cc-model-card:hover {
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--accent, #7dd3fc) 65%, #ffffff);
  background: rgba(18, 34, 60, 0.84);
}
.cc-model-card.on {
  border-color: var(--accent, #38bdf8);
  background: linear-gradient(
    160deg,
    color-mix(in srgb, var(--accent, #0ea5e9) 26%, transparent),
    rgba(15, 26, 46, 0.92)
  );
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent, #38bdf8) 55%, transparent),
    0 8px 20px rgba(14, 165, 233, 0.24);
  color: #ffffff;
}
.cc-check-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  display: grid;
  place-items: center;
}
.cc-portrait {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.24), rgba(8, 19, 34, 0.92));
  border: 2px solid rgba(255, 255, 255, 0.2);
}
.cc-model-card.on .cc-portrait {
  border-color: var(--accent, #7dd3fc);
}
.cc-portrait canvas {
  width: 100% !important;
  height: 100% !important;
  display: block;
}
.cc-model-name {
  font-size: 10.6px;
  font-weight: 700;
  line-height: 1.2;
  color: #f1f5f9;
  min-height: 2.2em;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 3. Name Input & Live Uniqueness Status */
.cc-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.cc-input {
  width: 100%;
  height: 39px;
  padding: 0 44px 0 13px;
  border-radius: 12px;
  border: 1.5px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.8);
  color: #ffffff;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  box-sizing: border-box;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
.cc-input::placeholder {
  color: #64748b;
  font-weight: 500;
}
.cc-input:focus {
  outline: none;
  border-color: #38bdf8;
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.2);
}
.cc-input.available {
  border-color: rgba(52, 211, 153, 0.72);
}
.cc-input.available:focus {
  border-color: #34d399;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.2);
}
.cc-input.taken,
.cc-input.invalid {
  border-color: rgba(251, 113, 133, 0.8);
}
.cc-input.taken:focus,
.cc-input.invalid:focus {
  border-color: #fb7185;
  box-shadow: 0 0 0 3px rgba(244, 63, 94, 0.22);
}

.cc-dice-btn {
  position: absolute;
  right: 6px;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  border: 1px solid rgba(56, 189, 248, 0.34);
  background: rgba(14, 165, 233, 0.16);
  color: #7dd3fc;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.cc-dice-btn:hover {
  background: rgba(14, 165, 233, 0.32);
  color: #ffffff;
}

.cc-name-status {
  min-height: 18px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  line-height: 1.35;
}
.cc-name-status.checking { color: #7dd3fc; }
.cc-name-status.available { color: #34d399; }
.cc-name-status.taken,
.cc-name-status.invalid { color: #fda4af; }
.cc-mini-spin {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgba(125, 211, 252, 0.3);
  border-top-color: #7dd3fc;
  flex-shrink: 0;
  animation: ccSpin 0.7s linear infinite;
}

.cc-lock-notice {
  padding: 7px 11px;
  border-radius: 11px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(14, 165, 233, 0.10));
  border: 1px solid rgba(251, 191, 36, 0.44);
  color: #fef3c7;
  font-size: 11.2px;
  font-weight: 600;
  line-height: 1.4;
}

.cc-err-banner {
  padding: 8px 11px;
  border-radius: 10px;
  background: rgba(244, 63, 94, 0.16);
  border: 1px solid rgba(251, 113, 133, 0.44);
  color: #fecdd3;
  font-size: 11.8px;
  font-weight: 600;
}

/* 4. Footer Row */
.cc-root .cc-footer {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  justify-content: space-between;
  gap: 10px;
  padding-top: 2px;
  margin-top: 0;
  width: 100%;
}
.cc-back-btn {
  height: 41px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.14s ease, color 0.14s ease;
}
.cc-back-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.13);
  color: #ffffff;
}
.cc-submit-btn {
  flex: 1;
  min-height: 42px;
  height: auto;
  padding: 8px 14px;
  line-height: 1.25;
  text-align: center;
  border-radius: 12px;
  border: 1px solid rgba(125, 211, 252, 0.5);
  background: linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%);
  color: #ffffff;
  font: inherit;
  font-size: 13.8px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  box-shadow: 0 10px 26px rgba(14, 165, 233, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.32);
  transition: transform 0.14s ease, filter 0.15s ease;
}
.cc-submit-btn:hover:not(:disabled) {
  filter: brightness(1.07);
  transform: translateY(-1px);
}
.cc-submit-btn:active:not(:disabled) {
  transform: translateY(1px);
}
.cc-submit-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
  filter: saturate(0.45);
}
.cc-btn-spin {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2.2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  animation: ccSpin 0.75s linear infinite;
}
@keyframes ccSpin {
  to { transform: rotate(360deg); }
}

@media (max-width: 900px) {
  .cc-top-badge { display: none; }
  .cc-main {
    grid-template-columns: 1fr;
    max-width: 480px;
    gap: 12px;
    padding:
      4px
      calc(14px + env(safe-area-inset-right))
      calc(22px + env(safe-area-inset-bottom))
      calc(14px + env(safe-area-inset-left));
  }
}
@media (max-width: 520px) {
  .cc-topbar {
    padding:
      calc(8px + env(safe-area-inset-top))
      calc(12px + env(safe-area-inset-right))
      4px
      calc(12px + env(safe-area-inset-left));
  }
  .cc-main {
    padding:
      2px
      calc(12px + env(safe-area-inset-right))
      calc(20px + env(safe-area-inset-bottom))
      calc(12px + env(safe-area-inset-left));
    gap: 10px;
  }
  .cc-card {
    padding: 13px 12px;
    border-radius: 18px;
  }
  .cc-stage-toolbar {
    gap: 6px;
  }
  .cc-mode-btn {
    padding: 7px 9px;
    font-size: 11px;
    white-space: normal;
    line-height: 1.2;
  }
  .cc-zoom-btn {
    min-height: 34px;
    padding: 6px 10px;
    font-size: 11px;
  }
  .cc-doll-stage {
    min-height: 176px;
    transform: scale(0.84);
    transform-origin: center bottom;
    margin-top: -18px;
  }
  .cc-dir-btn {
    min-height: 34px;
    padding: 6px 12px;
  }
  .cc-gender-btn {
    height: 36px;
  }
  .cc-input {
    height: 44px;
    font-size: 16px;
    padding-right: 46px;
  }
  .cc-dice-btn {
    width: 36px;
    height: 36px;
    right: 4px;
  }
  .cc-back-btn {
    min-height: 44px;
    height: auto;
    padding: 0 11px;
    font-size: 12.2px;
  }
  .cc-submit-btn {
    min-height: 44px;
    font-size: 12.8px;
    padding: 8px 10px;
  }
  .cc-portrait {
    width: 44px;
    height: 44px;
  }
  .cc-model-name {
    font-size: 10.2px;
  }
}
@media (max-height: 500px) and (min-width: 600px) {
  .cc-topbar {
    padding:
      calc(6px + env(safe-area-inset-top))
      calc(16px + env(safe-area-inset-right))
      2px
      calc(16px + env(safe-area-inset-left));
  }
  .cc-main {
    grid-template-columns: minmax(220px, 0.85fr) minmax(320px, 1.15fr);
    max-width: 860px;
    gap: 14px;
    align-items: start;
    padding:
      2px
      calc(16px + env(safe-area-inset-right))
      calc(12px + env(safe-area-inset-bottom))
      calc(16px + env(safe-area-inset-left));
  }
  .cc-doll-stage {
    min-height: 164px;
    transform: scale(0.74);
    transform-origin: center bottom;
    margin-top: -28px;
  }
  .cc-card {
    padding: 11px 13px;
    gap: 9px;
  }
  .cc-input {
    height: 38px;
    font-size: 16px;
  }
}
`;
