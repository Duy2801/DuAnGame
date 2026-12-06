/**
 * Chặn tuyệt đối các thông báo kỹ thuật (Supabase, PostgreSQL, PostgREST, RPC, URL, HTTP, stack...)
 * không bao giờ lọt ra giao diện người chơi.
 */

const TECHNICAL_LEAK_RE =
  /(supabase|postgres|postgrest|pgrst\d*|p0001|sql|schema cache|row-level security|\brls\b|\brpc\b|\bjwt\b|auth\.uid|permission denied|violates|constraint|duplicate key|relation\s+"|column\s+"|function\s+public\.|syntax error|failed to fetch|networkerror|typeerror|referenceerror|load failed|cors|status\s*code|http[s]?:\/\/|localhost|\.\w+\.co\b|env\.local|online\.md|turnstile|cloudflare|database|máy chủ|chủ server)/i;

const KNOWN_MAP: [RegExp, string][] = [
  [/captcha|turnstile/i, 'Xác minh chưa thành công, vui lòng thử lại.'],
  [/invalid login credentials/i, 'Sai tên đăng nhập hoặc mật khẩu.'],
  [/already registered|already exists|duplicate/i, 'Tên này đã có người sử dụng.'],
  [/at least \d+|password should/i, 'Mật khẩu cần tối thiểu 8 ký tự, gồm cả chữ và số.'],
  [/database error saving new user/i, 'Tên đăng nhập không hợp lệ hoặc đã được dùng.'],
  [/email not confirmed/i, 'Tài khoản chưa sẵn sàng, vui lòng thử lại sau.'],
  [/signups not allowed|signup.*disabled/i, 'Hiện tạm ngưng đăng ký tài khoản mới.'],
  [/rate limit|too many|p0429/i, 'Thao tác quá nhanh, vui lòng đợi một lát nhé.'],
  [/failed to fetch|networkerror|network request|load failed|offline|timeout|timed out/i, 'Kết nối mạng chập chờn, vui lòng thử lại sau.'],
  [/not authenticated|jwt|permission denied|auth\.uid|chưa đăng nhập/i, 'Vui lòng đăng nhập lại để tiếp tục.'],
  [/could not find the function|pgrst202|schema cache|does not exist/i, 'Tính năng đang tạm bảo trì, thử lại sau ít phút nhé.'],
  [/chest.*full|inventory.*full/i, 'Rương đã đầy (30/30 ô) — hãy dọn bớt đồ rồi thử lại.'],
  [/insufficient.*gold|not enough gold/i, 'Không đủ vàng.'],
  [/insufficient.*gem|not enough gem/i, 'Không đủ kim cương.'],
  [/too early|quá sớm/i, 'Giật cần sớm quá!'],
];

/**
 * Chuyển mọi lỗi thô thành thông báo tiếng Việt thân thiện cho người chơi.
 * Nếu chuỗi gốc có dấu hiệu kỹ thuật / tiếng Anh / tên hệ thống → luôn thay bằng fallback.
 */
export function safeUiError(raw: unknown, fallback = 'Không thể thực hiện lúc này, vui lòng thử lại sau.'): string {
  const text = (raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '')
    .replace(/^(P0001|ERROR|AuthApiError):\s*/i, '')
    .trim();

  if (!text) return fallback;

  for (const [re, friendly] of KNOWN_MAP) {
    if (re.test(text)) return friendly;
  }

  if (TECHNICAL_LEAK_RE.test(text)) return fallback;

  // Chỉ giữ nguyên chuỗi đã là thông báo tiếng Việt ngắn gọn (có dấu tiếng Việt)
  const hasVietnamese = /[À-ỹ]/.test(text);
  if (hasVietnamese && text.length <= 160 && !/[{}<>[\]\\]/.test(text)) {
    return text;
  }

  return fallback;
}

export const IS_DEV = Boolean(import.meta.env?.DEV);

export function devWarn(...args: unknown[]): void {
  if (IS_DEV) console.warn(...args);
}

export function devError(...args: unknown[]): void {
  if (IS_DEV) console.error(...args);
}
