import { useState } from 'react';
import { Bot, Check, CheckCircle2, Copy, Crown, Globe, Lock, LogOut, Play, Plus, Trash2, UserX } from 'lucide-react';
import type { RoomSettings, RoomState } from '../types';
import { PlayerAvatar } from './PlayerAvatar';

interface LobbyViewProps {
  room: RoomState;
  myId: string;
  lanIps: string[];
  categories: { id: string; label: string }[];
  error: string | null;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onKickPlayer: (targetId: string) => void;
  onToggleReady: () => void;
  onLeaveRoom: () => void;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onAddCustomPrompt: (topic: string, sideA: string, sideB: string) => void;
  onStartGame: () => void;
}

export function LobbyView({
  room,
  myId,
  lanIps,
  categories,
  error,
  onAddBot,
  onRemoveBot,
  onKickPlayer,
  onToggleReady,
  onLeaveRoom,
  onUpdateSettings,
  onAddCustomPrompt,
  onStartGame,
}: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [showRemoteTip, setShowRemoteTip] = useState(false);
  const [topic, setTopic] = useState('');
  const [sideA, setSideA] = useState('');
  const [sideB, setSideB] = useState('');
  const [promptAddedToast, setPromptAddedToast] = useState(false);

  const me = room.players.find((p) => p.id === myId);
  const isHost = Boolean(me?.isHost);
  const botCount = room.players.filter((p) => p.isBot).length;
  const readyCount = room.players.filter((p) => p.ready).length;

  const shareUrl = `${window.location.origin}/?room=${room.code}`;
  const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const copyLink = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="room-code-box">
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Room Code
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="room-code-text mono">{room.code}</div>
            {isHost ? (
              <button
                type="button"
                className={`btn-ghost ${room.isPublic ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ isPublic: !room.isPublic })}
                title="Toggle room visibility"
              >
                {room.isPublic ? <Globe size={13} /> : <Lock size={13} />}
                {room.isPublic ? 'Public' : 'Private'}
              </button>
            ) : (
              <span className="tag tag-b">
                {room.isPublic ? 'Public Room' : 'Private Room'}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => copyLink(shareUrl)}>
            {copied ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
            {copied ? 'Copied Link' : 'Copy Invite Link'}
          </button>
          {isLocalHost && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowRemoteTip((v) => !v)}
            >
              <Globe size={16} /> Remote / Phone
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onLeaveRoom}>
            <LogOut size={16} /> Leave
          </button>
        </div>
      </div>

      {showRemoteTip && (
        <div className="info-note">
          <strong>Playing on a phone without shared Wi-Fi?</strong> Your local server on{' '}
          <span className="mono">localhost:{window.location.port || '3001'}</span>
          {lanIps[0] ? ` (LAN ${lanIps[0]})` : ''} isn&apos;t reachable over cellular data without a public tunnel.
          Run <span className="mono">ssh -R 80:localhost:{window.location.port || '3001'} nokey@localhost.run</span>{' '}
          in PowerShell to get an instant public HTTPS URL for phones (also unlocks mobile mic), or open a second browser tab locally with <span className="mono">{shareUrl}</span>.
        </div>
      )}

      {error && <div className="error-banner">{error}</div>}

      <div className="two-col">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
              Players ({room.players.length}/12) · <span style={{ color: '#6ee7b7', fontSize: '0.88rem' }}>{readyCount} Ready</span>
            </h2>
            {isHost && (
              <button
                type="button"
                className="btn-ghost"
                disabled={botCount >= 3 || room.players.length >= 12}
                onClick={onAddBot}
              >
                <Bot size={15} /> + Add AI Bot
              </button>
            )}
          </div>

          <div className="player-grid">
            {room.players.map((p) => (
              <div key={p.id} className="player-chip" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <PlayerAvatar avatar={p.avatar} color={p.color} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '0.92rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {p.name} {p.id === myId ? '(You)' : ''}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'flex', gap: 6, marginTop: 2, alignItems: 'center' }}>
                      {p.isHost && (
                        <span style={{ color: '#f4c66a', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Crown size={11} /> Host
                        </span>
                      )}
                      {p.isBot && <span style={{ color: '#7cc0ff' }}>AI Bot</span>}
                      {!p.isHost && !p.isBot && (
                        <span style={{ color: p.ready ? '#6ee7b7' : 'var(--muted)' }}>
                          {p.ready ? 'Ready' : 'Not Ready'}
                        </span>
                      )}
                      {!p.connected && !p.isBot && <span style={{ color: '#f58b98' }}>Reconnecting...</span>}
                    </div>
                  </div>
                </div>

                {isHost && p.id !== myId && (
                  <button
                    type="button"
                    aria-label={p.isBot ? `Remove ${p.name}` : `Kick ${p.name}`}
                    title={p.isBot ? 'Remove bot' : 'Kick player'}
                    onClick={() => (p.isBot ? onRemoveBot(p.id) : onKickPlayer(p.id))}
                    style={{ color: 'var(--muted)', padding: 4 }}
                  >
                    {p.isBot ? <Trash2 size={15} /> : <UserX size={15} />}
                  </button>
                )}
              </div>
            ))}
          </div>

          {room.players.length < 2 && (
            <p style={{ margin: 0, fontSize: '0.84rem', color: '#f4c66a' }}>
              Need at least 2 players—invite a friend, join from a second tab, or click <strong>+ Add AI Bot</strong>.
            </p>
          )}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Match Settings</h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 6 }}>
                Rounds
              </label>
              <select
                disabled={!isHost}
                value={room.settings.totalRounds}
                onChange={(e) => onUpdateSettings({ totalRounds: Number(e.target.value) })}
                style={{ width: '100%' }}
              >
                <option value={1}>1 Round (Quick)</option>
                <option value={3}>3 Rounds (Standard)</option>
                <option value={5}>5 Rounds (Marathon)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 6 }}>
                Time Per Half
              </label>
              <select
                disabled={!isHost}
                value={room.settings.halfDurationSec}
                onChange={(e) => onUpdateSettings({ halfDurationSec: Number(e.target.value) })}
                style={{ width: '100%' }}
              >
                <option value={30}>30s (Blitz)</option>
                <option value={45}>45s (Classic)</option>
                <option value={60}>60s (Extended)</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 6 }}>
              Prompt Pack
            </label>
            <select
              disabled={!isHost}
              value={room.settings.category}
              onChange={(e) => onUpdateSettings({ category: e.target.value })}
              style={{ width: '100%' }}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (topic.trim().length < 5) return;
              onAddCustomPrompt(topic.trim(), sideA.trim(), sideB.trim());
              setTopic('');
              setSideA('');
              setSideB('');
              setPromptAddedToast(true);
              setTimeout(() => setPromptAddedToast(false), 1800);
            }}
            style={{
              marginTop: 4,
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Add Custom Prompt</span>
              {room.customPromptsCount > 0 && (
                <span className="tag tag-gold">{room.customPromptsCount} queued</span>
              )}
            </div>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Scheduling a 9 AM Monday meeting with no agenda"
              maxLength={120}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                value={sideA}
                onChange={(e) => setSideA(e.target.value)}
                placeholder="Side A (optional)"
                maxLength={40}
              />
              <input
                value={sideB}
                onChange={(e) => setSideB(e.target.value)}
                placeholder="Side B (optional)"
                maxLength={40}
              />
            </div>
            <button type="submit" className="btn btn-secondary" disabled={topic.trim().length < 5}>
              <Plus size={16} /> {promptAddedToast ? 'Added to Queue' : 'Queue Custom Prompt'}
            </button>
          </form>
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          className="btn btn-primary"
          disabled={room.players.length < 2}
          onClick={onStartGame}
          style={{ padding: '15px 24px', fontSize: '1.02rem' }}
        >
          <Play size={18} /> Start Match ({room.players.length} Players)
        </button>
      ) : (
        <button
          type="button"
          className={`btn ${me?.ready ? 'btn-secondary' : 'btn-primary'}`}
          onClick={onToggleReady}
          style={{ padding: '15px 24px', fontSize: '1rem' }}
        >
          <CheckCircle2 size={18} />
          {me?.ready ? 'Ready! (Click to Unready)' : 'Ready Up'}
        </button>
      )}
    </div>
  );
}
