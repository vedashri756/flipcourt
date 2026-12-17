export const BOT_PROFILES = [
  { name: 'Counselor Aria', avatar: 'scale', color: '#e5a93c' },
  { name: 'Cross-Examiner Vance', avatar: 'compass', color: '#3b9eff' },
  { name: "Devil's Advocate", avatar: 'flame', color: '#e1495b' },
  { name: 'The Contrarian', avatar: 'zap', color: '#a78bfa' },
];

const HALF1_LINES_A = [
  (p) => `Let's be serious: "${p.sideA}" is the only functional rule if you want society to run smoothly.`,
  (p) => `Anyone arguing against "${p.sideA}" is confusing mild convenience with principle.`,
  (p) => `Look at the precedent here — "${p.sideA}" saves everyone time, money, and awkwardness.`,
  (p) => `Zero ambiguity on this docket: "${p.sideA}" is the grown-up position.`,
];

const HALF1_LINES_B = [
  (p) => `Hard disagree. "${p.sideB}" is basic decency, and pretending otherwise is wild.`,
  (p) => `People backing "${p.sideA}" have clearly never been on the receiving end of it. "${p.sideB}" all day.`,
  (p) => `For the record, "${p.sideB}" isn't even close — the burden of proof is entirely on the other side.`,
  (p) => `Motion to dismiss Side A immediately. "${p.sideB}" wins on common sense alone.`,
];

const HALF2_FLIP_LINES = [
  (p, newSideLabel) =>
    `Upon cross-examination of my own opening remarks, I'm reversing course: "${newSideLabel}" actually holds up far better.`,
  (p, newSideLabel) =>
    `Look, I'm big enough to admit Half 1 was pure performance. Under real scrutiny, "${newSideLabel}" is undeniable.`,
  (p, newSideLabel) =>
    `Let's reframe "${p.topic}" objectively: once you drop the ego, "${newSideLabel}" is clearly the stronger case.`,
  (p, newSideLabel) =>
    `Every point I made thirty seconds ago missed the real nuance. "${newSideLabel}" is the verdict here.`,
  (p, newSideLabel) =>
    `Honestly, playing devil's advocate just convinced me — "${newSideLabel}" makes complete sense.`,
];

export function generateBotLine(prompt, stance, half, messages = [], botId = null, maxChars = 220) {
  const sideLabel = stance === 'A' ? prompt.sideA : prompt.sideB;
  let line;

  if (half === 1) {
    const pool = stance === 'A' ? HALF1_LINES_A : HALF1_LINES_B;
    const fn = pool[Math.floor(Math.random() * pool.length)];
    line = fn(prompt);
  } else {
    // React directly to a peer's Half 1 argument when available
    const half1Targets = messages.filter(
      (m) => m.half === 1 && m.playerId !== botId && m.text.trim().length >= 10
    );
    if (half1Targets.length > 0 && Math.random() < 0.65) {
      const target = half1Targets[Math.floor(Math.random() * half1Targets.length)];
      const snippet = target.text.trim().slice(0, 48).replace(/"/g, "'");
      const ellipsis = target.text.trim().length > 48 ? '...' : '';
      line =
        maxChars <= 80
          ? `${target.playerName} said "${snippet}"—now "${sideLabel}" clears!`
          : `Hold on, ${target.playerName} literally argued "${snippet}${ellipsis}" earlier—looking at it now, "${sideLabel}" is way stronger.`;
    } else {
      const fn = HALF2_FLIP_LINES[Math.floor(Math.random() * HALF2_FLIP_LINES.length)];
      line = fn(prompt, sideLabel);
    }
  }

  return line.length > maxChars ? `${line.slice(0, Math.max(10, maxChars - 3))}...` : line;
}
