/**
 * Bộ biểu tượng vector 2.5D riêng cho Word Claw.
 *
 * Tất cả đều là SVG nội tuyến, dùng gradient + highlight + bóng đổ để có khối 2.5D,
 * sắc nét trên TV/4K, chạy offline và nhận kích thước theo prop `size`.
 */

import React, { useId } from 'react';

export type ClawItemKind =
  | 'diamond'
  | 'shield'
  | 'freeze'
  | 'double'
  | 'stun'
  | 'reverse';

interface IconProps {
  className?: string;
  size?: number;
}

const baseProps = (size?: number) => ({
  viewBox: '0 0 64 64',
  width: size,
  height: size,
  'aria-hidden': true as const,
  focusable: 'false' as const,
});

/* ── Kim cương (+500 điểm) ────────────────────────────────────────────────── */
export const DiamondIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <linearGradient id={`${id}-crown`} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="38%" stopColor="#a5f3fc" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
        <linearGradient id={`${id}-gem`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#e0f7ff" />
          <stop offset="42%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M15 23L23 9h18l8 14-17 32z"
        fill={`url(#${id}-gem)`}
        stroke="#ecfeff"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M15 23h34L32 55z" fill={`url(#${id}-crown)`} opacity="0.55" />
      <path d="M23 9l4 14h10l4-14" fill="none" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="1.6" />
      <path d="M15 23l17 32 17-32" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.6" />
      <path d="M27 23l5 32M37 23l-5 32" fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.3" />
      <path d="M19 13l9 0-3 8-9 0z" fill={`url(#${id}-shine)`} />
      <path d="M46 7l1.6 3.9 3.9 1.6-3.9 1.6L46 18l-1.6-3.9L40.5 12.5l3.9-1.6z" fill="#ffffff" />
      <path d="M53 25l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#e0f2fe" />
    </svg>
  );
};

/* ── Khiên ─────────────────────────────────────────────────────────────────── */
export const ShieldIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="42%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id={`${id}-inner`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <path
        d="M32 5l23 7.5V30c0 15.6-10.2 25.6-23 31C19.2 55.6 9 45.6 9 30V12.5z"
        fill={`url(#${id}-face)`}
        stroke="#e0f2fe"
        strokeWidth="2"
      />
      <path
        d="M32 11l17 5.6V30c0 12.2-7.5 20.4-17 25.2-9.5-4.8-17-13-17-25.2V16.6z"
        fill={`url(#${id}-inner)`}
        stroke="#ffffff"
        strokeOpacity="0.5"
        strokeWidth="1.2"
      />
      <path
        d="M23 32l6.5 6.5L42 25"
        fill="none"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M18 14v14c0 4 1 7 2.5 9.5" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
};

/* ── Đóng băng ─────────────────────────────────────────────────────────────── */
export const FreezeIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <radialGradient id={`${id}-ice`} cx="35%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#e0f7ff" />
          <stop offset="42%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0c4a6e" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="25" fill={`url(#${id}-ice)`} stroke="#e0f2fe" strokeWidth="2" />
      <g stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round">
        <path d="M32 14v36M16 23l32 18M48 23L16 41" />
      </g>
      <g stroke="#bae6fd" strokeWidth="2.4" strokeLinecap="round">
        <path d="M24 18l8 5 8-5M24 46l8-5 8 5M17 31l8-1-2-8M47 31l-8-1 2-8M22 42l2-7-8-1M42 42l-2-7 8-1" />
      </g>
      <circle cx="32" cy="32" r="4.2" fill="#ffffff" />
      <ellipse cx="23" cy="20" rx="7" ry="3.6" transform="rotate(-30 23 20)" fill="#ffffff" opacity="0.4" />
    </svg>
  );
};

/* ── Nhân đôi điểm ─────────────────────────────────────────────────────────── */
export const DoubleIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="40%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id={`${id}-rose`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fecdd3" />
          <stop offset="100%" stopColor="#e11d48" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="40" r="17" fill={`url(#${id}-rose)`} stroke="#fff1f2" strokeWidth="2" />
      <circle cx="40" cy="26" r="20" fill={`url(#${id}-gold)`} stroke="#fffbeb" strokeWidth="2.4" />
      <ellipse cx="33" cy="15" rx="8" ry="3.6" transform="rotate(-28 33 15)" fill="#ffffff" opacity="0.55" />
      <text
        x="40"
        y="34"
        textAnchor="middle"
        fontSize="22"
        fontWeight="900"
        fontFamily="system-ui, 'Segoe UI', sans-serif"
        fill="#5b3200"
      >
        ×2
      </text>
    </svg>
  );
};

/* ── Choáng ────────────────────────────────────────────────────────────────── */
export const StunIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <linearGradient id={`${id}-bolt`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="38%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#a855f7" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#6b21a8" stopOpacity="0.15" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill={`url(#${id}-halo)`} />
      <path
        d="M37 5L14 35h15l-4 24 25-33H35z"
        fill={`url(#${id}-bolt)`}
        stroke="#fffbeb"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M33 14L21 30h8" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M15 14l4 4M50 16l-4 4M50 49l-4-4" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};

/* ── Đảo chiều ─────────────────────────────────────────────────────────────── */
export const ReverseIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <linearGradient id={`${id}-swirl`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5d0fe" />
          <stop offset="45%" stopColor="#c084fc" />
          <stop offset="100%" stopColor="#6d28d9" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="25" fill="#2e1065" fillOpacity="0.55" stroke="#e9d5ff" strokeOpacity="0.5" strokeWidth="1.6" />
      <path
        d="M18 27a15 15 0 0124-8"
        fill="none"
        stroke={`url(#${id}-swirl)`}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path d="M42 10l9 9-12 3z" fill="#e9d5ff" />
      <path
        d="M46 37a15 15 0 01-24 8"
        fill="none"
        stroke={`url(#${id}-swirl)`}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path d="M22 54l-9-9 12-3z" fill="#e9d5ff" />
      <circle cx="32" cy="32" r="3.4" fill="#ffffff" opacity="0.85" />
    </svg>
  );
};

/* ── Boss (màn đấu boss sau mỗi 5 vòng) ───────────────────────────────────── */
export const BossIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <radialGradient id={`${id}-head`} cx="36%" cy="26%" r="80%">
          <stop offset="0%" stopColor="#e879f9" />
          <stop offset="34%" stopColor="#9333ea" />
          <stop offset="76%" stopColor="#4c1d95" />
          <stop offset="100%" stopColor="#170528" />
        </radialGradient>
        <linearGradient id={`${id}-horn`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="45%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id={`${id}-eye`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="52%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#f97316" />
        </radialGradient>
      </defs>
      <path
        d="M13 23C6 16 5 8 8 3c6 2 11 7 14 13z"
        fill={`url(#${id}-horn)`}
        stroke="#fff7d6"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M51 23c7-7 8-15 5-20-6 2-11 7-14 13z"
        fill={`url(#${id}-horn)`}
        stroke="#fff7d6"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M32 8c12 0 21 8 21 20 0 14-9 25-21 29-12-4-21-15-21-29 0-12 9-20 21-20z"
        fill={`url(#${id}-head)`}
        stroke="#f0abfc"
        strokeOpacity="0.55"
        strokeWidth="1.8"
      />
      <path d="M17 26l13 4-2 5-13-4z" fill={`url(#${id}-eye)`} stroke="#fff7d6" strokeWidth="1" />
      <path d="M47 26l-13 4 2 5 13-4z" fill={`url(#${id}-eye)`} stroke="#fff7d6" strokeWidth="1" />
      <path d="M17 22l14 3M47 22l-14 3" stroke="#fda4af" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M21 43c3 6 8 9 11 9s8-3 11-9c-4 2-7 3-11 3s-7-1-11-3z"
        fill="#160421"
        stroke="#fb7185"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M24 45l2 4 2-4zM31 46l1 4 2-4zM38 45l-2 4-2-4z" fill="#ffffff" />
      <ellipse cx="24" cy="14" rx="6" ry="2.8" transform="rotate(-24 24 14)" fill="#ffffff" opacity="0.35" />
    </svg>
  );
};

/* ── Cúp vô địch (màn kết thúc) ────────────────────────────────────────────── */
export const TrophyIcon: React.FC<IconProps> = ({ className, size }) => {
  const id = useId();
  return (
    <svg {...baseProps(size)} className={className}>
      <defs>
        <linearGradient id={`${id}-cup`} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor="#fff8d6" />
          <stop offset="34%" stopColor="#fcd34d" />
          <stop offset="72%" stopColor="#e59a12" />
          <stop offset="100%" stopColor="#9a4f06" />
        </linearGradient>
        <linearGradient id={`${id}-base`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6b4a2a" />
          <stop offset="100%" stopColor="#2a1a0c" />
        </linearGradient>
      </defs>
      <path d="M14 15h10v10c0 9 5 15 12 18M50 15H40v10c0 9-5 15-12 18" fill="none" stroke={`url(#${id}-cup)`} strokeWidth="5" strokeLinecap="round" />
      <path d="M18 9h28v17c0 11-6.2 19-14 22-7.8-3-14-11-14-22z" fill={`url(#${id}-cup)`} stroke="#fffbeb" strokeWidth="2" />
      <path d="M24 12v14c0 5 1.8 9 4.5 11.5" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 18l2.9 6.2 6.8.9-5 4.7 1.3 6.7L32 33.2l-6 3.3 1.3-6.7-5-4.7 6.8-.9z" fill="#fff7cc" />
      <rect x="27" y="45" width="10" height="8" rx="2" fill={`url(#${id}-cup)`} />
      <rect x="19" y="51" width="26" height="7" rx="3" fill={`url(#${id}-base)`} stroke="#fcd34d" strokeOpacity="0.55" strokeWidth="1.4" />
      <rect x="23" y="53" width="18" height="2" rx="1" fill="#fcd34d" opacity="0.55" />
    </svg>
  );
};

/* ── Đầu cần gắp cho nút GẮP trên điện thoại ──────────────────────────────── */
export const ClawGrabIcon: React.FC<IconProps> = ({ className, size }) => (
  <svg {...baseProps(size)} className={className} viewBox="0 0 64 64">
    <circle cx="32" cy="9" r="5.5" fill="#ffffff" />
    <path d="M32 14v13" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
    <path
      d="M22 24C13 34 12 47 19 58M42 24c9 10 10 23 3 34"
      fill="none"
      stroke="#ffffff"
      strokeWidth="5.5"
      strokeLinecap="round"
    />
    <circle cx="32" cy="42" r="8" fill="#ffffff" fillOpacity="0.28" stroke="#ffffff" strokeWidth="2.2" />
  </svg>
);

/** Chọn icon theo loại vật phẩm — dùng chung cho bong bóng, banner và bảng chú giải. */
export const ClawItemIcon: React.FC<{ kind: ClawItemKind } & IconProps> = ({ kind, className, size }) => {
  switch (kind) {
    case 'diamond':
      return <DiamondIcon className={className} size={size} />;
    case 'shield':
      return <ShieldIcon className={className} size={size} />;
    case 'freeze':
      return <FreezeIcon className={className} size={size} />;
    case 'double':
      return <DoubleIcon className={className} size={size} />;
    case 'stun':
      return <StunIcon className={className} size={size} />;
    case 'reverse':
      return <ReverseIcon className={className} size={size} />;
  }
};
