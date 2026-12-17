export const PROMPTS = [
  {
    id: 'bill-split',
    category: 'social',
    topic: 'Splitting a dinner bill evenly when one friend ordered steak & 3 cocktails',
    sideA: 'Split Evenly (Keep the Peace)',
    sideB: 'Itemize Every Penny',
    flipTwist: "Start your next point with 'Okay, hear me out...'",
  },
  {
    id: 'airplane-recline',
    category: 'social',
    topic: 'Reclining your airplane seat all the way back on a 2-hour daytime flight',
    sideA: 'I Paid for the Recline',
    sideB: 'Certified Sky Menace',
    flipTwist: 'Admit one flaw in your old Half 1 argument',
  },
  {
    id: 'voice-notes',
    category: 'social',
    topic: 'Sending a 4-minute voice note instead of a 2-line text',
    sideA: 'Cozy Mini-Podcast',
    sideB: 'Hostage Situation',
    flipTwist: 'Use dramatic courtroom language ("Your Honor...")',
  },
  {
    id: 'reply-k',
    category: 'social',
    topic: 'Replying with just "K." to a 3-paragraph emotional text',
    sideA: 'Efficient & Unbothered',
    sideB: 'Psychological Warfare',
    flipTwist: 'Defend it like a tired lawyer',
  },
  {
    id: 'read-receipts',
    category: 'social',
    topic: 'Keeping Read Receipts turned ON in 2026',
    sideA: 'Honest & Fearless',
    sideB: 'Unhinged Power Move',
    flipTwist: 'Blame society for your new stance',
  },
  {
    id: 'pineapple-pizza',
    category: 'food',
    topic: 'Pineapple on pizza',
    sideA: 'Sweet & Savory Genius',
    sideB: 'Crime Against Italy',
    flipTwist: 'Compare it to another iconic food combo',
  },
  {
    id: 'double-dip',
    category: 'food',
    topic: 'Double-dipping a chip at a party if you flip the chip around first',
    sideA: 'Flawless Legal Loophole',
    sideB: 'Direct Biohazard',
    flipTwist: 'Appeal directly to the jury’s hygiene standards',
  },
  {
    id: 'cereal-milk',
    category: 'food',
    topic: 'Pouring milk into the bowl BEFORE the cereal',
    sideA: 'Maximum Crunch Strategy',
    sideB: 'Immediate Watchlist',
    flipTwist: 'Pretend you were raised doing this',
  },
  {
    id: 'fries-steal',
    category: 'food',
    topic: 'Saying "I’m not hungry" then eating 40% of your friend’s fries',
    sideA: 'Sharing Is Caring',
    sideB: 'Grand Theft Potato',
    flipTwist: 'Call it a "fry tax"',
  },
  {
    id: 'cold-pizza',
    category: 'food',
    topic: 'Eating leftover pizza straight from the fridge without reheating',
    sideA: 'Superior Morning Texture',
    sideB: 'Raccoon Behavior',
    flipTwist: 'Speak like a Michelin food critic',
  },
  {
    id: 'spoiler-window',
    category: 'petty',
    topic: 'Spoiling a movie online 48 hours after it comes out',
    sideA: 'Your Fault for Logging On',
    sideB: 'Needs a 2-Week Embargo',
    flipTwist: 'Drop a fake spoiler analogy',
  },
  {
    id: 'gym-tripod',
    category: 'petty',
    topic: 'Setting up a phone tripod in a crowded gym',
    sideA: 'Form Check & Hustle',
    sideB: 'Main Character Syndrome',
    flipTwist: 'Defend the tripod like it has feelings',
  },
  {
    id: 'speakerphone-public',
    category: 'petty',
    topic: 'Taking a FaceTime or speakerphone call in a coffee shop',
    sideA: 'Public Space, Public Noise',
    sideB: 'Revoke Headphones Privileges',
    flipTwist: 'Claim it builds community',
  },
  {
    id: 'group-project',
    category: 'petty',
    topic: 'Putting your name on a group project slide deck when you only fixed the fonts',
    sideA: 'Visual Direction Matters',
    sideB: 'Daylight Robbery',
    flipTwist: 'Call font selection "UX leadership"',
  },
  {
    id: 'leaving-dishes',
    category: 'petty',
    topic: 'Leaving a pan in the sink "to soak" for 3 consecutive days',
    sideA: 'Science Takes Time',
    sideB: 'Weaponized Procrastination',
    flipTwist: 'Invent a fake cleaning chemistry rule',
  },
  {
    id: 'hotdog-sandwich',
    category: 'chaos',
    topic: 'A hot dog is legally a sandwich',
    sideA: 'Meat Between Bread = Sandwich',
    sideB: 'It’s a Taco at Best',
    flipTwist: 'Bring cereal or soup into this',
  },
  {
    id: 'socks-bed',
    category: 'chaos',
    topic: 'Sleeping with socks ON every single night',
    sideA: 'Cozy Circulation Perfection',
    sideB: 'Pure Villain Energy',
    flipTwist: 'Make it sound deeply scientific',
  },
  {
    id: 'clapping-plane',
    category: 'chaos',
    topic: 'Clapping when the airplane lands',
    sideA: 'Respect the Sky Wizards',
    sideB: 'Secondhand Embarrassment',
    flipTwist: 'Compare the pilot to a DJ',
  },
  {
    id: 'pets-clothes',
    category: 'chaos',
    topic: 'Dressing dogs up in full human outfits with tiny shoes',
    sideA: 'High Fashion Icons',
    sideB: 'Unpaid Modeling Labor',
    flipTwist: 'Speak on behalf of the dog',
  },
  {
    id: 'ai-excuses',
    category: 'chaos',
    topic: 'Using an AI chatbot to write an apology text to your best friend',
    sideA: 'Polished Emotional Clarity',
    sideB: 'Friendship Voided',
    flipTwist: 'Insist grammar = sincerity',
  },
];

export const CATEGORIES = [
  { id: 'all', label: 'All Cases' },
  { id: 'social', label: 'Social Etiquette' },
  { id: 'food', label: 'Food Crimes' },
  { id: 'petty', label: 'Petty Dilemmas' },
  { id: 'chaos', label: 'Chaos Mode' },
];

export const ROUND_MODIFIERS = {
  standard: {
    id: 'standard',
    label: 'Classic Rules',
    description: 'Standard timers and scoring.',
    maxChars: 220,
    halfSecOverride: null,
    flipBonus: 100,
    pointMultiplier: 1,
  },
  blitz: {
    id: 'blitz',
    label: 'Blitz Round',
    description: '25s halves · 1.5x points!',
    maxChars: 220,
    halfSecOverride: 25,
    flipBonus: 100,
    pointMultiplier: 1.5,
  },
  headline: {
    id: 'headline',
    label: 'Headline Only',
    description: '75-character limit per argument.',
    maxChars: 75,
    halfSecOverride: null,
    flipBonus: 100,
    pointMultiplier: 1,
  },
  double_flip: {
    id: 'double_flip',
    label: 'Double Flip Stakes',
    description: 'Best Flip bonus doubled to +200!',
    maxChars: 220,
    halfSecOverride: null,
    flipBonus: 200,
    pointMultiplier: 1,
  },
};

export function pickModifier(round) {
  if (round <= 1) return ROUND_MODIFIERS.standard;
  if (Math.random() < 0.35) return ROUND_MODIFIERS.standard;
  const wildcards = [ROUND_MODIFIERS.blitz, ROUND_MODIFIERS.headline, ROUND_MODIFIERS.double_flip];
  return wildcards[Math.floor(Math.random() * wildcards.length)];
}

export function pickPrompt(category = 'all', usedIds = new Set()) {
  const pool =
    category === 'all'
      ? PROMPTS
      : PROMPTS.filter((p) => p.category === category);
  const fresh = pool.filter((p) => !usedIds.has(p.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
