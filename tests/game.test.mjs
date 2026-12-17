import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

const PORT = '3094';
const BASE_URL = `http://127.0.0.1:${PORT}`;

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function startTestServer() {
  const srv = spawn(process.execPath, ['server/index.js'], {
    env: { ...process.env, PORT },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Server start timed out')), 10000);
    srv.stdout.on('data', (d) => {
      if (d.toString().includes('listening')) {
        clearTimeout(t);
        resolve();
      }
    });
    srv.stderr.on('data', (d) => process.stderr.write(d));
  });
  return srv;
}

test('FlipCourt full multiplayer match, Cite the Record, superlatives, and platform controls', async () => {
  const srv = await startTestServer();
  const c1 = io(BASE_URL);
  const c2 = io(BASE_URL);
  const c3 = io(BASE_URL);

  try {
    await Promise.all([
      new Promise((r) => c1.on('connect', r)),
      new Promise((r) => c2.on('connect', r)),
      new Promise((r) => c3.on('connect', r)),
    ]);

    const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(typeof health.uptimeSec, 'number');

    let state1;
    let roomsSeen = [];
    let typingSeen = null;
    let citedSeen = null;
    let kickedReason = null;

    c1.on('room:state', (s) => { state1 = s; });
    c3.on('rooms:list', (list) => { roomsSeen = list; });
    c3.on('room:typing', (t) => { typingSeen = t; });
    c1.on('room:cited', (c) => { citedSeen = c; });
    c2.on('room:kicked', (d) => { kickedReason = d.reason; });

    // Create public room
    const created = await new Promise((r) =>
      c1.emit('room:create', { playerName: 'Elena', avatar: 'scale', isPublic: true }, r)
    );
    assert.equal(created.ok, true);
    const code = created.code;
    await wait(120);
    assert.ok(roomsSeen.some((r) => r.code === code));

    // Join, ready, kick
    await new Promise((r) => c2.emit('room:join', { code, playerName: 'Guest', avatar: 'flame' }, r));
    c2.emit('room:ready', { code });
    await wait(120);
    const guest = state1.players.find((p) => p.name === 'Guest');
    assert.equal(guest.ready, true);

    c1.emit('room:kick', { code, targetId: guest.id });
    await wait(120);
    assert.ok(kickedReason);
    assert.equal(state1.players.some((p) => p.id === guest.id), false);

    // Join c3 + add AI bot, 1 round match
    await new Promise((r) => c3.emit('room:join', { code, playerName: 'Marcus', avatar: 'compass' }, r));
    const botRes = await new Promise((r) => c1.emit('room:addBot', { code }, r));
    assert.equal(botRes.ok, true);
    c1.emit('room:settings', { code, settings: { totalRounds: 1 } });

    const startRes = await new Promise((r) => c1.emit('game:start', { code }, r));
    assert.equal(startRes.ok, true);
    await wait(120);
    assert.equal(state1.phase, 'picking');

    c1.emit('game:pickStance', { code, stance: 'A' });
    c3.emit('game:pickStance', { code, stance: 'B' });
    await wait(200);
    if (state1.phase === 'picking') c1.emit('game:skip', { code });
    await wait(150);
    assert.equal(state1.phase, 'half1');

    // Typing + Half 1 arguments + reaction
    c1.emit('game:typing', { code, stance: 'A' });
    c1.emit('game:argument', { code, text: 'Splitting evenly keeps dinners civil.', source: 'text' });
    await wait(150);
    assert.equal(typingSeen?.playerName, 'Elena');
    const h1Msg = state1.messages.find((m) => m.playerName === 'Elena' && m.half === 1);
    assert.ok(h1Msg);
    c3.emit('game:react', { code, messageId: h1Msg.id, emoji: 'fire' });

    // Halftime flip
    const beforeStances = Object.fromEntries(state1.players.map((p) => [p.id, p.stance]));
    c1.emit('game:skip', { code });
    await wait(150);
    assert.equal(state1.phase, 'halftime');
    for (const p of state1.players) {
      assert.notEqual(p.stance, beforeStances[p.id]);
    }

    // Wait for automatic transition to half2
    await wait(5200);
    assert.equal(state1.phase, 'half2');

    // Marcus cites Elena's Half 1 message
    const citeRes = await new Promise((r) => c3.emit('game:cite', { code, messageId: h1Msg.id }, r));
    assert.equal(citeRes.ok, true);
    await wait(120);
    assert.equal(citedSeen?.targetName, 'Elena');
    assert.equal(state1.pinnedCitation?.id, h1Msg.id);

    c1.emit('game:argument', { code, text: 'Actually itemizing prevents resentment.', source: 'text' });
    c1.emit('game:skip', { code }); // -> voting
    await wait(150);
    assert.equal(state1.phase, 'voting');

    const elenaId = state1.players.find((p) => p.name === 'Elena').id;
    const marcusId = state1.players.find((p) => p.name === 'Marcus').id;
    c1.emit('game:vote', { code, bestFlipId: marcusId, bestPointId: marcusId });
    c3.emit('game:vote', { code, bestFlipId: elenaId, bestPointId: elenaId });
    await wait(150);
    if (state1.phase === 'voting') c1.emit('game:skip', { code });
    await wait(150);
    assert.equal(state1.phase, 'verdict');

    // Podium + superlatives + rematch
    c1.emit('game:next', { code });
    await wait(150);
    assert.equal(state1.phase, 'podium');
    assert.ok(state1.matchSuperlatives.length >= 1);

    c1.emit('game:rematch', { code });
    await wait(150);
    assert.equal(state1.phase, 'picking');
    assert.equal(state1.round, 1);

    // Clean leave
    c1.emit('room:leave', { code });
    c3.emit('room:leave', { code });
    await wait(150);
    assert.equal(roomsSeen.some((r) => r.code === code), false);
  } finally {
    c1.disconnect();
    c2.disconnect();
    c3.disconnect();
    srv.kill();
  }
});
