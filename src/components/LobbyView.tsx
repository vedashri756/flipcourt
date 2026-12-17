import { useState } from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Globe,
  Lock,
  LogOut,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  Users,
  UserX,
} from 'lucide-react';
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

type LobbyTab = 'players' | 'rules' | 'custom';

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
  const [tab, setTab] = useState<LobbyTab>('players');
  const [copied, setCopied] = useState(false);
  const [topic, setTopic] = useState('');
  const [sideA, setSideA] = useState('');
  const [sideB, setSideB] = useState('');
  const [promptAddedToast, setPromptAddedToast] = useState(false);

  const me = room.players.find((p) => p.id === myId);
  const isHost = Boolean(me?.isHost);
  const botCount = room.players.filter((p) => p.isBot).length;
  const readyCount = room.players.filter((p) => p.ready).length;

  const shareUrl = `${window.location.origin}/?room=${room.code}`;
  void lanIps;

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
    <>
      <main className="app-stage" style={{ overflow: 'hidden' }}>
        {/* Compact Room Code Header */}
        <div className="room-code-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                Room Code
              </div>
              <div className="room-code-text mono">{room.code}</div>
            </div>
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
                {room.isPublic ? 'Public' : 'Private'}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn-ghost" onClick={() => copyLink(shareUrl)}>
              {copied ? <Check size={15} color="#10b981" /> : <Copy size={15} />}
              <span>{copied ? 'Copied' : 'Invite'}</span>
            </button>
            <button type="button" className="btn-ghost" onClick={onLeaveRoom} title="Leave room">
              <LogOut size={15} />
            </button>
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        {/* Single-Page Segmented Switcher */}
        <div className="seg-bar">
          <button
            type="button"
            className={`seg-btn ${tab === 'players' ? 'active' : ''}`}
            onClick={() => setTab('players')}
          >
            <Users size={14} /> Players ({room.players.length})
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'rules' ? 'active' : ''}`}
            onClick={() => setTab('rules')}
          >
            <SlidersHorizontal size={14} /> Rules
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'custom' ? 'active' : ''}`}
            onClick={() => setTab('custom')}
          >
            <Plus size={14} /> Custom {room.customPromptsCount > 0 ? `(${room.customPromptsCount})` : ''}
          </button>
        </div>

        {/* Tab 1: Players */}
        {tab === 'players' && (
          <div className="card scroll-region">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <span style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                <strong style={{ color: '#6ee7b7' }}>{readyCount}/{room.players.length}</strong> ready
              </span>
              {isHost && (
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={botCount >= 3 || room.players.length >= 12}
                  onClick={onAddBot}
                >
                  <Bot size={14} /> + Add AI Bot
                </button>
              )}
            </div>

            <div className="player-grid">
              {room.players.map((p) => (
                <div key={p.id} className="player-chip" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <PlayerAvatar avatar={p.avatar} color={p.color} size={32} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.9rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {p.name} {p.id === myId ? '(You)' : ''}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--muted)', display: 'flex', gap: 6, marginTop: 1 }}>
                        {p.isHost && (
                          <span style={{ color: '#f4c66a', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Crown size={11} /> Host
                          </span>
                        )}
                        {p.isBot && <span style={{ color: '#7cc0ff' }}>AI Bot</span>}
                        {!p.isHost && !p.isBot && (
                          <span style={{ color: p.ready ? '#6ee7b7' : 'var(--muted)' }}>
                            {p.ready ? 'Ready' : 'Waiting'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isHost && p.id !== myId && (
                    <button
                      type="button"
                      aria-label={p.isBot ? `Remove ${p.name}` : `Kick ${p.name}`}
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
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#f4c66a' }}>
                Add at least 1 friend or tap <strong>+ Add AI Bot</strong> to start solo!
              </p>
            )}
          </div>
        )}

        {/* Tab 2: Match Rules */}
        {tab === 'rules' && (
          <div className="card scroll-region">
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 6 }}>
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
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 6 }}>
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

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 6 }}>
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

            {!isHost && (
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--muted)' }}>
                Only the room host can adjust match rules.
              </p>
            )}
          </div>
        )}

        {/* Tab 3: Custom Prompt */}
        {tab === 'custom' && (
          <form
            className="card scroll-region"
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
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>Queue Custom Dilemma</span>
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
            <input
              value={sideA}
              onChange={(e) => setSideA(e.target.value)}
              placeholder="Side A label (optional)"
              maxLength={40}
            />
            <input
              value={sideB}
              onChange={(e) => setSideB(e.target.value)}
              placeholder="Side B label (optional)"
              maxLength={40}
            />
            <button type="submit" className="btn btn-secondary" disabled={topic.trim().length < 5}>
              <Plus size={16} /> {promptAddedToast ? 'Added to Queue!' : 'Add to Match Queue'}
            </button>
          </form>
        )}
      </main>

      {/* Pinned Bottom Action Button */}
      <div className="bottom-action-dock">
        <div className="bottom-action-inner">
          {isHost ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={room.players.length < 2}
              onClick={onStartGame}
              style={{ width: '100%', padding: '14px 20px', fontSize: '1rem' }}
            >
              <Play size={18} /> Start Match ({room.players.length} Players)
            </button>
          ) : (
            <button
              type="button"
              className={`btn ${me?.ready ? 'btn-secondary' : 'btn-primary'}`}
              onClick={onToggleReady}
              style={{ width: '100%', padding: '14px 20px', fontSize: '1rem' }}
            >
              <CheckCircle2 size={18} />
              {me?.ready ? 'Ready! (Tap to Unready)' : 'Ready Up'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
