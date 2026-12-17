export type Phase =
  | 'lobby'
  | 'picking'
  | 'half1'
  | 'halftime'
  | 'half2'
  | 'voting'
  | 'verdict'
  | 'podium';

export type Stance = 'A' | 'B';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  color: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  score: number;
  citeUsed: boolean;
  stats: {
    bestFlips: number;
    topRoasts: number;
    reactionsReceived: number;
    citesUsed: number;
  };
  micEnabled: boolean;
  speaking: boolean;
  stance: Stance | null;
  initialStance: Stance | null;
  devilsAdvocate: boolean;
}

export interface Prompt {
  id: string;
  category: string;
  topic: string;
  sideA: string;
  sideB: string;
  flipTwist: string;
  submittedBy?: string;
}

export interface RoundModifier {
  id: string;
  label: string;
  description: string;
  maxChars: number;
  halfSecOverride: number | null;
  flipBonus: number;
  pointMultiplier: number;
}

export interface PinnedCitation {
  id: string;
  byId: string;
  byName: string;
  targetId: string;
  targetName: string;
  text: string;
  timestamp: number;
}

export interface SuperlativeAward {
  title: string;
  playerId: string;
  playerName: string;
  avatar: string;
  color: string;
  detail: string;
}

export type ReactionKey = 'fire' | 'cap' | 'gavel' | 'skull';

export interface ArgumentMessage {
  id: string;
  playerId: string;
  playerName: string;
  avatar: string;
  color: string;
  stance: Stance;
  half: 1 | 2;
  text: string;
  source: 'text' | 'voice-caption';
  reactions: Record<ReactionKey, string[]>;
  timestamp: number;
}

export interface RoundSummary {
  topFlipWinnerId: string | null;
  topPointWinnerId: string | null;
  roundPoints: Record<string, number>;
  flipVotes: Record<string, number>;
  pointVotes: Record<string, number>;
  spotlight: {
    playerId: string;
    name: string;
    avatar: string;
    half1Quote: string;
    half2Quote: string;
    initialStance: Stance | null;
  } | null;
}

export interface RoomSettings {
  totalRounds: number;
  halfDurationSec: number;
  pickDurationSec: number;
  voteDurationSec: number;
  category: string;
  isPublic?: boolean;
}

export interface RoomState {
  code: string;
  isPublic: boolean;
  phase: Phase;
  phaseEndsAt: number | null;
  serverNow: number;
  round: number;
  settings: RoomSettings;
  customPromptsCount: number;
  currentPrompt: Prompt | null;
  currentModifier: RoundModifier;
  pinnedCitation: PinnedCitation | null;
  players: Player[];
  messages: ArgumentMessage[];
  votedPlayerIds: string[];
  roundSummary: RoundSummary | null;
  matchSuperlatives: SuperlativeAward[];
}

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: Phase;
  round: number;
  totalRounds: number;
  category: string;
}

export interface CareerStats {
  matches: number;
  wins: number;
  bestFlips: number;
  totalPoints: number;
}
