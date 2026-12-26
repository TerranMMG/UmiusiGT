import { PixelSpriteBank, type PixelSprite } from './pixelSprites.ts';
import type { BossKind, EnemyKind, PickupKind } from '../types.ts';

export type FieldGuideCategory = 'crew' | 'enemies' | 'bosses' | 'pickups';

export const FIELD_GUIDE_ENEMY_ORDER: readonly EnemyKind[] = [
  'snail',
  'ketchup',
  'hauler',
  'cone',
  'fryer',
  'cheese-guard',
  'elite-slug',
  'flare-mirror',
  'order-drone',
  'delivery-van',
  'toll-barrier',
];

export const FIELD_GUIDE_BOSS_ORDER: readonly BossKind[] = [
  'hauler-boss',
  'burger-boss',
  'emperor-boss',
  'drive-thru-boss',
  'tlb-fortress',
];

export const FIELD_GUIDE_PICKUP_ORDER: readonly PickupKind[] = [
  'fries',
  'arch',
  'ice',
  'soda',
  'power',
  'crate',
];

let bank: PixelSpriteBank | null = null;
const spriteCache = new Map<string, string>();

function getBank(): PixelSpriteBank {
  if (!bank) bank = new PixelSpriteBank();
  return bank;
}

const STAR_SEEDS: ReadonlyArray<readonly [number, number, string]> = [
  [0.14, 0.16, '#63F2FF'],
  [0.82, 0.22, '#FFC928'],
  [0.24, 0.80, '#F4ECD8'],
  [0.76, 0.78, '#63F2FF'],
  [0.52, 0.14, '#F4ECD8'],
];

function renderTile(
  w: number,
  h: number,
  drawFn: (ctx: CanvasRenderingContext2D) => void,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#120e24';
  ctx.fillRect(0, 0, w, h);

  for (const [sx, sy, col] of STAR_SEEDS) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(sx * w), Math.round(sy * h), 1, 1);
  }

  ctx.imageSmoothingEnabled = false;
  drawFn(ctx);
  return canvas.toDataURL('image/png');
}

function blitScaled(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  cx: number,
  cy: number,
  scale: number,
): void {
  const dw = Math.round(sprite.width * scale);
  const dh = Math.round(sprite.height * scale);
  ctx.drawImage(sprite, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);
}

function renderKindUrl(kind: EnemyKind | BossKind | PickupKind): string {
  const b = getBank();

  // Bosses (128x80 tile, cx = 64, cy = 40, scale = 1 native pixel art)
  const bossW = 128;
  const bossH = 80;
  const bcx = 64;
  const bcy = 40;

  switch (kind) {
    // Enemies (56x56 tile, cx = 28, cy = 28)
    case 'hauler':
      return renderTile(56, 56, (ctx) => {
        ctx.fillStyle = 'rgba(99, 242, 255, 0.28)';
        ctx.fillRect(28 - 8, 28 - 10, 16, 18);
        blitScaled(ctx, b.archMini, 28, 20, 2);
        blitScaled(ctx, b.saucer[0], 28, 35, 2);
      });

    case 'cheese-guard':
      return renderTile(56, 56, (ctx) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 202, 58, 0.4)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(28, 28, 23, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FFCA3A';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.arc(28, 28, 23, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        blitScaled(ctx, b.saucerHelmet[0], 28, 28, 1.5);
      });

    case 'elite-slug':
      return renderTile(56, 56, (ctx) => {
        const scale = Math.min(2, 48 / b.eliteWings.width);
        blitScaled(ctx, b.eliteWings, 28, 30, scale);
        blitScaled(ctx, b.saucerHelmet[0], 28, 28, scale);
      });

    case 'toll-barrier':
      return renderTile(56, 56, (ctx) => {
        const leftX = 28 - 15;
        const rightX = 28 + 15;
        ctx.fillStyle = '#E8353E';
        ctx.fillRect(leftX, 28 - 2, rightX - leftX, 5);
        ctx.fillStyle = '#FFC928';
        ctx.fillRect(leftX, 28 - 1, rightX - leftX, 3);
        blitScaled(ctx, b.tollBarrier[0], leftX, 28, 1);
        blitScaled(ctx, b.tollBarrier[0], rightX, 28, 1);
      });

    case 'snail':
    case 'ketchup':
    case 'cone':
    case 'fryer':
    case 'flare-mirror':
    case 'order-drone':
    case 'delivery-van': {
      const sprMap: Record<
        'snail' | 'ketchup' | 'cone' | 'fryer' | 'flare-mirror' | 'order-drone' | 'delivery-van',
        PixelSprite
      > = {
        snail: b.snail[0],
        ketchup: b.ketchup[0],
        cone: b.cone,
        fryer: b.fryer[0],
        'flare-mirror': b.flareMirror[0],
        'order-drone': b.orderDrone[0],
        'delivery-van': b.deliveryVan[0],
      };
      const spr = sprMap[kind];
      const scale = Math.max(1, Math.min(2, Math.floor(48 / Math.max(spr.width, spr.height))));
      return renderTile(56, 56, (ctx) => {
        blitScaled(ctx, spr, 28, 28, scale);
      });
    }

    // Pickups (56x56 tile, cx = 28, cy = 28)
    case 'fries':
    case 'arch':
    case 'ice':
    case 'soda':
    case 'power':
    case 'crate': {
      const pkMap: Record<PickupKind, PixelSprite> = {
        fries: b.pkFries,
        arch: b.pkArch,
        ice: b.pkIce,
        soda: b.pkSoda,
        power: b.pkPower,
        crate: b.pkCrate,
      };
      const spr = pkMap[kind];
      const scale = Math.max(1, Math.min(3, Math.floor(48 / Math.max(spr.width, spr.height))));
      return renderTile(56, 56, (ctx) => {
        blitScaled(ctx, spr, 28, 28, scale);
      });
    }

    // Bosses
    case 'hauler-boss':
      return renderTile(bossW, bossH, (ctx) => {
        blitScaled(ctx, b.haulerBoss, bcx, bcy, 1);
      });

    case 'burger-boss':
      return renderTile(bossW, bossH, (ctx) => {
        blitScaled(ctx, b.burgerBoss, bcx, bcy, 1);
        blitScaled(ctx, b.burgerTurret, bcx - 36, bcy + 6, 1);
        blitScaled(ctx, b.burgerTurret, bcx + 36, bcy + 6, 1);
      });

    case 'emperor-boss':
      return renderTile(bossW, bossH, (ctx) => {
        ctx.fillStyle = '#FFC928';
        ctx.fillRect(bcx - 46, bcy - 4, 92, 3);
        blitScaled(ctx, b.archTowerAlive, bcx - 46, bcy - 6, 1);
        blitScaled(ctx, b.archTowerAlive, bcx + 46, bcy - 6, 1);
        blitScaled(ctx, b.emperorBoss, bcx, bcy, 1);
      });

    case 'drive-thru-boss':
      return renderTile(bossW, bossH, (ctx) => {
        ctx.fillStyle = '#5F6C82';
        ctx.fillRect(bcx - 39, bcy + 2, 78, 4);
        blitScaled(ctx, b.driveThruBoss, bcx, bcy, 1);
        blitScaled(ctx, b.driveThruHorn, bcx - 39, bcy + 4, 1);
        blitScaled(ctx, b.driveThruHorn, bcx + 39, bcy + 4, 1);
      });

    case 'tlb-fortress':
      return renderTile(bossW, bossH, (ctx) => {
        ctx.fillStyle = '#FFC928';
        ctx.fillRect(bcx - 37, bcy - 4, 74, 3);
        ctx.fillRect(bcx - 2, bcy, 4, 14);
        blitScaled(ctx, b.tlbFortress, bcx, bcy, 1);
        blitScaled(ctx, b.tlbModule, bcx - 37, bcy - 3, 1);
        blitScaled(ctx, b.tlbModule, bcx + 37, bcy - 3, 1);
        blitScaled(ctx, b.tlbModule, bcx, bcy + 14, 1);
      });
  }
}

export function getFieldGuideSpriteUrl(kind: EnemyKind | BossKind | PickupKind): string {
  if (typeof document === 'undefined') return '';
  const cached = spriteCache.get(kind);
  if (cached !== undefined) return cached;
  const url = renderKindUrl(kind);
  spriteCache.set(kind, url);
  return url;
}
