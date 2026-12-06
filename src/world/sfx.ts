// Âm thanh tổng hợp bằng WebAudio — không cần file âm thanh ngoài

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;

try {
  muted = localStorage.getItem('nong-trai-mao-hiem:muted') === '1';
} catch {
  // bỏ qua
}

export const isMuted = () => muted;

export function setMuted(v: boolean) {
  muted = v;
  try {
    localStorage.setItem('nong-trai-mao-hiem:muted', v ? '1' : '0');
  } catch {
    // bỏ qua
  }
}

/** Trình duyệt chỉ cho phát âm thanh sau thao tác đầu tiên của người chơi (hỗ trợ cả trạng thái 'interrupted' trên iOS Safari) */
export function unlockAudio() {
  if (!ctx) {
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      ctx = new AudioCtor();
    } catch {
      return;
    }
  }
  const st = ctx.state as string;
  if (st === 'suspended' || st === 'interrupted') {
    void ctx.resume().catch(() => {});
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) {
      if (ctx.state === 'running') void ctx.suspend().catch(() => {});
    } else {
      const st = ctx.state as string;
      if (st === 'suspended' || st === 'interrupted') void ctx.resume().catch(() => {});
    }
  });
}

function getNoiseBuffer(): AudioBuffer | null {
  if (!ctx) return null;
  if (noiseBuf) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  if (muted || !ctx || ctx.state !== 'running') return;
  try {
    const safeDur = Math.max(0.005, dur);
    const safeVol = Math.max(0.001, vol);
    const t = ctx.currentTime + Math.max(0, delay);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + safeDur);
    gain.gain.setValueAtTime(safeVol, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + safeDur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + safeDur + 0.01);
  } catch {
    // tránh RangeError làm sập handler trên WebView cũ
  }
}

function noise(
  dur: number,
  vol: number,
  filterType: BiquadFilterType,
  freqStart: number,
  freqEnd?: number,
  q = 1.2,
  delay = 0,
) {
  if (muted || !ctx || ctx.state !== 'running') return;
  try {
    const buf = getNoiseBuffer();
    if (!buf) return;
    const safeDur = Math.max(0.005, dur);
    const safeVol = Math.max(0.001, vol);
    const t = ctx.currentTime + Math.max(0, delay);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, t);
    filter.frequency.setValueAtTime(Math.max(40, freqStart), t);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + safeDur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(safeVol, t + Math.min(0.02, safeDur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, t + safeDur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + safeDur + 0.015);
  } catch {
    // bỏ qua lỗi WebAudio cục bộ
  }
}

export const sfx = {
  // --- Âm thanh giao diện & tương tác cơ bản ---
  swing: () => tone(520, 0.08, 'triangle', 0.05, 220),
  hit: () => tone(180, 0.1, 'square', 0.07, 70),
  crit: () => {
    tone(260, 0.12, 'square', 0.08, 90);
    tone(900, 0.08, 'triangle', 0.05, 1400);
  },
  hurt: () => tone(140, 0.2, 'sawtooth', 0.07, 60),
  coin: () => {
    tone(988, 0.06, 'triangle', 0.05);
    tone(1319, 0.12, 'triangle', 0.05, undefined, 0.06);
  },
  harvest: () => tone(660, 0.1, 'triangle', 0.06, 990),
  plant: () => tone(330, 0.08, 'triangle', 0.05, 440),
  levelUp: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, undefined, i * 0.085)),
  die: () => tone(300, 0.7, 'sawtooth', 0.07, 50),
  slam: () => tone(90, 0.35, 'sawtooth', 0.09, 40),
  open: () => tone(440, 0.06, 'triangle', 0.04, 660),
  click: () => tone(520, 0.035, 'triangle', 0.03),
  buy: () => {
    tone(784, 0.06, 'triangle', 0.05);
    tone(1046, 0.11, 'triangle', 0.05, undefined, 0.055);
  },

  // --- Âm thanh câu cá chuyên biệt (Procedural Cozy Fishing Audio) ---
  /** Tiếng vung cần xé gió */
  castWhoosh: () => {
    noise(0.24, 0.085, 'bandpass', 2200, 420, 2.0);
    tone(680, 0.16, 'sine', 0.03, 240, 0.02);
  },

  /** Tiếng phao rơi xuống mặt hồ (plop + bọt nước) */
  waterPlop: () => {
    tone(270, 0.08, 'sine', 0.075, 690);
    tone(170, 0.1, 'sine', 0.05, 85, 0.03);
    noise(0.14, 0.055, 'bandpass', 1400, 520, 1.4, 0.02);
  },

  /** Tiếng cá rỉa mồi nhẹ — 2 tiếng bọt nước nhỏ */
  nibbleBloop: () => {
    tone(420, 0.055, 'sine', 0.045, 590);
    tone(490, 0.055, 'sine', 0.038, 680, 0.075);
  },

  /** Tiếng cá cắn câu mạnh — bọt tung tóe + chuông báo nhạy */
  biteSplash: () => {
    noise(0.28, 0.11, 'bandpass', 1900, 480, 1.0);
    tone(190, 0.13, 'triangle', 0.07, 72);
    tone(880, 0.09, 'sine', 0.065, 1180, 0.02);
    tone(1320, 0.14, 'triangle', 0.055, 1560, 0.09);
  },

  /** Tiếng bánh răng máy quay thu dây (cao độ tăng theo sức căng dây) */
  reelClick: (tension = 0.3) => {
    const t = Math.max(0, Math.min(1, tension));
    const f = 760 + t * 680;
    tone(f, 0.022, 'triangle', 0.032 + t * 0.018, f * 0.72);
    tone(f * 1.45, 0.015, 'sine', 0.016, undefined, 0.008);
  },

  /** Tiếng dây cước căng quá mức */
  lineStress: () => {
    tone(240, 0.11, 'sawtooth', 0.025, 340);
    tone(360, 0.09, 'sine', 0.028, 460, 0.02);
  },

  /** Tiếng đứt dây cước / cá tuột đau tim */
  lineSnap: () => {
    noise(0.14, 0.095, 'highpass', 2400, 700, 1.4);
    tone(520, 0.14, 'sawtooth', 0.065, 110);
    tone(190, 0.22, 'triangle', 0.06, 68, 0.05);
  },

  /** Tiếng giật hoàn hảo sáng trong */
  perfectHook: () => {
    tone(880, 0.09, 'triangle', 0.06, 1175);
    tone(1318.5, 0.16, 'sine', 0.065, 1760, 0.055);
    tone(1760, 0.18, 'triangle', 0.04, undefined, 0.11);
  },

  /** Tiếng kéo trúng tâm — cao độ tăng dần theo combo! */
  centerHit: (combo = 1) => {
    const scale = [587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5];
    const base = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
    tone(base, 0.085, 'triangle', 0.06, base * 1.12);
    tone(base * 1.5, 0.11, 'sine', 0.04, undefined, 0.03);
  },

  /** Tiếng mở Rương Báu trong lúc kéo cá */
  treasureChest: () => {
    [784, 987.8, 1174.7, 1568].forEach((f, i) => {
      tone(f, 0.18, 'triangle', 0.06, undefined, i * 0.055);
      tone(f * 2, 0.12, 'sine', 0.025, undefined, i * 0.055 + 0.015);
    });
  },

  /** Tiếng bật nút bần Chai Thư Đại Dương */
  bottlePop: () => {
    tone(290, 0.065, 'sine', 0.075, 760);
    tone(1046.5, 0.16, 'triangle', 0.05, 1318.5, 0.06);
    tone(1568, 0.22, 'sine', 0.035, undefined, 0.12);
  },

  /** Tiếng xèo chảo & chuông hoàn thành món hải sản */
  cookSizzle: () => {
    noise(0.28, 0.055, 'bandpass', 3200, 1800, 1.1);
    tone(880, 0.12, 'triangle', 0.05, undefined, 0.16);
    tone(1174.7, 0.2, 'sine', 0.055, undefined, 0.24);
  },

  /** Tiếng Sonar tàu ngầm vang dưới đáy biển */
  sonarPing: () => {
    tone(1180, 0.42, 'sine', 0.075, 1140);
    tone(2360, 0.28, 'sine', 0.022, 2300, 0.02);
    tone(1180, 0.35, 'sine', 0.032, 1130, 0.38);
  },

  /** Tiếng nhặt ngọc trục vớt tàu đắm */
  dredgeOrb: (streak = 1) => {
    const f = 660 + Math.min(7, streak) * 85;
    tone(f, 0.09, 'triangle', 0.06, f * 1.18);
    tone(f * 1.5, 0.12, 'sine', 0.035, undefined, 0.035);
  },

  /** Tiếng đánh trúng Thủy Quái Boss */
  bossHit: (crit = false) => {
    noise(0.12, 0.08, 'bandpass', 950, 280, 1.3);
    tone(crit ? 420 : 280, 0.14, 'triangle', 0.08, crit ? 880 : 120);
    if (crit) tone(1046.5, 0.18, 'sine', 0.055, 1318.5, 0.05);
  },

  /** Tiếng nốt Đàn Kalimba gỗ trong trẻo (Webfishing-style playable instrument) */
  playKalimbaNote: (freq: number, volume = 1) => {
    const v = Math.max(0.05, Math.min(1, volume));
    unlockAudio();
    tone(freq, 0.85, 'sine', 0.075 * v);
    tone(freq * 2, 0.32, 'triangle', 0.026 * v, undefined, 0.008);
    tone(freq * 3, 0.14, 'sine', 0.012 * v, undefined, 0.015);
  },

  /** Nhạc chúc mừng phân bậc theo độ hiếm của cá */
  rarityCatch: (rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic', mutated = false) => {
    noise(0.2, 0.075, 'bandpass', 1650, 560, 1.1);
    if (rarity === 'common' && !mutated) {
      tone(523.25, 0.12, 'triangle', 0.055);
      tone(659.25, 0.16, 'triangle', 0.055, undefined, 0.07);
      return;
    }
    if (rarity === 'rare' && !mutated) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, undefined, i * 0.065));
      return;
    }
    if (rarity === 'epic') {
      [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
        tone(f, 0.22, 'triangle', 0.065, undefined, i * 0.065);
        tone(f * 2, 0.14, 'sine', 0.024, undefined, i * 0.065 + 0.015);
      });
      return;
    }
    // Legendary / Mythic / Mutated grand fanfare
    const notes =
      rarity === 'mythic'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093]
        : [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      tone(f, 0.28, 'triangle', 0.07, undefined, i * 0.065);
      tone(f * 2, 0.19, 'sine', 0.028, undefined, i * 0.065 + 0.015);
    });
  },

  /** Nhạc chúc mừng khi kéo được cá lớn / cá quý */
  bigCatch: () => {
    noise(0.26, 0.09, 'bandpass', 1700, 560, 1.1);
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      tone(f, 0.24, 'triangle', 0.065, undefined, i * 0.068);
      tone(f * 2, 0.16, 'sine', 0.025, undefined, i * 0.068 + 0.015);
    });
  },
};

// =========================================================================
// 🎵 NHẠC NỀN THƯ GIÃN HỒ THANH BÌNH (Procedural Cozy Kalimba + Sóng Nước)
// =========================================================================

let musicEnabled = false;
let musicTimer: number | null = null;
let musicStep = 0;

try {
  musicEnabled = localStorage.getItem('nong-trai-mao-hiem:music') === '1';
} catch {
  // bỏ qua
}

export const isMusicOn = () => musicEnabled;

function playCozyAmbientBeat() {
  if (!musicEnabled || muted || !ctx || ctx.state !== 'running') return;
  if (typeof document !== 'undefined' && document.hidden) return;
  // Giai điệu ngũ cung êm dịu kiểu hồ nước (C5, D5, E5, G5, A5, C6 + hợp âm bass ấm)
  const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 440.0, 523.25, 880.0, 783.99, 659.25, 587.33, 523.25];
  const bass = [130.81, 146.83, 164.81, 174.61];
  const idx = musicStep++;
  const note = melody[idx % melody.length];
  // Tiếng đàn kalimba / đàn tranh mềm mại
  tone(note, 0.95, 'sine', 0.022);
  tone(note * 2, 0.45, 'triangle', 0.007, undefined, 0.01);
  if (idx % 3 === 0) {
    const b = bass[Math.floor(idx / 3) % bass.length];
    tone(b, 1.8, 'sine', 0.018);
  }
  // Tiếng sóng vỗ bờ khe khẽ mỗi 4 nhịp
  if (idx % 4 === 0) {
    noise(0.55, 0.012, 'lowpass', 420, 180, 0.8, 0.12);
  }
}

function startMusicLoop() {
  if (musicTimer !== null) return;
  playCozyAmbientBeat();
  musicTimer = window.setInterval(playCozyAmbientBeat, 1450);
}

function stopMusicLoop() {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function setMusicOn(v: boolean) {
  musicEnabled = v;
  try {
    localStorage.setItem('nong-trai-mao-hiem:music', v ? '1' : '0');
  } catch {
    // bỏ qua
  }
  if (v) {
    unlockAudio();
    startMusicLoop();
  } else {
    stopMusicLoop();
  }
}

export function toggleMusic(): boolean {
  setMusicOn(!musicEnabled);
  return musicEnabled;
}

export function syncMusicAfterUnlock() {
  if (musicEnabled && musicTimer === null) startMusicLoop();
}
