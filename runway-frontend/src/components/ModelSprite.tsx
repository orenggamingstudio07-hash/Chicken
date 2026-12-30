interface ModelSpriteProps {
  mood: 'idle' | 'walking' | 'win' | 'slip';
}

const SPRITES = {
  idle: '/runway/model-idle.png',
  walk: '/runway/model-walk.png',
  slip: '/runway/model-slip.png',
} as const;

if (typeof window !== 'undefined') {
  for (const src of Object.values(SPRITES)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

export function ModelSprite({ mood }: ModelSpriteProps) {
  const spriteSrc =
    mood === 'slip'
      ? SPRITES.slip
      : mood === 'walking'
        ? SPRITES.walk
        : SPRITES.idle;

  return (
    <div className={`model-sprite model-${mood}`} aria-label={`Model ${mood}`}>
      <div className="model-shadow" />
      {mood === 'win' && (
        <span className="model-crown-badge" aria-hidden="true">
          👑
        </span>
      )}
      {mood === 'slip' && (
        <span className="model-dizzy-badge" aria-hidden="true">
          💫
        </span>
      )}
      <img
        src={spriteSrc}
        alt={`Fashion model ${mood}`}
        className="model-img-3d"
        width={mood === 'slip' ? 301 : 132}
        height={mood === 'slip' ? 280 : 340}
        loading="eager"
        decoding="sync"
        draggable={false}
      />
    </div>
  );
}
