import { SPRITES, spriteRects } from '../../data/story/sprites';

/** A character portrait drawn from its pixel grid. Decorative: the name is always shown next to it. */
export function PixelSprite({ id, size = 64, className = '' }: { id: string; size?: number; className?: string }) {
  const sprite = SPRITES[id];
  if (!sprite) return null;
  const w = sprite.rows[0].length;
  const h = sprite.rows.length;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={size} height={(size * h) / w} shapeRendering="crispEdges" aria-hidden className={className}>
      {spriteRects(sprite).map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />)}
    </svg>
  );
}
