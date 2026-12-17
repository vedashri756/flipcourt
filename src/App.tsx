import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  CareerStats,
  PublicRoomSummary,
  ReactionKey,
  RoomSettings,
  RoomState,
  Stance,
} from './types';
import { Navbar } from './components/Navbar';
import { LandingView } from './components/LandingView';
import { LobbyView } from './components/LobbyView';
import { CourtroomView } from './components/CourtroomView';
import { useVoiceRoom } from './hooks/useVoiceRoom';

const PROFILE_KEY = 'flipcourt_profile_v1';
const STATS_KEY = 'flipcourt_stats_v1';

function loadProfile(): { name: string; avatar: string } {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore storage errors
  }
  return { name: '', avatar: 'scale' };
}

function loadStats(): CareerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore
  }
  return { matches: 0, wins: 0, bestFlips: 0, totalPoints: 0 };
}

interface TypingEntry {
  playerId: string;
  playerName: string;
  stance: Stance;
  expiresAt: number;
}

export default function App() {
  const socketRef = useRef<Socket | null>(null);
  const recordedPodiumRef = useRef<string | null>(null);

  const [savedProfile, setSavedProfile] = useState(loadProfile);
  const [careerStats, setCareerStats] = useState<CareerStats>(loadStats);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [typingPeers, setTypingPeers] = useState<TypingEntry[]>([]);
  const [categories, setCategories] = useState<{ id: string; label: string }[]>([
    { id: 'all', label: 'All Cases' },
  ]);

  const initialCode = new URLSearchParams(window.location.search).get('room')?.toUpperCase().slice(0, 4) || '';

  useEffect(() => {
    fetch('/api/meta')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.categories)) setCategories(data.categories);
        if (Array.isArray(data.lanIps)) setLanIps(data.lanIps);
        if (Array.isArray(data.publicRooms)) setPublicRooms(data.publicRooms);
      })
      .catch(() => {});

    const socket = io({ transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setMyId(socket.id ?? null);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextState: RoomState) => {
      setRoom(nextState);
    });

    socket.on('rooms:list', (list: PublicRoomSummary[]) => {
      if (Array.isArray(list)) setPublicRooms(list);
    });

    socket.on('room:typing', ({ playerId, playerName, stance }: { playerId: string; playerName: string; stance: Stance }) => {
      const expiresAt = Date.now() + 2200;
      setTypingPeers((prev) => {
        const filtered = prev.filter((p) => p.playerId !== playerId && p.expiresAt > Date.now());
        return [...filtered, { playerId, playerName, stance, expiresAt }];
      });
    });

    socket.on('room:kicked', ({ reason }: { reason?: string }) => {
      setRoom(null);
      setError(reason || 'You were removed from the room.');
      window.history.replaceState({}, '', '/');
    });

    const sweep = window.setInterval(() => {
      const now = Date.now();
      setTypingPeers((prev) => {
        const next = prev.filter((p) => p.expiresAt > now);
        return next.length === prev.length ? prev : next;
      });
    }, 600);

    return () => {
      window.clearInterval(sweep);
      socket.disconnect();
    };
  }, []);

  // Record career stats once per completed match when reaching podium
  useEffect(() => {
    if (!room || !myId) return;
    if (room.phase !== 'podium') {
      if (room.phase === 'lobby' || room.phase === 'picking') {
        recordedPodiumRef.current = null;
      }
      return;
    }

    const matchKey = `${room.code}-${room.round}-${room.players.map((p) => p.score).join(',')}`;
    if (recordedPodiumRef.current === matchKey) return;
    recordedPodiumRef.current = matchKey;

    const me = room.players.find((p) => p.id === myId);
    if (!me) return;

    const topScore = Math.max(...room.players.map((p) => p.score));
    const won = me.score > 0 && me.score === topScore;

    setCareerStats((prev) => {
      const next: CareerStats = {
        matches: prev.matches + 1,
        wins: prev.wins + (won ? 1 : 0),
        bestFlips: prev.bestFlips + me.stats.bestFlips,
        totalPoints: prev.totalPoints + me.score,
      };
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, [room, myId]);

  const canPostCaption = Boolean(room && (room.phase === 'half1' || room.phase === 'half2'));

  const handleCaption = useCallback(
    (text: string) => {
      if (!socketRef.current || !room) return;
      socketRef.current.emit('game:argument', {
        code: room.code,
        text,
        source: 'voice-caption',
      });
    },
    [room]
  );

  const voice = useVoiceRoom({
    socket: socketRef.current,
    roomCode: room?.code ?? null,
    myId,
    players: room?.players ?? [],
    canPostCaption,
    onCaption: handleCaption,
  });

  const persistProfile = (name: string, avatar: string) => {
    const profile = { name, avatar };
    setSavedProfile(profile);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore
    }
  };

  const handleCreate = (playerName: string, avatar: string, isPublic: boolean) => {
    if (!socketRef.current) return;
    setError(null);
    setConnecting(true);
    persistProfile(playerName, avatar);
    socketRef.current.emit(
      'room:create',
      { playerName, avatar, isPublic },
      (res: { ok: boolean; code?: string; playerId?: string; state?: RoomState; error?: string }) => {
        setConnecting(false);
        if (!res.ok || !res.state) {
          setError(res.error || 'Could not create room.');
          return;
        }
        setMyId(res.playerId ?? socketRef.current?.id ?? null);
        setRoom(res.state);
        window.history.replaceState({}, '', `?room=${res.code}`);
      }
    );
  };

  const handleJoin = (code: string, playerName: string, avatar: string) => {
    if (!socketRef.current) return;
    setError(null);
    setConnecting(true);
    persistProfile(playerName, avatar);
    socketRef.current.emit(
      'room:join',
      { code, playerName, avatar },
      (res: { ok: boolean; code?: string; playerId?: string; state?: RoomState; error?: string }) => {
        setConnecting(false);
        if (!res.ok || !res.state) {
          setError(res.error || 'Could not join room.');
          return;
        }
        setMyId(res.playerId ?? socketRef.current?.id ?? null);
        setRoom(res.state);
        window.history.replaceState({}, '', `?room=${res.code}`);
      }
    );
  };

  const handleLeaveRoom = () => {
    if (socketRef.current && room) {
      socketRef.current.emit('room:leave', { code: room.code });
    }
    setRoom(null);
    setError(null);
    setTypingPeers([]);
    window.history.replaceState({}, '', '/');
  };

  if (!room || !myId) {
    return (
      <div className="app-shell">
        <Navbar connected={connected} stats={careerStats} />
        <LandingView
          initialCode={initialCode}
          initialName={savedProfile.name}
          initialAvatar={savedProfile.avatar}
          stats={careerStats}
          publicRooms={publicRooms}
          error={error}
          connecting={connecting}
          onCreate={handleCreate}
          onJoin={handleJoin}
        />
      </div>
    );
  }

  if (room.phase === 'lobby') {
    return (
      <div className="app-shell">
        <Navbar connected={connected} stats={careerStats} inRoom />
        <LobbyView
          room={room}
          myId={myId}
          lanIps={lanIps}
          categories={categories}
          error={error}
          onAddBot={() => {
            setError(null);
            socketRef.current?.emit('room:addBot', { code: room.code }, (res?: { error?: string }) => {
              if (res?.error) setError(res.error);
            });
          }}
          onRemoveBot={(botId) => socketRef.current?.emit('room:removeBot', { code: room.code, botId })}
          onKickPlayer={(targetId) => socketRef.current?.emit('room:kick', { code: room.code, targetId })}
          onToggleReady={() => socketRef.current?.emit('room:ready', { code: room.code })}
          onLeaveRoom={handleLeaveRoom}
          onUpdateSettings={(settings: Partial<RoomSettings>) =>
            socketRef.current?.emit('room:settings', { code: room.code, settings })
          }
          onAddCustomPrompt={(topic, sideA, sideB) =>
            socketRef.current?.emit(
              'room:customPrompt',
              { code: room.code, prompt: { topic, sideA, sideB } },
              (res?: { error?: string }) => {
                if (res?.error) setError(res.error);
              }
            )
          }
          onStartGame={() => {
            setError(null);
            socketRef.current?.emit('game:start', { code: room.code }, (res?: { error?: string }) => {
              if (res?.error) setError(res.error);
            });
          }}
        />
      </div>
    );
  }

  return (
    <CourtroomView
      room={room}
      myId={myId}
      voice={voice}
      typingPeers={typingPeers}
      onPickStance={(stance: Stance) =>
        socketRef.current?.emit('game:pickStance', { code: room.code, stance })
      }
      onSendArgument={(text: string) =>
        socketRef.current?.emit('game:argument', { code: room.code, text, source: 'text' })
      }
      onTyping={() => {
        const me = room.players.find((p) => p.id === myId);
        if (me?.stance) {
          socketRef.current?.emit('game:typing', { code: room.code, stance: me.stance });
        }
      }}
      onCite={(messageId: string) =>
        socketRef.current?.emit('game:cite', { code: room.code, messageId })
      }
      onReact={(messageId: string, emoji: ReactionKey) =>
        socketRef.current?.emit('game:react', { code: room.code, messageId, emoji })
      }
      onVote={(bestFlipId: string, bestPointId: string) =>
        socketRef.current?.emit('game:vote', { code: room.code, bestFlipId, bestPointId })
      }
      onNext={() => socketRef.current?.emit('game:next', { code: room.code })}
      onRematch={() => socketRef.current?.emit('game:rematch', { code: room.code })}
      onSkip={() => socketRef.current?.emit('game:skip', { code: room.code })}
      onLeave={handleLeaveRoom}
    />
  );
}
