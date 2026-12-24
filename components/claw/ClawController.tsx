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
  const [grabTick, setGrabTick] = useState(0);

  const joinedAtRef = useRef(Date.now());
  const dirRef = useRef<-1 | 0 | 1>(0);
  const loadedRef = useRef(false);

  // Gamepad feel: keep the handset in landscape. The lock needs fullscreen on some
  // browsers, so retry on the first touch; CSS rotates the handset 90° as fallback.
  useEffect(() => {
    const lockLandscape = async () => {
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (typeof orientation?.lock === 'function') {
          await orientation.lock('landscape');
        }
      } catch {
        /* Unsupported or not fullscreen — the rotated handset still works. */
      }
    };
    void lockLandscape();
    const onFirstTouch = () => {
      if (!window.matchMedia('(orientation: portrait)').matches) return;
      const root = document.documentElement;
      try {
        const request = root.requestFullscreen?.bind(root);
        if (request) {
          void request()
            .then(() => lockLandscape())
            .catch(() => undefined);
        } else {
          void lockLandscape();
        }
      } catch {
        /* Ignore — rotation fallback remains. */
      }
    };
    window.addEventListener('pointerdown', onFirstTouch, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstTouch);
  }, []);

  useEffect(() => {
    if (!clawAvailable()) {
      setStatus('error');
      return;
    }
    const joinedAt = Date.now();
    joinedAtRef.current = joinedAt;
    // The room snapshot alone only proves the phone can *read* the room. If writing
    // this seat is rejected (rules/network), the host never sees us — keep the phone
    // on the offline state instead of letting a later snapshot flip it back to "ready".
    let joinFailed = false;
    void joinClawRoom(roomCode, player, joinedAt).catch(() => {
      joinFailed = true;
      setStatus('offline');
    });

    const unsubscribe = subscribeClawRoom(
      roomCode,
      (next) => {
        if (next) {
          loadedRef.current = true;
          setRoom(next);
          setStatus(joinFailed ? 'offline' : 'ready');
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
    setGrabTick((tick) => tick + 1);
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

  const isBoss = room?.round?.mode === 'boss';
  const bossHp = room?.round?.bossHp ?? 0;
  const bossMax = room?.round?.bossMaxHp ?? 10;
  const bossPct = bossMax > 0 ? Math.max(0, Math.min(100, (bossHp / bossMax) * 100)) : 0;

  const linkState =
    status !== 'ready'
      ? 'wait'
      : room?.status === 'playing'
        ? 'live'
        : room?.status === 'ended'
          ? 'ended'
          : 'idle';
  const linkLabel =
    status === 'ready'
      ? room?.status === 'playing'
        ? t.controller.live
        : room?.status === 'ended'
          ? t.controller.finished
          : t.controller.standby
      : '';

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
    <div
      className="wc-theme wc-arena wc-viewport wc-phone flex w-full select-none flex-col overflow-hidden text-[var(--wn-12)]"
      style={{ '--pc': color, '--pc-soft': `${color}26`, '--pc-glow': `${color}66` } as React.CSSProperties}
    >
      <header className="wc-phone-top">
        <div className="wc-phone-id">
          <span className="wc-phone-id-icon" aria-hidden="true">
            <Icon name="gamepad" size={16} />
          </span>
          <span className="wc-phone-id-text">
            <span className="wc-phone-id-name">
              {player === 'p1' ? t.controller.player(1) : t.controller.player(2)}
            </span>
            <span className="wc-phone-id-room">#{roomCode}</span>
          </span>
        </div>
        <div className="wc-phone-top-actions">
          <span className={`wc-phone-link wc-phone-link-${linkState}`} title={statusText} aria-label={statusText}>
            <span className="wc-phone-link-dot" aria-hidden="true" />
            {linkLabel && <span>{linkLabel}</span>}
          </span>
          {onExit && (
            <button type="button" className="wc-phone-exit" onClick={onExit} aria-label={t.host.exit}>
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
      </header>

      <div className="wc-phone-body">
        {/* Left thumb: steering rocker, like a gamepad d-pad */}
        <div className="wc-phone-side wc-phone-side-left">
          <div className="wc-phone-rocker">
            <button
              type="button"
              {...holdProps(-1)}
              className={`wc-claw-controller-pad wc-phone-pad ${playing ? '' : 'opacity-40'}`}
              data-pressed={dir === -1 && playing ? '1' : undefined}
              aria-label={t.controller.moveLeft}
            >
              <Icon name="arrowLeft" size={42} />
            </button>
            <button
              type="button"
              {...holdProps(1)}
              className={`wc-claw-controller-pad wc-phone-pad ${playing ? '' : 'opacity-40'}`}
              data-pressed={dir === 1 && playing ? '1' : undefined}
              aria-label={t.controller.moveRight}
            >
              <Icon name="arrowRight" size={42} />
            </button>
          </div>
        </div>

        <main className="wc-claw-controller wc-phone-center">
          <section
            className="wc-phone-score"
            style={{ background: `linear-gradient(180deg, ${color}30 0%, rgba(6, 20, 27, 0.94) 66%)` }}
          >
            <div className="wc-phone-score-main">
              <span className="wc-phone-score-label">{t.controller.score}</span>
              <span className="wc-claw-controller-score wc-phone-score-value">{score}</span>
            </div>
            <span className="wc-phone-score-vs" aria-hidden="true">
              VS
            </span>
            <div className="wc-phone-score-rival">
              <span className="wc-phone-rival-label">
                {other === 'p1' ? t.host.player1 : t.host.player2}
              </span>
              <span className="wc-phone-rival-value" style={{ color: otherColor }}>
                {otherScore}
              </span>
            </div>
          </section>

          {playing && room?.round ? (
            <section className={`wc-phone-prompt${isBoss ? ' wc-phone-prompt-boss' : ''}`}>
              <div className="wc-phone-prompt-head">
                <span className="wc-phone-pill">
                  {isBoss ? t.host.bossRound(room.round.index) : t.host.roundOnly(room.round.index)}
                </span>
                {isBoss && <span className="wc-phone-boss-hp">{t.host.bossHp(bossHp, bossMax)}</span>}
              </div>
              <p className="wc-claw-controller-meaning wc-phone-meaning">{room.round.meaning}</p>
              {isBoss && (
                <div className="wc-phone-boss-bar" aria-hidden="true">
                  <span className="wc-phone-boss-bar-fill" style={{ width: `${bossPct}%` }} />
                </div>
              )}
              <p className="wc-phone-prompt-note">{statusText}</p>
            </section>
          ) : (
            <section className="wc-phone-prompt wc-phone-prompt-idle">
              <span className="wc-phone-idle-icon" aria-hidden="true">
                <ClawGrabIcon size={38} />
              </span>
              {status === 'ready' && room?.status === 'ended' && winnerText && (
                <p className="wc-phone-winner">{winnerText}</p>
              )}
              <p className="wc-phone-idle-text">{statusText}</p>
              {status === 'ready' && room?.status === 'lobby' && (
                <p className="wc-phone-idle-sub">{t.controller.waiting}</p>
              )}
            </section>
          )}
        </main>

        {/* Right thumb: chunky trigger for grabbing */}
        <div className="wc-phone-side wc-phone-side-right">
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              if (playing) grab();
            }}
            onContextMenu={(event) => event.preventDefault()}
            className={`wc-claw-controller-grab wc-phone-trigger ${playing ? '' : 'opacity-40'}`}
            style={{
              background: `linear-gradient(180deg, ${color} 0%, ${color}cc 52%, ${color}99 100%)`,
            }}
            aria-label={t.controller.grab}
          >
            {grabTick > 0 && <span key={grabTick} className="wc-phone-grab-ripple" aria-hidden="true" />}
            <ClawGrabIcon size={52} className="wc-claw-controller-grab-icon" />
            <span className="wc-phone-grab-label">{t.controller.grab}</span>
          </button>
        </div>
      </div>

      <footer className="wc-phone-controls">
        <p className="wc-claw-controller-hint wc-phone-hint">{t.controller.hint}</p>
      </footer>
    </div>
  );
};
