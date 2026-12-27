import { PixelSpriteBank, type PixelSprite } from './pixelSprites.ts';
import type { BossKind, EnemyKind, PickupKind } from '../types.ts';

export type FieldGuideCategory = 'crew' | 'enemies' | 'bosses' | 'pickups';

export type FieldGuideBossPortraitId = 'slug-boss' | 'tlb-chairman';
export type FieldGuideBossId = FieldGuideBossPortraitId | BossKind;

export function isBossPortraitId(id: FieldGuideBossId): id is FieldGuideBossPortraitId {
  return id === 'slug-boss' || id === 'tlb-chairman';
}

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

export const FIELD_GUIDE_BOSS_ORDER: readonly FieldGuideBossId[] = [
  'slug-boss',
  'hauler-boss',
  'burger-boss',
  'emperor-boss',
  'drive-thru-boss',
  'tlb-chairman',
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

    // Bosses (tight 1:1 square tiles sized to composite width, native 1:1 pixel scale)
    case 'hauler-boss':
      return renderTile(78, 78, (ctx) => {
        blitScaled(ctx, b.haulerBoss, 39, 39, 1);
      });

    case 'burger-boss':
      return renderTile(98, 98, (ctx) => {
        const c = 49;
        blitScaled(ctx, b.burgerBoss, c, c, 1);
        blitScaled(ctx, b.burgerTurret, c - 36, c + 6, 1);
        blitScaled(ctx, b.burgerTurret, c + 36, c + 6, 1);
      });

    case 'emperor-boss':
      return renderTile(118, 118, (ctx) => {
        const c = 59;
        ctx.fillStyle = '#FFC928';
        ctx.fillRect(c - 46, c - 4, 92, 3);
        blitScaled(ctx, b.archTowerAlive, c - 46, c - 6, 1);
        blitScaled(ctx, b.archTowerAlive, c + 46, c - 6, 1);
        blitScaled(ctx, b.emperorBoss, c, c, 1);
      });

    case 'drive-thru-boss':
      return renderTile(106, 106, (ctx) => {
        const c = 53;
        ctx.fillStyle = '#5F6C82';
        ctx.fillRect(c - 39, c + 2, 78, 4);
        blitScaled(ctx, b.driveThruBoss, c, c, 1);
        blitScaled(ctx, b.driveThruHorn, c - 39, c + 4, 1);
        blitScaled(ctx, b.driveThruHorn, c + 39, c + 4, 1);
      });

    case 'tlb-fortress':
      return renderTile(120, 120, (ctx) => {
        const c = 60;
        ctx.fillStyle = '#FFC928';
        ctx.fillRect(c - 37, c - 4, 74, 3);
        ctx.fillRect(c - 2, c, 4, 14);
        blitScaled(ctx, b.tlbFortress, c, c, 1);
        blitScaled(ctx, b.tlbModule, c - 37, c - 3, 1);
        blitScaled(ctx, b.tlbModule, c + 37, c - 3, 1);
        blitScaled(ctx, b.tlbModule, c, c + 14, 1);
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
