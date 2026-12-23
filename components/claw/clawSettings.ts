/**
 * Cấu hình cho game Gắp từ vựng (Claw Words).
 *
 * Giáo viên chỉnh trên màn hình máy chiếu, trước khi bấm Bắt đầu: thời gian mỗi vòng,
 * tổng thời gian chơi, âm lượng nhạc/hiệu ứng và màu của hai người chơi. Mọi thứ được
 * lưu vào localStorage để lần mở phòng sau giữ nguyên lựa chọn của lớp.
 */

/** Các mốc thời gian một vòng mà giáo viên có thể chọn, tính bằng giây. */
export const CLAW_ROUND_SECONDS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60] as const;

export const CLAW_TOTAL_MINUTES_MIN = 2;
export const CLAW_TOTAL_MINUTES_MAX = 15;

/** Độ nhạy của hai cần gắp, tính theo %: 50 là chậm/rít, 200 là nhanh/lướt. */
export const CLAW_SENSITIVITY_MIN = 50;
export const CLAW_SENSITIVITY_MAX = 200;
export const CLAW_SENSITIVITY_STEP = 10;

/** Bảng màu cho hai cần gắp — đủ tương phản trên nền sáng của máy chiếu. */
export const CLAW_COLORS = [
  '#2563eb',
  '#ea580c',
  '#059669',
  '#7c3aed',
  '#e11d48',
  '#0891b2',
  '#d97706',
  '#475569',
] as const;

export interface ClawSettings {
  /** Thời gian tối đa của một vòng. */
  roundSeconds: number;
  /** Tổng thời gian chơi; hết mốc này là tổng kết điểm. */
  totalSeconds: number;
  /** Âm lượng nhạc nền, 0…100. */
  musicVolume: number;
  /** Âm lượng hiệu ứng (gắp đúng, gắp sai, hết giờ), 0…100. */
  sfxVolume: number;
  /** Độ nhạy cần gắp, 50…200 (%). */
  sensitivity: number;
  p1Color: string;
  p2Color: string;
}

export const DEFAULT_CLAW_SETTINGS: ClawSettings = {
  roundSeconds: 20,
  totalSeconds: 300,
  musicVolume: 30,
  sfxVolume: 70,
  sensitivity: 100,
  p1Color: CLAW_COLORS[0],
  p2Color: CLAW_COLORS[1],
};

const STORAGE_KEY = 'wordcrew.claw.settings';

const clampInt = (value: unknown, min: number, max: number, fallback: number): number => {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
};

const pickColor = (value: unknown, fallback: string): string =>
  typeof value === 'string' && (CLAW_COLORS as readonly string[]).includes(value) ? value : fallback;

/** Đọc cấu hình đã lưu; dữ liệu hỏng hoặc thiếu field thì rơi về mặc định. */
export const loadClawSettings = (): ClawSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CLAW_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ClawSettings>;
    return {
      roundSeconds: clampInt(parsed.roundSeconds, 10, 60, DEFAULT_CLAW_SETTINGS.roundSeconds),
      totalSeconds:
        clampInt(parsed.totalSeconds, CLAW_TOTAL_MINUTES_MIN * 60, CLAW_TOTAL_MINUTES_MAX * 60, DEFAULT_CLAW_SETTINGS.totalSeconds),
      musicVolume: clampInt(parsed.musicVolume, 0, 100, DEFAULT_CLAW_SETTINGS.musicVolume),
      sfxVolume: clampInt(parsed.sfxVolume, 0, 100, DEFAULT_CLAW_SETTINGS.sfxVolume),
      sensitivity: clampInt(
        parsed.sensitivity,
        CLAW_SENSITIVITY_MIN,
        CLAW_SENSITIVITY_MAX,
        DEFAULT_CLAW_SETTINGS.sensitivity,
      ),
      p1Color: pickColor(parsed.p1Color, DEFAULT_CLAW_SETTINGS.p1Color),
      p2Color: pickColor(parsed.p2Color, DEFAULT_CLAW_SETTINGS.p2Color),
    };
  } catch {
    return { ...DEFAULT_CLAW_SETTINGS };
  }
};

export const saveClawSettings = (settings: ClawSettings): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* Storage unavailable: the choices simply last for this session. */
  }
};

/**
 * Số vòng cần chuẩn bị cho một ván. Một ván kết thúc theo tổng thời gian, nên con số
 * này chỉ là trần an toàn khi cả hai người chơi gắp rất nhanh (cộng thêm vài vòng dự phòng).
 */
export const plannedRoundCount = (settings: ClawSettings): number => {
  const maxRoundsByTime = Math.ceil(settings.totalSeconds / Math.max(10, settings.roundSeconds));
  return Math.min(100, Math.max(8, maxRoundsByTime + 6));
};

/** mm:ss cho đồng hồ tổng trên máy chiếu. */
export const formatClock = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};
