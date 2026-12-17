import { useState } from 'react';
import { ArrowLeftRight, HelpCircle, Scale, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import type { CareerStats } from '../types';
import { soundFx } from '../utils/soundFx';
import { getCareerRank } from '../utils/ranks';

interface NavbarProps {
  connected: boolean;
  stats: CareerStats;
  inRoom?: boolean;
}

export function Navbar({ connected, stats, inRoom = false }: NavbarProps) {
  const [showHelp, setShowHelp] = useState(false);
  const [muted, setMuted] = useState(soundFx.muted);
  const rankTitle = getCareerRank(stats);

  return (
    <>
      <nav className="platform-nav">
        <div className="platform-nav-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark">
              <Scale size={16} color="#090c12" strokeWidth={2.4} />
            </div>
            <span className="display" style={{ fontWeight: 700, fontSize: '1.12rem' }}>
              FlipCourt
            </span>
            <span className={`status-dot ${connected ? 'online' : ''}`} title={connected ? 'Connected' : 'Connecting...'} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {!inRoom && stats.matches > 0 && (
              <div className="stats-pill" title={`Rank: ${rankTitle} (${stats.totalPoints} lifetime pts)`}>
                <Trophy size={13} color="#e5a93c" />
                <span style={{ color: '#f4c66a' }}>{rankTitle}</span>
                <span style={{ color: 'var(--muted)' }}>·</span>
                <span className="mono">{stats.wins}W/{stats.matches}M</span>
                <span style={{ color: 'var(--muted)' }}>·</span>
                <span className="mono">{stats.bestFlips} Flips</span>
              </div>
            )}

            <button type="button" className="btn-ghost" onClick={() => setShowHelp(true)}>
              <HelpCircle size={15} /> How to Play
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                soundFx.muted = !muted;
                setMuted(soundFx.muted);
              }}
              title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>
        </div>
      </nav>

      {showHelp && (
        <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <ArrowLeftRight size={20} color="#e5a93c" /> How FlipCourt Works
              </h2>
              <button type="button" className="btn-ghost" onClick={() => setShowHelp(false)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, color: 'var(--muted)', fontSize: '0.92rem', lineHeight: 1.55 }}>
              <div>
                <strong style={{ color: 'var(--text)' }}>1. Pick Your Side (15s)</strong> — Every round drops a sharp everyday dilemma (and later rounds can roll Wildcard Modifiers like <em>Blitz</em> or <em>Double Flip Stakes</em>).
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>2. Half 1: Make Your Case</strong> — Argue via live voice mic (with optional auto-captions) or rapid typed briefs. Tap reaction stamps (<em>Sharp</em>, <em>Reach</em>, <em>Fair</em>, <em>Lethal</em>) for hype points.
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>3. Halftime Flip + Cite the Record</strong> — Everyone swaps stances! Once per match in Half 2, hit <strong>Cite</strong> on an opponent&apos;s Half 1 message to pin their old words at the top of the room.
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>4. Blind Jury Vote</strong> — Vote for <strong>Best Flip</strong> (+100 bonus) and <strong>Sharpest Point</strong> (+75 bonus).
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 18 }}
              onClick={() => setShowHelp(false)}
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
