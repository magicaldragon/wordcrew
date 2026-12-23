/**
 * Claw Words — the phone controller.
 *
 * Opens from the QR code on the projector (`?claw=CODE&p=1|2`). The phone never renders
 * the game: it only holds a direction while a side button is down and bumps a grab
 * counter, exactly like the joystick on a claw machine. Everything visual happens on the
 * host screen (ClawGameScreen).
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/useT';
import { Icon } from '../Icon';
import { ClawGrabIcon } from './ClawIcons';
import {
  clawAvailable,
  joinClawRoom,
  normalizeClawCode,
  pressClawGrab,
  setClawDirection,
  subscribeClawRoom,
  type ClawPlayerId,
  type ClawRoom,
} from '../../services/clawRooms';

type Status = 'connecting' | 'ready' | 'notFound' | 'closed' | 'offline' | 'error';

interface ClawControllerProps {
  code: string;
  player: ClawPlayerId;
  /** Shown as a small escape hatch on the error/ended states. */
  onExit?: () => void;
}

/** Fallback only — once the room loads, the phone wears the colour the host picked. */
const FALLBACK_COLOR: Record<ClawPlayerId, string> = { p1: '#2563eb', p2: '#ea580c' };

export const ClawController: React.FC<ClawControllerProps> = ({ code, player, onExit }) => {
  const t = useT('claw');
  const roomCode = normalizeClawCode(code);

  const [room, setRoom] = useState<ClawRoom | null>(null);
  const [status, setStatus] = useState<Status>('connecting');
  const [dir, setDir] = useState<-1 | 0 | 1>(0);

  const joinedAtRef = useRef(Date.now());
  const dirRef = useRef<-1 | 0 | 1>(0);
  const loadedRef = useRef(false);

  // The controller works in portrait and landscape alike — never stay locked to one.
  useEffect(() => {
    try {
      screen.orientation?.unlock?.();
    } catch {
      /* Orientation locking needs fullscreen; nothing to unlock otherwise. */
    }
  }, []);

  useEffect(() => {
    if (!clawAvailable()) {
      setStatus('error');
      return;
    }
    const joinedAt = Date.now();
    joinedAtRef.current = joinedAt;
    void joinClawRoom(roomCode, player, joinedAt).catch(() => setStatus('offline'));

    const unsubscribe = subscribeClawRoom(
      roomCode,
      (next) => {
        if (next) {
          loadedRef.current = true;
          setRoom(next);
          setStatus('ready');
        } else {
          setRoom(null);
          setStatus(loadedRef.current ? 'closed' : 'notFound');
        }
      },
      () => setStatus('offline'),
    );

    return () => {
      unsubscribe();
      void setClawDirection(roomCode, player, 0, joinedAt).catch(() => undefined);
    };
  }, [roomCode, player]);

  // A backgrounded tab must not leave a claw sliding forever.
  useEffect(() => {
    const release = () => {
      if (!document.hidden || dirRef.current === 0) return;
      dirRef.current = 0;
      setDir(0);
      void setClawDirection(roomCode, player, 0, joinedAtRef.current).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', release);
    return () => document.removeEventListener('visibilitychange', release);
  }, [roomCode, player]);

  const changeDir = useCallback(
    (next: -1 | 0 | 1) => {
      if (dirRef.current === next) return;
      dirRef.current = next;
      setDir(next);
      void setClawDirection(roomCode, player, next, joinedAtRef.current).catch(() => setStatus('offline'));
    },
    [roomCode, player],
  );

  const grab = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(18);
    }
    void pressClawGrab(roomCode, player, joinedAtRef.current).catch(() => setStatus('offline'));
  };

  const color = room?.colors?.[player] ?? FALLBACK_COLOR[player];
  const otherColor = room?.colors?.[player === 'p1' ? 'p2' : 'p1'] ?? FALLBACK_COLOR[player];
  const playing = status === 'ready' && room?.status === 'playing';
  const score = room?.scores?.[player] ?? 0;
  const other: ClawPlayerId = player === 'p1' ? 'p2' : 'p1';
  const otherScore = room?.scores?.[other] ?? 0;
  const winnerText =
    room?.winner === 'tie'
      ? t.controller.tie
      : room?.winner
        ? t.controller.winner(room.winner === 'p1' ? t.host.player1 : t.host.player2)
        : '';

  const statusText = (() => {
    if (status === 'connecting') return t.controller.connecting;
    if (status === 'notFound') return t.controller.notFound;
    if (status === 'closed') return t.controller.closed;
    if (status === 'offline') return t.controller.offline;
    if (status === 'error') return t.controller.firebaseMissing;
    if (!room) return t.controller.connecting;
    if (room.status === 'lobby') return t.controller.lobby;
    if (room.status === 'ended') return t.controller.ended;
    if (room.round?.mode === 'boss') return t.controller.bossPlaying;
    return t.controller.playing;
  })();

  const holdProps = (next: -1 | 1) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      changeDir(next);
    },
    onPointerUp: () => changeDir(0),
    onPointerCancel: () => changeDir(0),
    onLostPointerCapture: () => changeDir(0),
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  });

  return (
    <div className="wc-theme wc-arena wc-viewport flex w-full select-none flex-col overflow-hidden text-[var(--wn-12)]">
      <header className="flex items-center justify-between gap-2 px-4 pt-4">
        <span
          className="inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 text-sm font-extrabold"
          style={{ borderColor: color, color }}
        >
          <Icon name="gamepad" size={16} />
          {player === 'p1' ? t.controller.player(1) : t.controller.player(2)}
        </span>
        {onExit && (
          <button type="button" className="wc-icon-btn" onClick={onExit} aria-label={t.host.exit}>
            <Icon name="close" size={16} />
          </button>
        )}
      </header>

      <div className="wc-claw-controller flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-5 text-center">
        <div className="flex items-end gap-6">
          <div className="flex flex-col items-center">
            <span className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[var(--wn-9)]">
              {t.controller.score}
            </span>
            <span
              className="wc-claw-controller-score text-5xl font-extrabold tabular-nums leading-none"
              style={{ color }}
            >
              {score}
            </span>
          </div>
          <div className="flex flex-col items-center pb-1">
            <span className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-[var(--wn-8)]">
              {other === 'p1' ? t.host.player1 : t.host.player2}
            </span>
            <span className="text-xl font-bold tabular-nums" style={{ color: otherColor, opacity: 0.7 }}>
              {otherScore}
            </span>
          </div>
        </div>

        {playing && room?.round && (
          <div className="w-full max-w-sm">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[var(--wn-9)]">
              {room.round.mode === 'boss'
                ? t.host.bossRound(room.round.index)
                : t.host.roundOnly(room.round.index)}
            </p>
            <p className="wc-claw-controller-meaning mt-1 text-2xl font-extrabold leading-tight">
              {room.round.meaning}
            </p>
            {room.round.mode === 'boss' && (
              <p className="mt-1 text-xs font-extrabold uppercase tracking-[0.12em] text-[#fda4af]">
                {t.host.bossHp(room.round.bossHp ?? 0, room.round.bossMaxHp ?? 10)}
              </p>
            )}
          </div>
        )}

        <p className="max-w-xs text-sm leading-relaxed text-[var(--wn-10)]">{statusText}</p>

        {status === 'ready' && room?.status === 'ended' && winnerText && (
          <p className="text-lg font-bold text-[var(--wa-11)]">{winnerText}</p>
        )}

        {!playing && status === 'ready' && room?.status === 'lobby' && (
          <p className="max-w-xs text-xs leading-relaxed text-[var(--wn-9)]">{t.controller.waiting}</p>
        )}
      </div>

      <div className="px-4 pb-5">
        <p className="wc-claw-controller-hint mb-2 text-center text-[0.68rem] leading-snug text-[var(--wn-9)]">
          {t.controller.hint}
        </p>
        <div className="mx-auto grid w-full max-w-xl grid-cols-[1fr_1.25fr_1fr] gap-3">
          <button
            type="button"
            {...holdProps(-1)}
            className={`wc-claw-controller-pad flex min-h-[128px] touch-none items-center justify-center border-2 border-[var(--wn-4)] bg-[var(--wn-2)] text-[var(--wn-11)] ${
              playing ? '' : 'opacity-40'
            }`}
            style={dir === -1 && playing ? { borderColor: color, color, background: `${color}22` } : undefined}
            aria-label={t.controller.moveLeft}
          >
            <Icon name="arrowLeft" size={44} />
          </button>
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              if (playing) grab();
            }}
            onContextMenu={(event) => event.preventDefault()}
            className={`wc-claw-controller-grab flex min-h-[128px] touch-none flex-col items-center justify-center gap-1 text-base font-extrabold uppercase tracking-[0.14em] text-white ${
              playing ? '' : 'opacity-40'
            }`}
            style={{
              background: `linear-gradient(180deg, ${color} 0%, ${color}cc 52%, ${color}99 100%)`,
            }}
            aria-label={t.controller.grab}
          >
            <ClawGrabIcon size={46} className="wc-claw-controller-grab-icon" />
            {t.controller.grab}
          </button>
          <button
            type="button"
            {...holdProps(1)}
            className={`wc-claw-controller-pad flex min-h-[128px] touch-none items-center justify-center border-2 border-[var(--wn-4)] bg-[var(--wn-2)] text-[var(--wn-11)] ${
              playing ? '' : 'opacity-40'
            }`}
            style={dir === 1 && playing ? { borderColor: color, color, background: `${color}22` } : undefined}
            aria-label={t.controller.moveRight}
          >
            <Icon name="arrowRight" size={44} />
          </button>
        </div>
      </div>
    </div>
  );
};
