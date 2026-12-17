import { useEffect, useState } from 'react';
import { ArrowLeftRight, Download, HelpCircle, Scale, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import type { CareerStats } from '../types';
import { soundFx } from '../utils/soundFx';
import { getCareerRank } from '../utils/ranks';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface NavbarProps {
  connected: boolean;
  stats: CareerStats;
  inRoom?: boolean;
}

export function Navbar({ connected, stats, inRoom = false }: NavbarProps) {
  const [showHelp, setShowHelp] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [muted, setMuted] = useState(soundFx.muted);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  const rankTitle = getCareerRank(stats);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    setShowInstallHelp(true);
  };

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

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {!inRoom && stats.matches > 0 && (
              <div className="stats-pill" title={`Rank: ${rankTitle} (${stats.totalPoints} lifetime pts)`}>
                <Trophy size={13} color="#e5a93c" />
                <span style={{ color: '#f4c66a' }}>{rankTitle}</span>
              </div>
            )}

            {!isStandalone && !inRoom && (
              <button
                type="button"
                className={`btn-ghost ${installPrompt ? 'active' : ''}`}
                onClick={handleInstallClick}
                title="Install FlipCourt to your Home Screen"
              >
                <Download size={14} /> Install
              </button>
            )}

            <button type="button" className="btn-ghost" onClick={() => setShowHelp(true)} title="How to Play">
              <HelpCircle size={15} />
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

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, color: 'var(--muted)', fontSize: '0.9rem', lineHeight: 1.52 }}>
              <div>
                <strong style={{ color: 'var(--text)' }}>1. Pick Your Side (15s)</strong> — Pick Side A or B on an everyday dilemma. Rounds 2+ can roll Wildcard Modifiers.
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>2. Half 1</strong> — Argue via live mic (with auto-captions) or rapid text, and tap reaction stamps.
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>3. Halftime Flip + Cite</strong> — Everyone swaps stances! Once per match in Half 2, tap <strong>Cite</strong> on an opponent&apos;s Half 1 point to pin it at the top.
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>4. Blind Jury Vote</strong> — Vote for <strong>Best Flip</strong> and <strong>Sharpest Point</strong>.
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

      {showInstallHelp && (
        <div className="modal-backdrop" onClick={() => setShowInstallHelp(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Download size={18} color="#e5a93c" /> Add FlipCourt App
              </h2>
              <button type="button" className="btn-ghost" onClick={() => setShowInstallHelp(false)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.88rem', color: 'var(--muted)', lineHeight: 1.5 }}>
              <div>
                <strong style={{ color: 'var(--text)' }}>On Android (Chrome):</strong> Tap the <strong>⋮</strong> menu (top-right) → <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </div>
              <div>
                <strong style={{ color: 'var(--text)' }}>On iPhone / iPad (Safari):</strong> Tap the <strong>Share</strong> icon (square with ↑ arrow at bottom) → scroll down and tap <strong>Add to Home Screen</strong>.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 16 }}
              onClick={() => setShowInstallHelp(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
