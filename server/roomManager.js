import crypto from 'node:crypto';
import { pickModifier, pickPrompt, ROUND_MODIFIERS } from './prompts.js';
import { BOT_PROFILES, generateBotLine } from './bots.js';

const AVATARS = ['scale', 'flame', 'zap', 'compass', 'shield', 'feather', 'target', 'crown', 'sparkles', 'mic'];
const COLORS = ['#e1495b', '#3b9eff', '#10b981', '#e5a93c', '#a78bfa', '#f97316', '#06b6d4'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeRoomCode(existing) {
  let code = '';
  do {
    code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (existing.has(code));
  return code;
}

export class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
  }

  createRoom({ hostSocketId, playerName, avatar, isPublic = true }) {
    const code = makeRoomCode(this.rooms);
    const room = {
      code,
      isPublic: Boolean(isPublic),
      phase: 'lobby', // lobby | picking | half1 | halftime | half2 | voting | verdict | podium
      phaseEndsAt: null,
      timer: null,
      botTimers: [],
      round: 0,
      usedPromptIds: new Set(),
      settings: {
        totalRounds: 3,
        halfDurationSec: 45,
        pickDurationSec: 15,
        voteDurationSec: 20,
        category: 'all',
      },
      customPromptQueue: [],
      currentPrompt: null,
      currentModifier: ROUND_MODIFIERS.standard,
      pinnedCitation: null,
      players: new Map(),
      messages: [],
      votes: new Map(), // voterId -> { bestFlipId, bestPointId }
      roundSummary: null,
      matchSuperlatives: [],
    };

    this.rooms.set(code, room);
    const player = this._createPlayer({
      id: hostSocketId,
      name: playerName,
      avatar,
      isHost: true,
      index: 0,
    });
    room.players.set(player.id, player);
    this.broadcastRoomsList();
    return { room, player };
  }

  joinRoom({ code, socketId, playerName, avatar }) {
    const normalized = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(normalized);
    if (!room) {
      return { error: `Room "${normalized}" not found. Check the 4-letter code.` };
    }

    // Reconnect check by same name if disconnected
    const trimmedName = String(playerName || '').trim().slice(0, 20) || 'Player';
    for (const [oldId, existing] of room.players.entries()) {
      if (!existing.isBot && !existing.connected && existing.name.toLowerCase() === trimmedName.toLowerCase()) {
        room.players.delete(oldId);
        existing.id = socketId;
        existing.connected = true;
        room.players.set(socketId, existing);
        this.broadcastRoomsList();
        return { room, player: existing, reconnected: true };
      }
    }

    if (room.players.size >= 12) {
      return { error: 'This room is full (12 players max).' };
    }

    const player = this._createPlayer({
      id: socketId,
      name: trimmedName,
      avatar,
      isHost: false,
      index: room.players.size,
    });
    room.players.set(player.id, player);
    this.broadcastRoomsList();
    return { room, player };
  }

  _createPlayer({ id, name, avatar, isHost, isBot = false, index = 0 }) {
    return {
      id,
      name: String(name || 'Player').trim().slice(0, 20) || 'Player',
      avatar: avatar || AVATARS[index % AVATARS.length],
      color: COLORS[index % COLORS.length],
      isHost,
      isBot,
      ready: isHost || isBot,
      connected: true,
      score: 0,
      citeUsed: false,
      stats: {
        bestFlips: 0,
        topRoasts: 0,
        reactionsReceived: 0,
        citesUsed: 0,
      },
      micEnabled: false,
      speaking: false,
      stance: null, // 'A' | 'B' | null
      initialStance: null,
      devilsAdvocate: false,
    };
  }

  addBot(code, requesterId) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Room not found.' };
    const host = room.players.get(requesterId);
    if (!host?.isHost) return { error: 'Only the host can add bots.' };
    if (room.phase !== 'lobby') return { error: 'Add bots while in the lobby.' };

    const existingBots = [...room.players.values()].filter((p) => p.isBot);
    if (existingBots.length >= 3 || room.players.size >= 12) {
      return { error: 'Max 3 bot debaters allowed.' };
    }

    const usedNames = new Set(existingBots.map((b) => b.name));
    const profile = BOT_PROFILES.find((b) => !usedNames.has(b.name)) || BOT_PROFILES[0];
    const botId = `bot-${crypto.randomUUID().slice(0, 8)}`;
    const bot = {
      ...this._createPlayer({
        id: botId,
        name: profile.name,
        avatar: profile.avatar,
        isHost: false,
        isBot: true,
        index: room.players.size,
      }),
      color: profile.color,
    };
    room.players.set(botId, bot);
    this.broadcastState(room);
    return { ok: true };
  }

  removeBot(code, requesterId, botId) {
    const room = this.rooms.get(code);
    if (!room) return;
    const host = room.players.get(requesterId);
    if (!host?.isHost || room.phase !== 'lobby') return;
    const target = room.players.get(botId);
    if (target?.isBot) {
      room.players.delete(botId);
      this.broadcastState(room);
    }
  }

  updateSettings(code, requesterId, partial) {
    const room = this.rooms.get(code);
    if (!room) return;
    const host = room.players.get(requesterId);
    if (!host?.isHost || room.phase !== 'lobby') return;

    if (typeof partial.totalRounds === 'number') {
      room.settings.totalRounds = Math.min(7, Math.max(1, partial.totalRounds));
    }
    if (typeof partial.halfDurationSec === 'number') {
      room.settings.halfDurationSec = Math.min(90, Math.max(20, partial.halfDurationSec));
    }
    if (typeof partial.category === 'string') {
      room.settings.category = partial.category;
    }
    if (typeof partial.isPublic === 'boolean') {
      room.isPublic = partial.isPublic;
    }
    this.broadcastState(room);
    this.broadcastRoomsList();
  }

  toggleReady(code, playerId) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'lobby') return;
    const player = room.players.get(playerId);
    if (!player || player.isHost) return;
    player.ready = !player.ready;
    this.broadcastState(room);
  }

  kickPlayer(code, requesterId, targetId) {
    const room = this.rooms.get(code);
    if (!room) return;
    const host = room.players.get(requesterId);
    if (!host?.isHost || requesterId === targetId) return;
    const target = room.players.get(targetId);
    if (!target) return;

    room.players.delete(targetId);
    if (!target.isBot) {
      this.io.to(targetId).emit('room:kicked', { reason: 'Removed by the room host.' });
      const targetSocket = this.io.sockets.sockets.get(targetId);
      targetSocket?.leave(code);
    }
    this.broadcastState(room);
    this.broadcastRoomsList();
  }

  leaveRoom(code, playerId) {
    const room = this.rooms.get(code);
    if (!room) return;
    const player = room.players.get(playerId);
    if (!player) return;

    room.players.delete(playerId);
    const socket = this.io.sockets.sockets.get(playerId);
    socket?.leave(code);

    if (player.isHost) {
      const nextHost = [...room.players.values()].find((p) => !p.isBot && p.connected);
      if (nextHost) {
        nextHost.isHost = true;
        nextHost.ready = true;
      }
    }

    const anyHuman = [...room.players.values()].some((p) => !p.isBot);
    if (!anyHuman) {
      this._clearTimers(room);
      this.rooms.delete(code);
    } else {
      this.broadcastState(room);
    }
    this.broadcastRoomsList();
  }

  addCustomPrompt(code, requesterId, { topic, sideA, sideB }) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Room not found.' };
    if (!room.players.has(requesterId)) return { error: 'Not in room.' };
    const cleanTopic = String(topic || '').trim().slice(0, 120);
    const cleanA = String(sideA || '').trim().slice(0, 40) || 'For It';
    const cleanB = String(sideB || '').trim().slice(0, 40) || 'Against It';
    if (cleanTopic.length < 5) return { error: 'Prompt must be at least 5 characters.' };

    room.customPromptQueue.push({
      id: `custom-${crypto.randomUUID().slice(0, 6)}`,
      category: 'custom',
      topic: cleanTopic,
      sideA: cleanA,
      sideB: cleanB,
      flipTwist: 'Convince the room you meant this the whole time',
      submittedBy: room.players.get(requesterId)?.name || 'Anonymous',
    });
    this.broadcastState(room);
    return { ok: true };
  }

  startGame(code, requesterId) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Room not found.' };
    const host = room.players.get(requesterId);
    if (!host?.isHost) return { error: 'Only the host can start the trial.' };
    if (room.players.size < 2) {
      return { error: 'Need at least 2 debaters! Add a Bot Debater or invite a friend.' };
    }

    room.round = 0;
    room.usedPromptIds.clear();
    room.matchSuperlatives = [];
    for (const p of room.players.values()) {
      p.score = 0;
      p.citeUsed = false;
      p.stats = { bestFlips: 0, topRoasts: 0, reactionsReceived: 0, citesUsed: 0 };
    }
    this._startNextRound(room);
    return { ok: true };
  }

  _startNextRound(room) {
    this._clearTimers(room);
    room.round += 1;
    room.messages = [];
    room.votes.clear();
    room.roundSummary = null;
    room.pinnedCitation = null;
    room.currentModifier = pickModifier(room.round);

    let prompt;
    if (room.customPromptQueue.length > 0) {
      prompt = room.customPromptQueue.shift();
    } else {
      prompt = pickPrompt(room.settings.category, room.usedPromptIds);
      room.usedPromptIds.add(prompt.id);
    }
    room.currentPrompt = prompt;

    for (const p of room.players.values()) {
      p.stance = null;
      p.initialStance = null;
      p.devilsAdvocate = false;
    }

    room.phase = 'picking';
    const ms = room.settings.pickDurationSec * 1000;
    room.phaseEndsAt = Date.now() + ms;
    this.broadcastState(room);
    this.broadcastRoomsList();

    // Bots pick a side quickly
    for (const p of room.players.values()) {
      if (p.isBot) {
        const delay = 1000 + Math.random() * 2500;
        room.botTimers.push(
          setTimeout(() => {
            if (room.phase !== 'picking') return;
            p.stance = Math.random() < 0.5 ? 'A' : 'B';
            this.broadcastState(room);
          }, delay)
        );
      }
    }

    room.timer = setTimeout(() => this._beginHalf1(room), ms);
  }

  pickStance(code, playerId, stance) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'picking') return;
    const player = room.players.get(playerId);
    if (!player) return;
    if (stance !== 'A' && stance !== 'B') return;

    player.stance = stance;
    this.broadcastState(room);

    // If all human players have picked and at least 2 total players have picked, shorten wait if all ready
    const allPicked = [...room.players.values()].every((p) => p.stance !== null);
    if (allPicked) {
      this._clearTimers(room);
      room.timer = setTimeout(() => this._beginHalf1(room), 600);
    }
  }

  _beginHalf1(room) {
    this._clearTimers(room);
    const players = [...room.players.values()];

    // Assign unassigned players to balance sides
    for (const p of players) {
      if (!p.stance) {
        const countA = players.filter((x) => x.stance === 'A').length;
        const countB = players.filter((x) => x.stance === 'B').length;
        p.stance = countA <= countB ? 'A' : 'B';
      }
    }

    // Ensure both sides have at least 1 player if >= 2 players
    const sideA = players.filter((p) => p.stance === 'A');
    const sideB = players.filter((p) => p.stance === 'B');
    if (players.length >= 2 && (sideA.length === 0 || sideB.length === 0)) {
      const overcrowded = sideA.length === 0 ? sideB : sideA;
      const targetStance = sideA.length === 0 ? 'A' : 'B';
      const moveCount = Math.max(1, Math.floor(overcrowded.length / 2));
      const shuffled = [...overcrowded].sort(() => Math.random() - 0.5);
      for (let i = 0; i < moveCount; i++) {
        shuffled[i].stance = targetStance;
        shuffled[i].devilsAdvocate = true;
      }
    }

    for (const p of players) {
      p.initialStance = p.stance;
    }

    room.phase = 'half1';
    const halfSec = room.currentModifier?.halfSecOverride ?? room.settings.halfDurationSec;
    const ms = halfSec * 1000;
    room.phaseEndsAt = Date.now() + ms;
    this.broadcastState(room);

    this._scheduleBotArguments(room, 1);
    room.timer = setTimeout(() => this._beginHalftime(room), ms);
  }

  _beginHalftime(room) {
    this._clearTimers(room);
    room.phase = 'halftime';
    const ms = 5000;
    room.phaseEndsAt = Date.now() + ms;

    // Flip every active player's stance!
    for (const p of room.players.values()) {
      if (p.stance === 'A' || p.stance === 'B') {
        p.stance = p.stance === 'A' ? 'B' : 'A';
      }
    }

    this.broadcastState(room);
    room.timer = setTimeout(() => this._beginHalf2(room), ms);
  }

  _beginHalf2(room) {
    this._clearTimers(room);
    room.phase = 'half2';
    const halfSec = room.currentModifier?.halfSecOverride ?? room.settings.halfDurationSec;
    const ms = halfSec * 1000;
    room.phaseEndsAt = Date.now() + ms;
    this.broadcastState(room);

    this._scheduleBotArguments(room, 2);
    room.timer = setTimeout(() => this._beginVoting(room), ms);
  }

  _scheduleBotArguments(room, half) {
    const bots = [...room.players.values()].filter((p) => p.isBot);
    const maxChars = room.currentModifier?.maxChars ?? 220;
    for (const bot of bots) {
      const firstDelay = 2200 + Math.random() * 4800;
      const secondDelay = 11000 + Math.random() * 9000;

      for (const delay of [firstDelay, secondDelay]) {
        room.botTimers.push(
          setTimeout(() => {
            if (room.phase !== (half === 1 ? 'half1' : 'half2')) return;
            this._pushMessage(room, {
              player: bot,
              text: generateBotLine(room.currentPrompt, bot.stance, half, room.messages, bot.id, maxChars),
              source: 'text',
              half,
            });
          }, delay)
        );
      }
    }
  }

  postArgument(code, playerId, { text, source = 'text' }) {
    const room = this.rooms.get(code);
    if (!room) return;
    if (room.phase !== 'half1' && room.phase !== 'half2') return;
    const player = room.players.get(playerId);
    if (!player || !player.stance) return;

    const maxChars = room.currentModifier?.maxChars ?? 220;
    const clean = String(text || '').trim().slice(0, maxChars);
    if (!clean) return;

    this._pushMessage(room, {
      player,
      text: clean,
      source: source === 'voice-caption' ? 'voice-caption' : 'text',
      half: room.phase === 'half1' ? 1 : 2,
    });
  }

  citeRecord(code, playerId, { messageId }) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'half2') return { error: 'You can only cite the record in Half 2.' };
    const player = room.players.get(playerId);
    if (!player || !player.stance) return { error: 'Spectators cannot cite.' };
    if (player.citeUsed) return { error: 'You already used your Cite the Record card this match.' };

    const msg = room.messages.find((m) => m.id === messageId && m.half === 1);
    if (!msg || msg.playerId === playerId) return { error: 'Pick a Half 1 statement from another player.' };

    player.citeUsed = true;
    player.stats.citesUsed += 1;
    player.score += 15;
    room.pinnedCitation = {
      id: msg.id,
      byId: player.id,
      byName: player.name,
      targetId: msg.playerId,
      targetName: msg.playerName,
      text: msg.text,
      timestamp: Date.now(),
    };
    this.broadcastState(room);
    this.io.to(room.code).emit('room:cited', room.pinnedCitation);
    return { ok: true };
  }

  _pushMessage(room, { player, text, source, half }) {
    const msg = {
      id: crypto.randomUUID().slice(0, 8),
      playerId: player.id,
      playerName: player.name,
      avatar: player.avatar,
      color: player.color,
      stance: player.stance,
      half,
      text,
      source,
      reactions: { fire: [], cap: [], gavel: [], skull: [] },
      timestamp: Date.now(),
    };
    room.messages.push(msg);
    this.broadcastState(room);
  }

  toggleReaction(code, playerId, { messageId, emoji }) {
    const room = this.rooms.get(code);
    if (!room) return;
    if (!['half1', 'half2', 'voting'].includes(room.phase)) return;
    if (!room.players.has(playerId)) return;

    const msg = room.messages.find((m) => m.id === messageId);
    if (!msg || !msg.reactions[emoji]) return;

    const list = msg.reactions[emoji];
    const idx = list.indexOf(playerId);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(playerId);
    }
    this.broadcastState(room);
  }

  _beginVoting(room) {
    this._clearTimers(room);
    room.phase = 'voting';
    const ms = room.settings.voteDurationSec * 1000;
    room.phaseEndsAt = Date.now() + ms;
    room.votes.clear();
    this.broadcastState(room);

    // Bots cast votes automatically
    const allPlayers = [...room.players.values()];
    for (const bot of allPlayers.filter((p) => p.isBot)) {
      const others = allPlayers.filter((p) => p.id !== bot.id);
      if (others.length === 0) continue;
      room.botTimers.push(
        setTimeout(() => {
          if (room.phase !== 'voting') return;
          const flipPick = others[Math.floor(Math.random() * others.length)].id;
          const pointPick = others[Math.floor(Math.random() * others.length)].id;
          room.votes.set(bot.id, { bestFlipId: flipPick, bestPointId: pointPick });
          this.broadcastState(room);
        }, 2000 + Math.random() * 4000)
      );
    }

    room.timer = setTimeout(() => this._finalizeRound(room), ms);
  }

  castVote(code, playerId, { bestFlipId, bestPointId }) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'voting') return;
    if (!room.players.has(playerId)) return;

    const validFlip = room.players.has(bestFlipId) && bestFlipId !== playerId ? bestFlipId : null;
    const validPoint = room.players.has(bestPointId) && bestPointId !== playerId ? bestPointId : null;
    if (!validFlip && !validPoint) return;

    room.votes.set(playerId, { bestFlipId: validFlip, bestPointId: validPoint });
    this.broadcastState(room);

    // Early advance if every connected human + bot has voted
    const eligible = [...room.players.values()].filter((p) => p.connected);
    if (eligible.length > 1 && eligible.every((p) => room.votes.has(p.id))) {
      this._clearTimers(room);
      room.timer = setTimeout(() => this._finalizeRound(room), 700);
    }
  }

  _finalizeRound(room) {
    this._clearTimers(room);
    const flipVotes = new Map();
    const pointVotes = new Map();
    const roundPoints = new Map();

    for (const p of room.players.values()) {
      flipVotes.set(p.id, 0);
      pointVotes.set(p.id, 0);
      roundPoints.set(p.id, 0);
    }

    for (const v of room.votes.values()) {
      if (v.bestFlipId && flipVotes.has(v.bestFlipId)) {
        flipVotes.set(v.bestFlipId, flipVotes.get(v.bestFlipId) + 1);
        roundPoints.set(v.bestFlipId, roundPoints.get(v.bestFlipId) + 60);
      }
      if (v.bestPointId && pointVotes.has(v.bestPointId)) {
        pointVotes.set(v.bestPointId, pointVotes.get(v.bestPointId) + 1);
        roundPoints.set(v.bestPointId, roundPoints.get(v.bestPointId) + 40);
      }
    }

    // Reaction hype bonus (10 pts per reaction received, max 80 per round)
    const hypeCount = new Map();
    for (const msg of room.messages) {
      const totalReacts = Object.values(msg.reactions).reduce((acc, arr) => acc + arr.length, 0);
      hypeCount.set(msg.playerId, (hypeCount.get(msg.playerId) || 0) + totalReacts);
    }
    for (const [pid, count] of hypeCount.entries()) {
      if (roundPoints.has(pid)) {
        roundPoints.set(pid, roundPoints.get(pid) + Math.min(80, count * 10));
        const p = room.players.get(pid);
        if (p) p.stats.reactionsReceived += count;
      }
    }

    const flipBonus = room.currentModifier?.flipBonus ?? 100;
    const multiplier = room.currentModifier?.pointMultiplier ?? 1;

    // Determine winners
    let topFlipWinnerId = null;
    let maxFlipVotes = 0;
    for (const [pid, count] of flipVotes.entries()) {
      if (count > maxFlipVotes) {
        maxFlipVotes = count;
        topFlipWinnerId = pid;
      }
    }
    if (topFlipWinnerId) {
      roundPoints.set(topFlipWinnerId, roundPoints.get(topFlipWinnerId) + flipBonus);
      const winner = room.players.get(topFlipWinnerId);
      if (winner) winner.stats.bestFlips += 1;
    }

    let topPointWinnerId = null;
    let maxPointVotes = 0;
    for (const [pid, count] of pointVotes.entries()) {
      if (count > maxPointVotes) {
        maxPointVotes = count;
        topPointWinnerId = pid;
      }
    }
    if (topPointWinnerId) {
      roundPoints.set(topPointWinnerId, roundPoints.get(topPointWinnerId) + 75);
      const winner = room.players.get(topPointWinnerId);
      if (winner) winner.stats.topRoasts += 1;
    }

    // Apply modifier multiplier and add to score
    for (const [pid, pts] of roundPoints.entries()) {
      const finalPts = Math.round(pts * multiplier);
      roundPoints.set(pid, finalPts);
      const player = room.players.get(pid);
      if (player) player.score += finalPts;
    }

    // Build Before & After quote showcase for top flip winner (or first player with both halves)
    const spotlightId =
      topFlipWinnerId ||
      [...room.players.values()].find(
        (p) =>
          room.messages.some((m) => m.playerId === p.id && m.half === 1) &&
          room.messages.some((m) => m.playerId === p.id && m.half === 2)
      )?.id ||
      null;

    let spotlight = null;
    if (spotlightId) {
      const sp = room.players.get(spotlightId);
      const h1 = room.messages.find((m) => m.playerId === spotlightId && m.half === 1);
      const h2 = room.messages.find((m) => m.playerId === spotlightId && m.half === 2);
      if (sp) {
        spotlight = {
          playerId: sp.id,
          name: sp.name,
          avatar: sp.avatar,
          half1Quote: h1?.text || '(Spoke live via mic)',
          half2Quote: h2?.text || '(Spoke live via mic)',
          initialStance: sp.initialStance,
        };
      }
    }

    room.roundSummary = {
      topFlipWinnerId,
      topPointWinnerId,
      roundPoints: Object.fromEntries(roundPoints),
      flipVotes: Object.fromEntries(flipVotes),
      pointVotes: Object.fromEntries(pointVotes),
      spotlight,
    };

    room.phase = 'verdict';
    room.phaseEndsAt = null;
    this.broadcastState(room);
  }

  advanceFromVerdict(code, requesterId) {
    const room = this.rooms.get(code);
    if (!room) return;
    const host = room.players.get(requesterId);
    if (!host?.isHost) return;

    if (room.phase === 'verdict') {
      if (room.round >= room.settings.totalRounds) {
        room.phase = 'podium';
        room.matchSuperlatives = this._computeSuperlatives(room);
        this.broadcastState(room);
      } else {
        this._startNextRound(room);
      }
    } else if (room.phase === 'podium') {
      room.phase = 'lobby';
      room.round = 0;
      room.currentPrompt = null;
      room.currentModifier = ROUND_MODIFIERS.standard;
      room.pinnedCitation = null;
      room.messages = [];
      room.roundSummary = null;
      room.matchSuperlatives = [];
      for (const p of room.players.values()) {
        p.ready = p.isHost || p.isBot;
      }
      this.broadcastState(room);
      this.broadcastRoomsList();
    }
  }

  _computeSuperlatives(room) {
    const players = [...room.players.values()];
    if (players.length === 0) return [];
    const awards = [];

    const topFlipper = [...players].sort((a, b) => b.stats.bestFlips - a.stats.bestFlips)[0];
    if (topFlipper && topFlipper.stats.bestFlips > 0) {
      awards.push({
        title: 'Most Shameless Flip',
        playerId: topFlipper.id,
        playerName: topFlipper.name,
        avatar: topFlipper.avatar,
        color: topFlipper.color,
        detail: `${topFlipper.stats.bestFlips} Best Flip award${topFlipper.stats.bestFlips > 1 ? 's' : ''}`,
      });
    }

    const crowdFav = [...players].sort((a, b) => b.stats.reactionsReceived - a.stats.reactionsReceived)[0];
    if (crowdFav && crowdFav.stats.reactionsReceived > 0) {
      awards.push({
        title: 'Crowd Favorite',
        playerId: crowdFav.id,
        playerName: crowdFav.name,
        avatar: crowdFav.avatar,
        color: crowdFav.color,
        detail: `${crowdFav.stats.reactionsReceived} reactions earned`,
      });
    }

    const sharpest = [...players].sort((a, b) => b.stats.topRoasts - a.stats.topRoasts)[0];
    if (sharpest && sharpest.stats.topRoasts > 0) {
      awards.push({
        title: 'Razor Tongue',
        playerId: sharpest.id,
        playerName: sharpest.name,
        avatar: sharpest.avatar,
        color: sharpest.color,
        detail: `${sharpest.stats.topRoasts} Sharpest Point win${sharpest.stats.topRoasts > 1 ? 's' : ''}`,
      });
    }

    const citer = [...players].sort((a, b) => b.stats.citesUsed - a.stats.citesUsed)[0];
    if (citer && citer.stats.citesUsed > 0) {
      awards.push({
        title: 'Receipt Keeper',
        playerId: citer.id,
        playerName: citer.name,
        avatar: citer.avatar,
        color: citer.color,
        detail: 'Called out Half 1 hypocrisy',
      });
    }

    return awards;
  }

  rematch(code, requesterId) {
    const room = this.rooms.get(code);
    if (!room) return;
    const host = room.players.get(requesterId);
    if (!host?.isHost || room.phase !== 'podium') return;
    this.startGame(code, requesterId);
  }

  skipPhase(code, requesterId) {
    const room = this.rooms.get(code);
    if (!room) return;
    const host = room.players.get(requesterId);
    if (!host?.isHost) return;

    if (room.phase === 'picking') this._beginHalf1(room);
    else if (room.phase === 'half1') this._beginHalftime(room);
    else if (room.phase === 'half2') this._beginVoting(room);
    else if (room.phase === 'voting') this._finalizeRound(room);
  }

  setVoiceState(code, playerId, { micEnabled, speaking }) {
    const room = this.rooms.get(code);
    if (!room) return;
    const player = room.players.get(playerId);
    if (!player) return;
    if (typeof micEnabled === 'boolean') player.micEnabled = micEnabled;
    if (typeof speaking === 'boolean') player.speaking = speaking;
    this.broadcastState(room);
  }

  handleDisconnect(socketId) {
    for (const [code, room] of this.rooms.entries()) {
      const player = room.players.get(socketId);
      if (!player) continue;

      player.connected = false;
      player.micEnabled = false;
      player.speaking = false;

      // Reassign host if needed
      if (player.isHost) {
        player.isHost = false;
        const nextHost = [...room.players.values()].find((p) => !p.isBot && p.connected);
        if (nextHost) nextHost.isHost = true;
      }

      const anyHumanConnected = [...room.players.values()].some((p) => !p.isBot && p.connected);
      if (!anyHumanConnected) {
        // Keep room alive for 2 minutes in case of quick refresh, then clean up
        setTimeout(() => {
          const current = this.rooms.get(code);
          if (!current) return;
          const stillEmpty = ![...current.players.values()].some((p) => !p.isBot && p.connected);
          if (stillEmpty) {
            this._clearTimers(current);
            this.rooms.delete(code);
          }
        }, 120000);
      }

      this.broadcastState(room);
      this.broadcastRoomsList();
      break;
    }
  }

  _clearTimers(room) {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
    for (const t of room.botTimers) {
      clearTimeout(t);
    }
    room.botTimers = [];
  }

  serializeRoom(room) {
    return {
      code: room.code,
      isPublic: room.isPublic,
      phase: room.phase,
      phaseEndsAt: room.phaseEndsAt,
      serverNow: Date.now(),
      round: room.round,
      settings: room.settings,
      customPromptsCount: room.customPromptQueue.length,
      currentPrompt: room.currentPrompt,
      currentModifier: room.currentModifier,
      pinnedCitation: room.pinnedCitation,
      players: [...room.players.values()],
      messages: room.messages,
      votedPlayerIds: [...room.votes.keys()],
      roundSummary: room.roundSummary,
      matchSuperlatives: room.matchSuperlatives,
    };
  }

  getPublicRooms() {
    const list = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic) continue;
      const host = [...room.players.values()].find((p) => p.isHost);
      const humans = [...room.players.values()].filter((p) => !p.isBot && p.connected).length;
      if (humans === 0) continue;
      list.push({
        code: room.code,
        hostName: host?.name || 'Host',
        playerCount: room.players.size,
        maxPlayers: 12,
        phase: room.phase,
        round: room.round,
        totalRounds: room.settings.totalRounds,
        category: room.settings.category,
      });
    }
    return list;
  }

  broadcastRoomsList() {
    this.io.emit('rooms:list', this.getPublicRooms());
  }

  broadcastState(room) {
    this.io.to(room.code).emit('room:state', this.serializeRoom(room));
  }
}
