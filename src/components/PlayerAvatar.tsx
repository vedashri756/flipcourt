import {
  Compass,
  Crown,
  Feather,
  Flame,
  Mic,
  Scale,
  Shield,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';

export const CREST_IDS = [
  'scale',
  'flame',
  'zap',
  'compass',
  'shield',
  'feather',
  'target',
  'crown',
  'sparkles',
  'mic',
] as const;

export type CrestId = (typeof CREST_IDS)[number];

export function CrestIcon({ crest, size = 16 }: { crest: string; size?: number }) {
  switch (crest) {
    case 'flame':
      return <Flame size={size} strokeWidth={2.1} />;
    case 'zap':
      return <Zap size={size} strokeWidth={2.1} />;
    case 'compass':
      return <Compass size={size} strokeWidth={2.1} />;
    case 'shield':
      return <Shield size={size} strokeWidth={2.1} />;
    case 'feather':
      return <Feather size={size} strokeWidth={2.1} />;
    case 'target':
      return <Target size={size} strokeWidth={2.1} />;
    case 'crown':
      return <Crown size={size} strokeWidth={2.1} />;
    case 'sparkles':
      return <Sparkles size={size} strokeWidth={2.1} />;
    case 'mic':
      return <Mic size={size} strokeWidth={2.1} />;
    case 'scale':
    default:
      return <Scale size={size} strokeWidth={2.1} />;
  }
}

export function PlayerAvatar({
  avatar,
  color,
  size = 34,
}: {
  avatar: string;
  color: string;
  size?: number;
}) {
  return (
    <span
      className="crest-badge"
      style={{
        width: size,
        height: size,
        color,
        borderColor: `${color}55`,
        background: `${color}18`,
      }}
    >
      <CrestIcon crest={avatar} size={Math.round(size * 0.5)} />
    </span>
  );
}
