import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Award,
  BookmarkCheck,
  Captions,
  Check,
  Copy,
  FastForward,
  Flame,
  Gavel,
  LogOut,
  Mic,
  MicOff,
  Quote,
  RotateCcw,
  Scale,
  Send,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { ArgumentMessage, ReactionKey, RoomState, Stance } from '../types';
import { soundFx } from '../utils/soundFx';
import { PlayerAvatar } from './PlayerAvatar';

interface VoiceControlProps {
  micEnabled: boolean;
  deafened: boolean;
  setDeafened: (v: boolean) => void;
  captionsEnabled: boolean;
  setCaptionsEnabled: (v: boolean) => void;
  speechSupported: boolean;
  voiceError: string | null;
  remoteStreams: Record<string, MediaStream>;
  toggleMic: () => void;
}

interface TypingPeer {
  playerId: string;
  playerName: string;
  stance: Stance;
}

interface CourtroomViewProps {
  room: RoomState;
  myId: string;
  voice: VoiceControlProps;
  typingPeers: TypingPeer[];
  onPickStance: (stance: Stance) => void;
  onSendArgument: (text: string) => void;
  onTyping: () => void;
  onCite: (messageId: string) => void;
  onReact: (messageId: string, emoji: ReactionKey) => void;
  onVote: (bestFlipId: string, bestPointId: string) => void;
  onNext: () => void;
  onRematch: () => void;
  onSkip: () => void;
  onLeave: () => void;
}

const REACTIONS: { key: ReactionKey; label: string; icon: typeof Flame }[] = [
  { key: 'fire', label: 'Sharp', icon: Flame },
  { key: 'cap', label: 'Reach', icon: AlertCircle },
  { key: 'gavel', label: 'Fair', icon: Scale },
  { key: 'skull', label: 'Lethal', icon: Zap },
];

const FLIP_OPENERS = [
  'To be fair, ',
  'Looking closer, ',
  'Honestly, my Half 1 take ignored that ',
];

function RemoteAudio({ stream, muted }: { stream: MediaStream; muted: boolean }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream;
    }
  }, [stream]);
  return <audio ref={ref} autoPlay playsInline muted={muted} />;
}

export function CourtroomView({
  room,
  myId,
  voice,
  typingPeers,
  onPickStance,
  onSendArgument,
  onTyping,
  onCite,
  onReact,
  onVote,
  onNext,
  onRematch,
  onSkip,
  onLeave,
}: CourtroomViewProps) {
  const [draft, setDraft] = useState('');
  const [sfxMuted, setSfxMuted] = useState(soundFx.muted);
  const [now, setNow] = useState(Date.now());
  const [flipVote, setFlipVote] = useState<string>('');
  const [pointVote, setPointVote] = useState<string>('');
  const [mobileSideFilter, setMobileSideFilter] = useState<'all' | 'A' | 'B'>('all');
  const [copiedRecap, setCopiedRecap] = useState(false);
  const prevPhaseRef = useRef(room.phase);
  const prevCitationIdRef = useRef<string | null>(null);
  const lastTickSecRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const me = room.players.find((p) => p.id === myId);
  const isHost = Boolean(me?.isHost);
  const prompt = room.currentPrompt;
  const modifier = room.currentModifier;
  const maxChars = modifier?.maxChars ?? 220;
  const isSpectatingThisRound =
    (room.phase === 'half1' || room.phase === 'halftime' || room.phase === 'half2') && !me?.stance;

  const clockOffset = useMemo(() => room.serverNow - Date.now(), [room.serverNow]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now() + clockOffset), 200);
    return () => window.clearInterval(id);
  }, [clockOffset]);

  const secondsLeft = room.phaseEndsAt
    ? Math.max(0, Math.ceil((room.phaseEndsAt - now) / 1000))
    : 0;

  const activeHalfSec = modifier?.halfSecOverride ?? room.settings.halfDurationSec;
  const totalPhaseSec =
    room.phase === 'picking'
      ? room.settings.pickDurationSec
      : room.phase === 'halftime'
      ? 5
      : room.phase === 'voting'
      ? room.settings.voteDurationSec
      : activeHalfSec;

  const pct = totalPhaseSec > 0 ? Math.min(100, (secondsLeft / totalPhaseSec) * 100) : 0;

  useEffect(() => {
    if (prevPhaseRef.current !== room.phase) {
      if (room.phase === 'halftime') {
        soundFx.playSiren();
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate([80, 40, 120]);
        }
      } else if (room.phase === 'half1' || room.phase === 'verdict') {
        soundFx.playGavel();
      } else if (room.phase === 'podium') {
        soundFx.playPodium();
      } else if (room.phase === 'voting') {
        setFlipVote('');
        setPointVote('');
        soundFx.playPop();
      }
      prevPhaseRef.current = room.phase;
      lastTickSecRef.current = null;
    }
  }, [room.phase]);

  useEffect(() => {
    if (room.pinnedCitation && room.pinnedCitation.id !== prevCitationIdRef.current) {
      prevCitationIdRef.current = room.pinnedCitation.id;
      soundFx.playCite();
    } else if (!room.pinnedCitation) {
      prevCitationIdRef.current = null;
    }
  }, [room.pinnedCitation]);

  useEffect(() => {
    if (
      (room.phase === 'half1' || room.phase === 'half2') &&
      secondsLeft > 0 &&
      secondsLeft <= 5 &&
      lastTickSecRef.current !== secondsLeft
    ) {
      lastTickSecRef.current = secondsLeft;
      soundFx.playTick();
    }
  }, [room.phase, secondsLeft]);

  const myHalf1Quote = useMemo(
    () => room.messages.find((m) => m.playerId === myId && m.half === 1)?.text,
    [room.messages, myId]
  );

  const sideAMessages = useMemo(
    () => room.messages.filter((m) => m.stance === 'A'),
    [room.messages]
  );
  const sideBMessages = useMemo(
    () => room.messages.filter((m) => m.stance === 'B'),
    [room.messages]
  );

  const typingSideA = typingPeers.filter((t) => t.stance === 'A');
  const typingSideB = typingPeers.filter((t) => t.stance === 'B');

  const otherPlayers = useMemo(
    () => room.players.filter((p) => p.id !== myId),
    [room.players, myId]
  );

  const alreadyVoted = room.votedPlayerIds.includes(myId);
  const sortedStandings = useMemo(
    () => [...room.players].sort((a, b) => b.score - a.score),
    [room.players]
  );

  const phaseLabel = {
    lobby: 'Lobby',
    picking: 'Pick Your Side',
    half1: 'Half 1 · Opening Case',
    halftime: 'Halftime Flip',
    half2: 'Half 2 · Reversed Sides',
    voting: 'Jury Vote',
    verdict: 'Round Results',
    podium: 'Final Standings',
  }[room.phase];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim().slice(0, maxChars);
    if (!clean) return;
    onSendArgument(clean);
    setDraft('');
    soundFx.playPop();
  };

  const copyMatchRecap = async () => {
    const myPlace = sortedStandings.findIndex((p) => p.id === myId) + 1;
    const winner = sortedStandings[0];
    const lines = [
      `FlipCourt #${room.code} — ${room.settings.totalRounds} Round Match`,
      `Winner: ${winner?.name || '—'} (${winner?.score ?? 0} pts)`,
      me ? `My Finish: #${myPlace} (${me.score} pts · ${me.stats.bestFlips} Best Flips)` : '',
      room.matchSuperlatives.length > 0
        ? `Awards: ${room.matchSuperlatives.map((a) => `${a.title}: ${a.playerName}`).join(' | ')}`
        : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedRecap(true);
      setTimeout(() => setCopiedRecap(false), 2000);
    } catch {
      // Ignore
    }
  };

  const renderMessageCard = (msg: ArgumentMessage) => {
    const canCite =
      room.phase === 'half2' &&
      msg.half === 1 &&
      msg.playerId !== myId &&
      Boolean(me?.stance) &&
      !me?.citeUsed;

    return (
      <div key={msg.id} className={`arg-card ${msg.half === 2 ? 'half2' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: '0.85rem' }}>
            <PlayerAvatar avatar={msg.avatar} color={msg.color} size={24} />
            <span style={{ color: msg.color }}>{msg.playerName}</span>
            {msg.source === 'voice-caption' && (
              <span className="tag" style={{ background: 'rgba(16,185,129,0.14)', color: '#6ee7b7' }}>
                <Mic size={10} /> Live Voice
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {canCite && (
              <button
                type="button"
                className="cite-btn"
                onClick={() => onCite(msg.id)}
                title="Once per match: pin this Half 1 quote to call out their flip (+15 pts)"
              >
                <Quote size={11} /> Cite
              </button>
            )}
            <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              H{msg.half}
            </span>
          </div>
        </div>
        <div style={{ fontSize: '0.93rem', lineHeight: 1.46 }}>{msg.text}</div>
        <div className="react-row">
          {REACTIONS.map((r) => {
            const users = msg.reactions[r.key] || [];
            const mine = users.includes(myId);
            const Icon = r.icon;
            return (
              <button
                key={r.key}
                type="button"
                className={`react-pill ${mine ? 'mine' : ''}`}
                onClick={() => onReact(msg.id, r.key)}
              >
                <Icon size={12} />
                <span>{r.label}</span>
                {users.length > 0 && <span className="mono">{users.length}</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const isArenaPhase = room.phase === 'half1' || room.phase === 'half2';

  return (
    <div className="app-shell">
      {Object.entries(voice.remoteStreams).map(([peerId, stream]) => (
        <RemoteAudio key={peerId} stream={stream} muted={voice.deafened} />
      ))}

      <header className="topbar">
        <div className="topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="mono tag tag-gold">{room.code}</span>
            <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
              Round {room.round}/{room.settings.totalRounds}
            </span>
            <span style={{ color: 'var(--muted)', fontSize: '0.86rem' }}>{phaseLabel}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn-ghost ${voice.micEnabled ? 'mic-on' : ''}`}
              onClick={voice.toggleMic}
              title="Toggle live voice mic"
            >
              {voice.micEnabled ? <Mic size={14} /> : <MicOff size={14} />}
              <span>{voice.micEnabled ? 'Mic Live' : 'Join Voice'}</span>
            </button>

            {voice.micEnabled && voice.speechSupported && (
              <button
                type="button"
                className={`btn-ghost ${voice.captionsEnabled ? 'active' : ''}`}
                onClick={() => voice.setCaptionsEnabled(!voice.captionsEnabled)}
                title="Auto-transcribe spoken arguments into text cards"
              >
                <Captions size={14} />
              </button>
            )}

            <button
              type="button"
              className={`btn-ghost ${voice.deafened ? '' : 'active'}`}
              onClick={() => voice.setDeafened(!voice.deafened)}
              title={voice.deafened ? 'Unmute room audio' : 'Mute room audio'}
            >
              {voice.deafened ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                soundFx.muted = !sfxMuted;
                setSfxMuted(soundFx.muted);
              }}
              title="Toggle sound effects"
            >
              <Gavel size={14} style={{ opacity: sfxMuted ? 0.35 : 1 }} />
            </button>

            {room.phaseEndsAt && (
              <span
                className="mono"
                style={{
                  fontWeight: 700,
                  fontSize: '1.02rem',
                  color: secondsLeft <= 5 ? '#f58b98' : '#f4c66a',
                  minWidth: 36,
                  textAlign: 'right',
                }}
              >
                {secondsLeft}s
              </span>
            )}

            {isHost && ['picking', 'half1', 'half2', 'voting'].includes(room.phase) && (
              <button type="button" className="btn-ghost" onClick={onSkip} title="Advance phase">
                <FastForward size={14} />
              </button>
            )}

            <button type="button" className="btn-ghost" onClick={onLeave} title="Leave match">
              <LogOut size={14} />
            </button>
          </div>
        </div>

        {room.phaseEndsAt && (
          <div style={{ maxWidth: 1120, margin: '0 auto' }}>
            <div className="timer-track">
              <div className="timer-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </header>

      <main className={isArenaPhase ? 'app-stage arena-locked' : 'app-stage'}>
        {voice.voiceError && <div className="error-banner">{voice.voiceError}</div>}

        {isSpectatingThisRound && (
          <div className="info-note">
            You joined mid-round. React to arguments and cast a jury vote below—you&apos;ll be drafted in at the start of the next round!
          </div>
        )}

        {prompt && room.phase !== 'podium' && (
          <div className="card" style={{ padding: '12px 14px', flexShrink: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag tag-gold" style={{ textTransform: 'uppercase' }}>
                  {prompt.category} {prompt.submittedBy ? `· by ${prompt.submittedBy}` : ''}
                </span>
                {modifier && modifier.id !== 'standard' && (
                  <span className="modifier-pill" title={modifier.description}>
                    <Sparkles size={11} /> {modifier.label}: {modifier.description}
                  </span>
                )}
              </div>

              {me?.stance && (room.phase === 'half1' || room.phase === 'half2') && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {room.phase === 'half2' && (
                    <span className="tag" style={{ background: 'rgba(255,255,255,0.06)', color: me.citeUsed ? 'var(--muted)' : '#f4c66a' }}>
                      <BookmarkCheck size={11} /> {me.citeUsed ? 'Cite Used' : '1 Cite Ready'}
                    </span>
                  )}
                  <span className={`tag ${me.stance === 'A' ? 'tag-a' : 'tag-b'}`}>
                    YOUR SIDE: {me.stance === 'A' ? prompt.sideA : prompt.sideB}
                    {me.devilsAdvocate && room.phase === 'half1' ? " (Devil's Advocate)" : ''}
                  </span>
                </div>
              )}
            </div>

            <h2 style={{ margin: '8px 0 2px', fontSize: 'clamp(1.05rem, 2.5vw, 1.45rem)' }}>
              “{prompt.topic}”
            </h2>

            {room.phase === 'half2' && me?.stance && (
              <div style={{ marginTop: 8, fontSize: '0.86rem', color: '#f4c66a', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div>
                  <strong>Flip Challenge:</strong> {prompt.flipTwist}
                </div>
                {myHalf1Quote && (
                  <div style={{ color: 'var(--muted)' }}>
                    Your Half 1 claim: <em>“{myHalf1Quote}”</em> — now dismantle it convincingly.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pinned "Cite the Record!" Callout */}
        {room.pinnedCitation && room.phase === 'half2' && (
          <div className="citation-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', fontWeight: 700, color: '#f4c66a', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
              <Quote size={13} /> On the Record · {room.pinnedCitation.byName} cited {room.pinnedCitation.targetName}&apos;s Half 1 claim:
            </div>
            <div style={{ fontSize: '0.96rem', fontStyle: 'italic' }}>
              “{room.pinnedCitation.text}”
            </div>
          </div>
        )}

        {room.phase === 'picking' && prompt && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="two-col">
              {(['A', 'B'] as const).map((side) => {
                const label = side === 'A' ? prompt.sideA : prompt.sideB;
                const picked = me?.stance === side;
                const supporters = room.players.filter((p) => p.stance === side);
                return (
                  <button
                    key={side}
                    type="button"
                    className={`stance-btn ${side === 'A' ? 'side-a' : 'side-b'} ${picked ? 'picked' : ''}`}
                    onClick={() => onPickStance(side)}
                  >
                    <div style={{ fontSize: '0.74rem', color: 'var(--muted)', marginBottom: 6, letterSpacing: '0.08em', fontWeight: 700 }}>
                      {side === 'A' ? 'SIDE A' : 'SIDE B'}
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: 12 }}>{label}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {supporters.map((s) => (
                        <span key={s.id} className={`tag ${side === 'A' ? 'tag-a' : 'tag-b'}`}>
                          {s.name}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
            <p style={{ textAlign: 'center', color: 'var(--muted)', margin: 0, fontSize: '0.85rem' }}>
              Pick your starting side. If everyone picks the same side, Fate drafts a Devil&apos;s Advocate.
            </p>
          </div>
        )}

        {room.phase === 'halftime' && prompt && me && (
          <div className="halftime-card">
            <div
              style={{
                display: 'inline-flex',
                padding: 14,
                borderRadius: 14,
                background: 'var(--gold-soft)',
                border: '1px solid rgba(229, 169, 60, 0.45)',
                marginBottom: 14,
              }}
            >
              <ArrowLeftRight size={30} color="#e5a93c" />
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(1.75rem, 4vw, 2.6rem)' }}>
              HALFTIME — SIDES REVERSED
            </h1>
            {me.stance ? (
              <p style={{ color: '#f4c66a', fontSize: '1.05rem', margin: '0 0 18px' }}>
                You now argue:{' '}
                <strong>{me.stance === 'A' ? prompt.sideA : prompt.sideB}</strong>
              </p>
            ) : (
              <p style={{ color: '#f4c66a', fontSize: '1.05rem', margin: '0 0 18px' }}>
                Everyone is switching stances for Half 2!
              </p>
            )}
            <div className="tag tag-gold" style={{ fontSize: '0.84rem', padding: '7px 14px' }}>
              Challenge: {prompt.flipTwist}
            </div>
          </div>
        )}

        {(room.phase === 'half1' || room.phase === 'half2') && prompt && (
          <>
            <div style={{ display: 'flex', flexWrap: 'nowrap', overflowX: 'auto', flexShrink: 0, gap: 6, scrollbarWidth: 'none' }}>
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className={`player-chip ${p.speaking ? 'speaking' : ''}`}
                  style={{ padding: '5px 9px', fontSize: '0.8rem', flexShrink: 0 }}
                >
                  <PlayerAvatar avatar={p.avatar} color={p.color} size={24} />
                  <span style={{ fontWeight: 600 }}>{p.name}</span>
                  {p.stance ? (
                    <span className={`tag ${p.stance === 'A' ? 'tag-a' : 'tag-b'}`}>
                      {p.stance}
                    </span>
                  ) : (
                    <span className="tag" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--muted)' }}>
                      Jury
                    </span>
                  )}
                  <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                    {p.score}
                  </span>
                  {p.micEnabled && <Mic size={12} color={p.speaking ? '#10b981' : '#8b97ad'} />}
                </div>
              ))}
            </div>

            <div className="seg-bar mobile-only-tabs">
              {(['all', 'A', 'B'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`seg-btn ${mobileSideFilter === tab ? 'active' : ''}`}
                  onClick={() => setMobileSideFilter(tab)}
                  style={{ padding: '6px 8px', fontSize: '0.76rem' }}
                >
                  {tab === 'all' ? 'All' : tab === 'A' ? prompt.sideA : prompt.sideB}
                </button>
              ))}
            </div>

            <div className="arena-split">
              {(mobileSideFilter === 'all' || mobileSideFilter === 'A') && (
                <div className="side-column side-a">
                  <div className="side-header">
                    <span style={{ color: '#f58b98', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Swords size={15} /> {prompt.sideA}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {typingSideA.length > 0 && (
                        <span className="typing-pill">{typingSideA[0].playerName} typing...</span>
                      )}
                      <span className="tag tag-a mono">{sideAMessages.length}</span>
                    </div>
                  </div>
                  <div className="feed-list">
                    {sideAMessages.length === 0 ? (
                      <div style={{ color: 'var(--muted)', fontSize: '0.85rem', textAlign: 'center', marginTop: 28 }}>
                        No points on Side A yet.
                      </div>
                    ) : (
                      sideAMessages.map(renderMessageCard)
                    )}
                  </div>
                </div>
              )}

              {(mobileSideFilter === 'all' || mobileSideFilter === 'B') && (
                <div className="side-column side-b">
                  <div className="side-header">
                    <span style={{ color: '#7cc0ff', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Shield size={15} /> {prompt.sideB}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {typingSideB.length > 0 && (
                        <span className="typing-pill">{typingSideB[0].playerName} typing...</span>
                      )}
                      <span className="tag tag-b mono">{sideBMessages.length}</span>
                    </div>
                  </div>
                  <div className="feed-list">
                    {sideBMessages.length === 0 ? (
                      <div style={{ color: 'var(--muted)', fontSize: '0.85rem', textAlign: 'center', marginTop: 28 }}>
                        No points on Side B yet.
                      </div>
                    ) : (
                      sideBMessages.map(renderMessageCard)
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {room.phase === 'voting' && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ margin: 0 }}>Cast Your Jury Vote</h2>
              <span className="tag tag-gold mono">
                {room.votedPlayerIds.length}/{room.players.filter((p) => p.connected).length} Voted
              </span>
            </div>

            {alreadyVoted ? (
              <div style={{ padding: 24, textAlign: 'center', color: '#6ee7b7' }}>
                Votes locked in. Waiting for the rest of the room...
              </div>
            ) : (
              <>
                <div className="two-col">
                  <div>
                    <h3 style={{ margin: '0 0 8px', fontSize: '0.96rem', color: '#f4c66a' }}>
                      1. Best Flip (Most Convincing Reversal)
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {otherPlayers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="player-chip"
                          style={{
                            justifyContent: 'space-between',
                            borderColor: flipVote === p.id ? 'var(--gold)' : 'var(--border)',
                            background: flipVote === p.id ? 'var(--gold-soft)' : 'var(--surface-2)',
                          }}
                          onClick={() => setFlipVote(p.id)}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                            <PlayerAvatar avatar={p.avatar} color={p.color} size={28} />
                            {p.name}
                          </span>
                          {flipVote === p.id && <span className="tag tag-gold">Selected</span>}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 style={{ margin: '0 0 8px', fontSize: '0.96rem', color: '#7cc0ff' }}>
                      2. Sharpest Single Point
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {otherPlayers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="player-chip"
                          style={{
                            justifyContent: 'space-between',
                            borderColor: pointVote === p.id ? 'var(--side-b)' : 'var(--border)',
                            background: pointVote === p.id ? 'var(--side-b-soft)' : 'var(--surface-2)',
                          }}
                          onClick={() => setPointVote(p.id)}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                            <PlayerAvatar avatar={p.avatar} color={p.color} size={28} />
                            {p.name}
                          </span>
                          {pointVote === p.id && <span className="tag tag-b">Selected</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!flipVote && !pointVote}
                  onClick={() => onVote(flipVote, pointVote)}
                >
                  <Gavel size={17} /> Lock In Votes
                </button>
              </>
            )}
          </div>
        )}

        {room.phase === 'verdict' && room.roundSummary && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="two-col">
              <div className="card" style={{ borderColor: 'rgba(229,169,60,0.4)' }}>
                <div className="tag tag-gold" style={{ marginBottom: 10 }}>
                  <ArrowLeftRight size={12} /> Best Flip (+{modifier?.flipBonus ?? 100} pts)
                </div>
                {(() => {
                  const winner = room.players.find((p) => p.id === room.roundSummary?.topFlipWinnerId);
                  return winner ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '1.25rem', fontWeight: 700 }}>
                      <PlayerAvatar avatar={winner.avatar} color={winner.color} size={38} />
                      {winner.name}
                    </div>
                  ) : (
                    <div style={{ color: 'var(--muted)' }}>Split decision</div>
                  );
                })()}
              </div>

              <div className="card" style={{ borderColor: 'rgba(59,158,255,0.4)' }}>
                <div className="tag tag-b" style={{ marginBottom: 10 }}>
                  <Zap size={12} /> Sharpest Point (+75 pts)
                </div>
                {(() => {
                  const winner = room.players.find((p) => p.id === room.roundSummary?.topPointWinnerId);
                  return winner ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '1.25rem', fontWeight: 700 }}>
                      <PlayerAvatar avatar={winner.avatar} color={winner.color} size={38} />
                      {winner.name}
                    </div>
                  ) : (
                    <div style={{ color: 'var(--muted)' }}>Split decision</div>
                  );
                })()}
              </div>
            </div>

            {room.roundSummary.spotlight && (
              <div className="card">
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  180° Highlight · <strong>{room.roundSummary.spotlight.name}</strong>
                </div>
                <div className="two-col">
                  <div style={{ padding: 14, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="tag tag-a" style={{ marginBottom: 8 }}>Half 1</div>
                    <div style={{ lineHeight: 1.48 }}>“{room.roundSummary.spotlight.half1Quote}”</div>
                  </div>
                  <div style={{ padding: 14, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                    <div className="tag tag-b" style={{ marginBottom: 8 }}>Half 2 · Flipped</div>
                    <div style={{ lineHeight: 1.48 }}>“{room.roundSummary.spotlight.half2Quote}”</div>
                  </div>
                </div>
              </div>
            )}

            <div className="card">
              <h3 style={{ margin: '0 0 12px' }}>Scoreboard</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sortedStandings.map((p, idx) => (
                  <div key={p.id} className="player-chip" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="mono" style={{ color: 'var(--muted)', width: 22 }}>
                        #{idx + 1}
                      </span>
                      <PlayerAvatar avatar={p.avatar} color={p.color} size={30} />
                      <strong>{p.name}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {(room.roundSummary?.roundPoints[p.id] || 0) > 0 && (
                        <span className="mono" style={{ color: '#6ee7b7', fontSize: '0.82rem' }}>
                          +{room.roundSummary?.roundPoints[p.id]}
                        </span>
                      )}
                      <span className="mono" style={{ fontWeight: 700, color: '#f4c66a' }}>
                        {p.score} pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {isHost ? (
              <button type="button" className="btn btn-primary" onClick={onNext}>
                {room.round >= room.settings.totalRounds ? 'See Final Standings' : 'Next Round →'}
              </button>
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--muted)' }}>
                Waiting for the Host to start the next round...
              </div>
            )}
          </div>
        )}

        {room.phase === 'podium' && (
          <div className="card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  padding: 14,
                  borderRadius: 14,
                  background: 'var(--gold-soft)',
                  border: '1px solid rgba(229, 169, 60, 0.4)',
                }}
              >
                <Award size={32} color="#e5a93c" />
              </div>
              <h1 style={{ margin: '12px 0 4px' }}>Match Complete</h1>
              <p style={{ margin: 0, color: 'var(--muted)' }}>
                Match Winner:{' '}
                <strong style={{ color: '#f4c66a' }}>{sortedStandings[0]?.name}</strong>
              </p>
            </div>

            {room.matchSuperlatives.length > 0 && (
              <div className="superlative-grid">
                {room.matchSuperlatives.map((award) => (
                  <div key={award.title} className="superlative-card">
                    <div className="tag tag-gold" style={{ marginBottom: 8 }}>{award.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <PlayerAvatar avatar={award.avatar} color={award.color} size={30} />
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{award.playerName}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{award.detail}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'left' }}>
              {sortedStandings.map((p, i) => (
                <div key={p.id} className="player-chip" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="mono" style={{ fontWeight: 700, color: i === 0 ? '#e5a93c' : 'var(--muted)', width: 26 }}>
                      #{i + 1}
                    </span>
                    <PlayerAvatar avatar={p.avatar} color={p.color} size={34} />
                    <div>
                      <div style={{ fontWeight: 700 }}>{p.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        {p.stats.bestFlips} Best Flips · {p.stats.topRoasts} Sharpest Points
                      </div>
                    </div>
                  </div>
                  <span className="mono" style={{ fontWeight: 700, fontSize: '1.06rem', color: '#f4c66a' }}>
                    {p.score} pts
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={copyMatchRecap}>
                {copiedRecap ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
                {copiedRecap ? 'Recap Copied' : 'Copy Match Recap'}
              </button>
              {isHost && (
                <>
                  <button type="button" className="btn btn-primary" onClick={onRematch}>
                    <RotateCcw size={17} /> Rematch Now
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={onNext}>
                    Back to Lobby
                  </button>
                </>
              )}
              <button type="button" className="btn btn-secondary" onClick={onLeave}>
                <LogOut size={16} /> Exit to Home
              </button>
            </div>
          </div>
        )}
      </main>

      {(room.phase === 'half1' || room.phase === 'half2') && me?.stance && (
        <div className="composer-bar">
          {room.phase === 'half2' && (
            <div className="opener-strip">
              {FLIP_OPENERS.map((op) => (
                <button
                  key={op}
                  type="button"
                  className="opener-chip"
                  onClick={() => {
                    setDraft(op.slice(0, maxChars));
                    inputRef.current?.focus();
                  }}
                >
                  + “{op.trim()}”
                </button>
              ))}
            </div>
          )}
          <form className="composer-inner" onSubmit={handleSubmit}>
            <button
              type="button"
              className={`btn-ghost ${voice.micEnabled ? 'mic-on' : ''}`}
              onClick={voice.toggleMic}
              style={{ padding: '11px 13px' }}
              title={voice.micEnabled ? 'Mute mic' : 'Speak live'}
            >
              {voice.micEnabled ? <Mic size={17} /> : <MicOff size={17} />}
            </button>
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value.slice(0, maxChars));
                onTyping();
              }}
              placeholder={
                prompt
                  ? `Argue for "${me.stance === 'A' ? prompt.sideA : prompt.sideB}"...`
                  : 'Enter your argument...'
              }
              maxLength={maxChars}
              style={{ flex: 1 }}
            />
            {maxChars < 220 && (
              <span className="mono" style={{ fontSize: '0.78rem', color: draft.length >= maxChars ? '#f58b98' : 'var(--muted)' }}>
                {maxChars - draft.length}
              </span>
            )}
            <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
