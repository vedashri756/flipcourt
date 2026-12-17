import { useState } from 'react';
import { ArrowLeftRight, Globe, Lock, Mic, Play, Scale, Sparkles, Users } from 'lucide-react';
import type { PublicRoomSummary } from '../types';
import { CREST_IDS, CrestIcon } from './PlayerAvatar';

interface LandingViewProps {
  initialCode: string;
  initialName: string;
  initialAvatar: string;
  publicRooms: PublicRoomSummary[];
  error: string | null;
  connecting: boolean;
  onCreate: (name: string, avatar: string, isPublic: boolean) => void;
  onJoin: (code: string, name: string, avatar: string) => void;
}

export function LandingView({
  initialCode,
  initialName,
  initialAvatar,
  publicRooms,
  error,
  connecting,
  onCreate,
  onJoin,
}: LandingViewProps) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<string>(initialAvatar || CREST_IDS[0]);
  const [joinCode, setJoinCode] = useState(initialCode);
  const [isPublic, setIsPublic] = useState(true);

  const safeName = name.trim() || 'Player';

  return (
    <div className="landing-wrap">
      <div>
        <span className="hero-badge">
          <Scale size={13} /> Live Multiplayer Debate Game
        </span>
        <h1 className="hero-title">
          Argue hard. Mean it.{' '}
          <span className="flip-pill">
            <ArrowLeftRight size={22} /> Flip at halftime.
          </span>
        </h1>
        <p style={{ color: 'var(--muted)', maxWidth: 650, lineHeight: 1.62, margin: 0, fontSize: '0.98rem' }}>
          Pick a side on an everyday dilemma using <strong>live voice or rapid text</strong>. At
          halftime, everyone swaps sides—win points by arguing the exact opposite take more
          convincingly than anyone else.
        </p>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="two-col" style={{ alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 8, fontWeight: 500 }}>
              Player Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name..."
              maxLength={20}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 8, fontWeight: 500 }}>
              Choose Badge
            </label>
            <div className="avatar-grid">
              {CREST_IDS.map((crest) => (
                <button
                  key={crest}
                  type="button"
                  className={`avatar-btn ${avatar === crest ? 'selected' : ''}`}
                  onClick={() => setAvatar(crest)}
                  title={crest}
                >
                  <CrestIcon crest={crest} size={17} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="two-col" style={{ marginTop: 4 }}>
          <div
            style={{
              background: 'var(--surface-2)',
              borderRadius: 12,
              padding: 16,
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <h3 style={{ margin: 0, fontSize: '1.04rem' }}>Host a Match</h3>
                <button
                  type="button"
                  className={`btn-ghost ${isPublic ? 'active' : ''}`}
                  onClick={() => setIsPublic((v) => !v)}
                  style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                >
                  {isPublic ? <Globe size={12} /> : <Lock size={12} />}
                  {isPublic ? 'Public Room' : 'Private Room'}
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)', lineHeight: 1.48 }}>
                {isPublic
                  ? 'Listed in Open Rooms below, or share the 4-letter code with friends.'
                  : 'Invite-only room. Only players with your 4-letter code can enter.'}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={connecting}
              onClick={() => onCreate(safeName, avatar, isPublic)}
            >
              <Sparkles size={17} /> Create Room
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim().length >= 4) {
                onJoin(joinCode.trim().toUpperCase(), safeName, avatar);
              }
            }}
            style={{
              background: 'var(--surface-2)',
              borderRadius: 12,
              padding: 16,
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.04rem' }}>Join with Room Code</h3>
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABCD"
                maxLength={4}
                className="mono"
                style={{
                  width: '100%',
                  textTransform: 'uppercase',
                  letterSpacing: '0.22em',
                  fontSize: '1.08rem',
                  textAlign: 'center',
                }}
              />
            </div>
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={connecting || joinCode.trim().length < 4}
            >
              Join Match
            </button>
          </form>
        </div>
      </div>

      {/* Live Public Rooms Browser */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Globe size={16} color="#3b9eff" /> Open Public Rooms
          </h3>
          <span className="tag tag-b mono">{publicRooms.length} live</span>
        </div>

        {publicRooms.length === 0 ? (
          <div style={{ color: 'var(--muted)', fontSize: '0.86rem', padding: '10px 0' }}>
            No public rooms open right now — click <strong>Create Room</strong> above to host the first match (you can add AI Bots to start immediately).
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {publicRooms.map((r) => (
              <div key={r.code} className="room-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span className="mono tag tag-gold">{r.code}</span>
                  <strong>{r.hostName}&apos;s Room</strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {r.phase === 'lobby' ? 'In Lobby' : `In Match · Round ${r.round}/${r.totalRounds}`}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="mono" style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                    {r.playerCount}/{r.maxPlayers}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                    disabled={connecting || r.playerCount >= r.maxPlayers}
                    onClick={() => onJoin(r.code, safeName, avatar)}
                  >
                    <Play size={14} /> Join
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="three-col">
        <div className="card" style={{ padding: 15 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 5, fontSize: '0.9rem' }}>
            <Users size={15} color="#e5a93c" /> 1. Pick a Side
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.48 }}>
            Choose Side A or B on sharp social, food, and everyday dilemmas.
          </p>
        </div>
        <div className="card" style={{ padding: 15 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 5, fontSize: '0.9rem' }}>
            <ArrowLeftRight size={15} color="#e1495b" /> 2. Halftime Flip
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.48 }}>
            Halfway through, everyone swaps stances and defends the opposite take.
          </p>
        </div>
        <div className="card" style={{ padding: 15 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 5, fontSize: '0.9rem' }}>
            <Mic size={15} color="#3b9eff" /> 3. Voice + Text
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.48 }}>
            Speak live with auto-captions, or stay muted and battle via text cards.
          </p>
        </div>
      </div>
    </div>
  );
}
