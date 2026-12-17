import { useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Edit3,
  Gamepad2,
  Globe,
  Lock,
  Play,
  Scale,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { CareerStats, PublicRoomSummary } from '../types';
import { getCareerRank } from '../utils/ranks';
import { CREST_IDS, CrestIcon, PlayerAvatar } from './PlayerAvatar';

interface LandingViewProps {
  initialCode: string;
  initialName: string;
  initialAvatar: string;
  stats: CareerStats;
  publicRooms: PublicRoomSummary[];
  error: string | null;
  connecting: boolean;
  onCreate: (name: string, avatar: string, isPublic: boolean) => void;
  onJoin: (code: string, name: string, avatar: string) => void;
}

type HomeTab = 'play' | 'rooms' | 'profile';

export function LandingView({
  initialCode,
  initialName,
  initialAvatar,
  stats,
  publicRooms,
  error,
  connecting,
  onCreate,
  onJoin,
}: LandingViewProps) {
  const [tab, setTab] = useState<HomeTab>('play');
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<string>(initialAvatar || CREST_IDS[0]);
  const [joinCode, setJoinCode] = useState(initialCode);
  const [isPublic, setIsPublic] = useState(true);
  const [editingProfile, setEditingProfile] = useState(false);

  const safeName = name.trim() || 'Player';
  const rank = getCareerRank(stats);

  return (
    <>
      <main className="app-stage" style={{ justifyContent: tab === 'play' ? 'space-between' : 'flex-start' }}>
        {/* Compact Profile Strip (always accessible without scrolling) */}
        <div className="profile-strip">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <PlayerAvatar avatar={avatar} color="#e5a93c" size={34} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.94rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {safeName}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#f4c66a' }}>{rank}</div>
            </div>
          </div>

          <button type="button" className="btn-ghost" onClick={() => setEditingProfile(true)}>
            <Edit3 size={13} /> Edit
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        {/* TAB 1: PLAY (Single-Screen Game Hub) */}
        {tab === 'play' && (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 }}>
            <div className="play-hero">
              <span className="hero-badge">
                <Scale size={12} /> Debate Party Game
              </span>
              <h1>
                Argue hard.{' '}
                <span style={{ color: '#f4c66a', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ArrowLeftRight size={22} /> Flip at halftime.
                </span>
              </h1>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--muted)' }}>
                Live voice or text · Switch sides halfway · Win Best Flip
              </p>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Host New Match</span>
                <button
                  type="button"
                  className={`btn-ghost ${isPublic ? 'active' : ''}`}
                  onClick={() => setIsPublic((v) => !v)}
                  style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                >
                  {isPublic ? <Globe size={12} /> : <Lock size={12} />}
                  {isPublic ? 'Public' : 'Private'}
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={connecting}
                onClick={() => onCreate(safeName, avatar, isPublic)}
                style={{ width: '100%', padding: '14px 18px', fontSize: '1rem' }}
              >
                <Sparkles size={18} /> Create Room
              </button>
            </div>

            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim().length >= 4) {
                  onJoin(joinCode.trim().toUpperCase(), safeName, avatar);
                }
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Join with Code</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABCD"
                  maxLength={4}
                  className="mono"
                  style={{
                    flex: 1,
                    textTransform: 'uppercase',
                    letterSpacing: '0.24em',
                    fontSize: '1.1rem',
                    textAlign: 'center',
                  }}
                />
                <button
                  type="submit"
                  className="btn btn-secondary"
                  disabled={connecting || joinCode.trim().length < 4}
                  style={{ minWidth: 96 }}
                >
                  Join
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: OPEN PUBLIC ROOMS */}
        {tab === 'rooms' && (
          <div className="scroll-region">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Open Rooms</h2>
              <span className="tag tag-b mono">{publicRooms.length} live</span>
            </div>

            {publicRooms.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: 28, color: 'var(--muted)' }}>
                <Users size={28} style={{ opacity: 0.5, marginBottom: 8 }} />
                <div>No public rooms open right now.</div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ marginTop: 14 }}
                  onClick={() => onCreate(safeName, avatar, true)}
                >
                  <Sparkles size={16} /> Host the First Room
                </button>
              </div>
            ) : (
              publicRooms.map((r) => (
                <div key={r.code} className="room-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="mono tag tag-gold">{r.code}</span>
                      <strong style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {r.hostName}&apos;s Room
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 4 }}>
                      {r.phase === 'lobby' ? 'In Lobby' : `Round ${r.round}/${r.totalRounds}`} · {r.playerCount}/{r.maxPlayers} players
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '9px 14px', fontSize: '0.86rem' }}
                    disabled={connecting || r.playerCount >= r.maxPlayers}
                    onClick={() => onJoin(r.code, safeName, avatar)}
                  >
                    <Play size={14} /> Join
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: PROFILE & RANKS */}
        {tab === 'profile' && (
          <div className="scroll-region">
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <PlayerAvatar avatar={avatar} color="#e5a93c" size={48} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>{safeName}</div>
                  <div style={{ color: '#f4c66a', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Award size={14} /> {rank}
                  </div>
                </div>
              </div>

              <div className="two-col" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="superlative-card">
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>Matches</div>
                  <div className="mono" style={{ fontSize: '1.3rem', fontWeight: 700 }}>{stats.matches}</div>
                </div>
                <div className="superlative-card">
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>Wins</div>
                  <div className="mono" style={{ fontSize: '1.3rem', fontWeight: 700, color: '#6ee7b7' }}>{stats.wins}</div>
                </div>
                <div className="superlative-card">
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>Best Flips</div>
                  <div className="mono" style={{ fontSize: '1.3rem', fontWeight: 700, color: '#f4c66a' }}>{stats.bestFlips}</div>
                </div>
                <div className="superlative-card">
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>Total Points</div>
                  <div className="mono" style={{ fontSize: '1.3rem', fontWeight: 700 }}>{stats.totalPoints}</div>
                </div>
              </div>

              <button type="button" className="btn btn-secondary" onClick={() => setEditingProfile(true)}>
                <Edit3 size={16} /> Customize Name & Badge
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Native Bottom Navigation Bar */}
      <nav className="bottom-tabs">
        <button
          type="button"
          className={`bottom-tab ${tab === 'play' ? 'active' : ''}`}
          onClick={() => setTab('play')}
        >
          <Gamepad2 size={18} />
          <span>Play</span>
        </button>
        <button
          type="button"
          className={`bottom-tab ${tab === 'rooms' ? 'active' : ''}`}
          onClick={() => setTab('rooms')}
        >
          <Globe size={18} />
          <span>Rooms ({publicRooms.length})</span>
        </button>
        <button
          type="button"
          className={`bottom-tab ${tab === 'profile' ? 'active' : ''}`}
          onClick={() => setTab('profile')}
        >
          <Trophy size={18} />
          <span>Profile</span>
        </button>
      </nav>

      {/* Edit Profile Modal */}
      {editingProfile && (
        <div className="modal-backdrop" onClick={() => setEditingProfile(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Customize Player</h2>
              <button type="button" className="btn-ghost" onClick={() => setEditingProfile(false)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 6 }}>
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
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 6 }}>
                  Badge
                </label>
                <div className="avatar-grid">
                  {CREST_IDS.map((crest) => (
                    <button
                      key={crest}
                      type="button"
                      className={`avatar-btn ${avatar === crest ? 'selected' : ''}`}
                      onClick={() => setAvatar(crest)}
                    >
                      <CrestIcon crest={crest} size={18} />
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setEditingProfile(false)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
