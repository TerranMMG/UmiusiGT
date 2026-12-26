import { GAME_H, GAME_W, PALETTE, PLAYER_HITBOX_R } from '../constants.ts';
import type {
  BgProp,
  BossState,
  Bullet,
  ComicPopup,
  Enemy,
  FoamZone,
  LaneSignalState,
  MuzzleFlash,
  Particle,
  Pickup,
  PlayerState,
  ScoreFloat,
  SkillBanner,
  StarSpec,
} from '../types.ts';
import { PixelSpriteBank } from './pixelSprites.ts';
import { getCrewOffsets } from '../systems/weapons.ts';
import { COOP_RESCUE_RADIUS } from '../systems/coop.ts';

const PIX_SCALE = 2;
const PIX_W = GAME_W / PIX_SCALE; // 270
const PIX_H = GAME_H / PIX_SCALE; // 380

export interface RenderContextData {
  time: number;
  stageIndex: number;
  loop?: 1 | 2;
  returnStageIndex?: 0 | 1 | 2 | 3;
  tlbActive?: boolean;
  laneSignal?: LaneSignalState | null;
  laneExpressText?: string;
  laneConvoyText?: string;
  returnBadge?: string;
  heatwaveIntensity: number;
  shakeX: number;
  shakeY: number;
  ipoActiveTimer: number;
  ipoBeamAlpha: number;
  screenFlash: number;
  highContrastBullets: boolean;
  reducedFlash: boolean;
  alwaysShowHitbox: boolean;
  gameMode: 'campaign' | 'endless' | 'boss_rush' | 'caravan' | 'daily' | 'practice';
  bossRushStep: number;
  bossRushTotal: number;
  runElapsedMs: number;
  caravanTimeLeft: number;
  dailyDate: string;
  replayPlaying: boolean;
  replayLabel: string;
  recentTrophyText: string | null;
  overfizzLabel: string;
  showArcadeHud: boolean;
  attractDemo: boolean;
  titleBackdropOnly?: boolean;
  score: number;
  hiScore: number;
  ly: number;
  arches: number;
  credits: number;
  chainCount: number;
  chainRatio: number;
  medalStep: number;
  extendBannerTimer: number;
  extendText: string;
  warningActive: boolean;
  warningTitle: string;
  warningSub: string;
  warningBossName: string;
  warningArmorLabel: string;
  warningBossArmor: number;
  demoBannerText: string;
  insertCoinText: string;
  creditLabel: string;
  chainLabel: string;
  bossLabel: string;
  fizzLabel: string;
  archLabel: string;
  skillBanner: SkillBanner | null;
  player: PlayerState;
  enemies: Enemy[];
  boss: BossState | null;
  bullets: Bullet[];
  pickups: Pickup[];
  foams: FoamZone[];
  particles: Particle[];
  muzzleFlashes: MuzzleFlash[];
  scoreFloats: ScoreFloat[];
  popups: ComicPopup[];
  stars: StarSpec[];
  bgProps: BgProp[];
  players?: PlayerState[];
  coopActive?: boolean;
  p1Score?: number;
  p2Score?: number;
  tetherActive?: boolean;
  tagSuperActive?: boolean;
  tagSuperReady?: boolean;
  rescueHintText?: string;
  rescueChargingLabel?: string;
  coopQuickHint?: string;
  tetherLabelText?: string;
  statusDownText?: string;
  superReadyTag?: string;
}

function px(v: number): number {
  return Math.round(v / PIX_SCALE);
}

function isBossFlashActive(hitFlash: number, time: number): boolean {
  if (hitFlash <= 0) return false;
  if (hitFlash > 0.12) return (Math.floor(time * 24) & 1) === 0;
  return hitFlash > 0.088;
}

const ditherPatternCache = new WeakMap<
  CanvasRenderingContext2D,
  Map<string, CanvasPattern | null>
>();

function getDitherPattern(
  pctx: CanvasRenderingContext2D,
  color: string,
): CanvasPattern | null {
  let byColor = ditherPatternCache.get(pctx);
  if (!byColor) {
    byColor = new Map<string, CanvasPattern | null>();
    ditherPatternCache.set(pctx, byColor);
  }
  if (byColor.has(color)) return byColor.get(color) ?? null;

  const tile = document.createElement('canvas');
  tile.width = 2;
  tile.height = 2;
  const tctx = tile.getContext('2d');
  if (!tctx) {
    byColor.set(color, null);
    return null;
  }
  tctx.fillStyle = color;
  tctx.fillRect(0, 0, 1, 1);
  tctx.fillRect(1, 1, 1, 1);
  const pat = pctx.createPattern(tile, 'repeat');
  byColor.set(color, pat);
  return pat;
}

/** Draw a crisp integer-pixel circle outline using midpoint/trig steps (zero AA!). */
function drawPxRing(
  pctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  dashed = false,
  phase = 0,
  maxW = PIX_W,
  maxH = PIX_H,
): void {
  const ir = Math.max(1, Math.round(r));
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  if (icx + ir < 0 || icx - ir >= maxW || icy + ir < 0 || icy - ir >= maxH) return;

  pctx.fillStyle = color;
  const plot = (x: number, y: number): void => {
    if (x >= 0 && x < maxW && y >= 0 && y < maxH) {
      pctx.fillRect(x, y, 1, 1);
    }
  };

  if (ir > 64) {
    pctx.save();
    pctx.strokeStyle = color;
    pctx.lineWidth = 1;
    if (dashed) {
      pctx.setLineDash([4, 4]);
      pctx.lineDashOffset = -phase;
    }
    pctx.beginPath();
    pctx.arc(icx + 0.5, icy + 0.5, ir, 0, Math.PI * 2);
    pctx.stroke();
    pctx.restore();
    return;
  }

  let x = ir;
  let y = 0;
  let err = 1 - ir;
  let step = 0;
  while (x >= y) {
    if (!dashed || ((step + phase) & 7) < 4) {
      plot(icx + x, icy + y);
      plot(icx + y, icy + x);
      plot(icx - y, icy + x);
      plot(icx - x, icy + y);
      plot(icx - x, icy - y);
      plot(icx - y, icy - x);
      plot(icx + y, icy - x);
      plot(icx + x, icy - y);
    }
    step += 1;
    y += 1;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x -= 1;
      err += 2 * (y - x) + 1;
    }
  }
}

/** Draw an animated dashed electric-cyan/cobalt Blue-Ring venom mark ring. */
function drawVenomRing(
  pctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  time: number,
): void {
  const tick = Math.floor(time * 16);
  const col = (tick & 1) === 0 ? '#63F2FF' : '#3388FF';
  drawPxRing(pctx, cx, cy, r, col, true, tick);
}

/** Draw a filled integer-pixel circle/disk without anti-aliasing, viewport-clipped with cached 2×2 dither pattern. */
function fillPxDisk(
  pctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  dither = false,
  maxW = PIX_W,
  maxH = PIX_H,
): void {
  const ir = Math.round(r);
  if (ir < 0) return;
  const r2 = ir * ir;
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  if (icx + ir < 0 || icx - ir >= maxW || icy + ir < 0 || icy - ir >= maxH) return;

  const dyMin = Math.max(-ir, -icy);
  const dyMax = Math.min(ir, maxH - 1 - icy);
  pctx.fillStyle = dither ? (getDitherPattern(pctx, color) ?? color) : color;
  for (let dy = dyMin; dy <= dyMax; dy++) {
    const dxMax = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
    const x0 = Math.max(0, icx - dxMax);
    const x1 = Math.min(maxW - 1, icx + dxMax);
    if (x1 >= x0) {
      pctx.fillRect(x0, icy + dy, x1 - x0 + 1, 1);
    }
  }
}

/** Draw a crisp integer-pixel diagonal line (Bresenham), clipped to viewport bounds. */
function drawPxLine(
  pctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = -Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;
  pctx.fillStyle = color;
  const half = Math.floor(thickness / 2);
  let guard = 0;
  while (guard++ < 1000) {
    if (ix0 >= -half && ix0 < PIX_W + half && iy0 >= -half && iy0 < PIX_H + half) {
      pctx.fillRect(ix0 - half, iy0 - half, thickness, thickness);
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ix0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

function drawPxStar(
  pctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  const ir = Math.max(1, Math.round(r));
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  pctx.fillStyle = color;
  pctx.fillRect(ix - ir, iy, ir * 2 + 1, 1);
  pctx.fillRect(ix, iy - ir, 1, ir * 2 + 1);
  if (ir >= 3) {
    pctx.fillRect(ix - 1, iy - 1, 3, 3);
  }
}

export class ComicRenderer {
  private offCanvas: HTMLCanvasElement;
  private pctx: CanvasRenderingContext2D;
  private sprites: PixelSpriteBank;
  private bgTitleCanvas: HTMLCanvasElement;
  private bgStageCanvases: [
    HTMLCanvasElement,
    HTMLCanvasElement,
    HTMLCanvasElement,
    HTMLCanvasElement,
  ];
  private nebulaAmberSprite: HTMLCanvasElement;
  private nebulaMagentaSprite: HTMLCanvasElement;
  private highwayRailsCanvas: HTMLCanvasElement;
  private s1ContinentsLeft: HTMLCanvasElement;
  private s1ContinentsRight: HTMLCanvasElement;
  private chevronFrames: HTMLCanvasElement[];
  private foamSprite: HTMLCanvasElement;
  private proximaPulseCache = new Map<number, HTMLCanvasElement>();
  private hcHaloCache = new Map<string, HTMLCanvasElement>();
  private diskCache = new Map<string, HTMLCanvasElement>();
  private textWidthCache = new Map<string, number>();
  private bossBarGrad: CanvasGradient | null = null;
  private bossBarGradCtx: CanvasRenderingContext2D | null = null;

  constructor() {
    this.offCanvas = document.createElement('canvas');
    this.offCanvas.width = PIX_W;
    this.offCanvas.height = PIX_H;
    const g = this.offCanvas.getContext('2d');
    if (!g) throw new Error('Pixel framebuffer context unavailable');
    g.imageSmoothingEnabled = false;
    this.pctx = g;
    this.sprites = new PixelSpriteBank();

    this.bgTitleCanvas = this.bakeSkyCanvas(['#0B081C', '#100C28', '#151034', '#130D24']);
    const s1 = this.bakeSkyCanvas(['#0B081C', '#110E2E', '#161742', '#1B2D66', '#1C4888']);
    const s1Ctx = s1.getContext('2d')!;
    const ecx = Math.round(PIX_W / 2);
    const ecy = PIX_H + 145;
    fillPxDisk(s1Ctx, ecx, ecy, 212, '#3BA8D9', true);
    fillPxDisk(s1Ctx, ecx, ecy, 206, '#63F2FF');
    fillPxDisk(s1Ctx, ecx, ecy, 204, '#1F67C2');

    const s2 = this.bakeSkyCanvas(['#120826', '#210D3B', '#37144E', '#521B54', '#6C1E4D']);
    const s3 = this.bakeSkyCanvas(['#24061D', '#3D0B28', '#5B1231', '#420F2C', '#1D0A26']);
    const s4 = this.bakeSkyCanvas(['#090C24', '#161037', '#2C154B', '#3A1549', '#461547']);
    const s4Ctx = s4.getContext('2d')!;
    // Subtle distant blue Earth horizon band at the bottom of Stage 4 sky
    fillPxDisk(s4Ctx, ecx, PIX_H + 178, 224, '#184A8C', true);
    fillPxDisk(s4Ctx, ecx, PIX_H + 178, 218, '#3BA8D9', true);
    fillPxDisk(s4Ctx, ecx, PIX_H + 178, 214, '#12366E');
    // 3 glowing neon cyan/amber highway lane divider lines (x=90, x=180 + center/shoulder glow)
    for (const lx of [90, 180]) {
      s4Ctx.fillStyle = 'rgba(99, 242, 255, 0.28)';
      s4Ctx.fillRect(lx - 1, 0, 3, PIX_H);
      s4Ctx.fillStyle = '#63F2FF';
      s4Ctx.fillRect(lx, 0, 1, PIX_H);
    }
    s4Ctx.fillStyle = 'rgba(255, 201, 40, 0.35)';
    s4Ctx.fillRect(135, 0, 1, PIX_H);
    s4Ctx.fillStyle = 'rgba(255, 201, 40, 0.28)';
    s4Ctx.fillRect(3, 0, 1, PIX_H);
    s4Ctx.fillRect(PIX_W - 4, 0, 1, PIX_H);
    this.bgStageCanvases = [s1, s2, s3, s4];

    this.nebulaAmberSprite = this.makeOffscreen(116, 116);
    const naCtx = this.nebulaAmberSprite.getContext('2d')!;
    fillPxDisk(naCtx, 58, 58, 56, '#D96B27', true, 116, 116);
    fillPxDisk(naCtx, 66, 50, 32, '#F5A642', true, 116, 116);

    this.nebulaMagentaSprite = this.makeOffscreen(132, 132);
    const nmCtx = this.nebulaMagentaSprite.getContext('2d')!;
    fillPxDisk(nmCtx, 66, 66, 64, '#C4246A', true, 132, 132);
    fillPxDisk(nmCtx, 58, 60, 36, '#FF66A6', true, 132, 132);

    this.highwayRailsCanvas = this.makeOffscreen(PIX_W, PIX_H);
    const hrCtx = this.highwayRailsCanvas.getContext('2d')!;
    drawPxLine(hrCtx, 102, 0, 34, PIX_H, '#25607B', 1);
    drawPxLine(hrCtx, 168, 0, 236, PIX_H, '#25607B', 1);

    this.s1ContinentsLeft = this.makeOffscreen(77, 57);
    const clCtx = this.s1ContinentsLeft.getContext('2d')!;
    fillPxDisk(clCtx, 28, 28, 28, '#32A885', false, 77, 57);
    fillPxDisk(clCtx, 60, 38, 16, '#27886B', false, 77, 57);

    this.s1ContinentsRight = this.makeOffscreen(65, 65);
    const crCtx = this.s1ContinentsRight.getContext('2d')!;
    fillPxDisk(crCtx, 32, 32, 32, '#32A885', false, 65, 65);

    const chevStripW = 140;
    const chevLocalMid = 70;
    this.chevronFrames = [];
    for (let f = 0; f < 16; f++) {
      const chevOff = Math.floor((f / 16) * 46);
      const fc = this.makeOffscreen(chevStripW, PIX_H);
      const fg = fc.getContext('2d')!;
      fg.fillStyle = '#1D4D66';
      for (let y = -20 + chevOff; y < PIX_H + 20; y += 46) {
        const half = 16 + Math.round((y / PIX_H) * 44);
        for (let dy = 0; dy < 9; dy++) {
          const ry = y + dy;
          if (ry < 0 || ry >= PIX_H) continue;
          const x0 = Math.round((dy / 9) * half);
          const x1 = Math.max(x0, Math.round(((dy + 1) / 9) * half) - 1);
          const segW = x1 - x0 + 1;
          fg.fillRect(chevLocalMid - x0 - segW + 1, ry, segW, 1);
          fg.fillRect(chevLocalMid + x0, ry, segW, 1);
        }
      }
      this.chevronFrames.push(fc);
    }

    this.foamSprite = this.makeOffscreen(31, 31);
    const fCtx = this.foamSprite.getContext('2d')!;
    fillPxDisk(fCtx, 15, 15, 14, '#C9FAFF', true, 31, 31);
    drawPxRing(fCtx, 15, 15, 14, '#63F2FF', false, 0, 31, 31);
  }

  private makeOffscreen(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  private bakeSkyCanvas(stops: readonly string[]): HTMLCanvasElement {
    const c = this.makeOffscreen(PIX_W, PIX_H);
    const g = c.getContext('2d')!;
    this.drawBandedSky(g, stops);
    return c;
  }

  private getProximaSprite(pulse: number): HTMLCanvasElement {
    const cached = this.proximaPulseCache.get(pulse);
    if (cached) return cached;
    const h = 205;
    const c = this.makeOffscreen(PIX_W, h);
    const g = c.getContext('2d')!;
    const sx = Math.round(PIX_W / 2);
    const sy = 82;
    drawPxRing(g, sx - 76, sy - 4, 24, '#FFC928', false, 0, PIX_W, h);
    drawPxRing(g, sx + 76, sy + 2, 26, '#FF7D2E', false, 0, PIX_W, h);
    fillPxDisk(g, sx, sy, 106 + pulse, '#C4246A', true, PIX_W, h);
    fillPxDisk(g, sx, sy, 88 + pulse, '#E8353E', false, PIX_W, h);
    fillPxDisk(g, sx - 8, sy - 10, 56, '#FF6842', true, PIX_W, h);
    fillPxDisk(g, sx - 12, sy - 16, 32, '#FF9E3B', true, PIX_W, h);
    g.fillStyle = '#7D1219';
    g.fillRect(sx + 20, sy + 10, 14, 6);
    g.fillRect(sx - 32, sy + 18, 10, 5);
    g.fillRect(sx + 8, sy - 28, 12, 4);
    this.proximaPulseCache.set(pulse, c);
    return c;
  }

  private getHcHaloSprite(cr: number, pulseCol: string): HTMLCanvasElement {
    const key = `${cr}:${pulseCol}`;
    const cached = this.hcHaloCache.get(key);
    if (cached) return cached;
    const center = cr + 2;
    const size = center * 2 + 1;
    const c = this.makeOffscreen(size, size);
    const g = c.getContext('2d')!;
    drawPxRing(g, center, center, cr + 1, '#090612', false, 0, size, size);
    drawPxRing(g, center, center, cr, pulseCol, false, 0, size, size);
    this.hcHaloCache.set(key, c);
    return c;
  }

  private drawCachedDisk(
    pctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    color: string,
    dither = false,
  ): void {
    const ir = Math.round(r);
    if (ir < 1 || ir > 26) {
      fillPxDisk(pctx, cx, cy, r, color, dither);
      return;
    }
    const key = `${ir}:${color}:${dither ? 1 : 0}`;
    let sprite = this.diskCache.get(key);
    if (!sprite) {
      if (this.diskCache.size >= 160) {
        fillPxDisk(pctx, cx, cy, r, color, dither);
        return;
      }
      const size = ir * 2 + 1;
      sprite = this.makeOffscreen(size, size);
      const g = sprite.getContext('2d')!;
      fillPxDisk(g, ir, ir, ir, color, dither, size, size);
      this.diskCache.set(key, sprite);
    }
    pctx.drawImage(sprite, Math.round(cx) - ir, Math.round(cy) - ir);
  }

  private measureCached(ctx: CanvasRenderingContext2D, text: string): number {
    const key = `${ctx.font}\0${text}`;
    const cached = this.textWidthCache.get(key);
    if (cached !== undefined) return cached;
    const width = ctx.measureText(text).width;
    if (this.textWidthCache.size < 256) {
      this.textWidthCache.set(key, width);
    }
    return width;
  }

  public getCrewOffsets(
    formation: 'wide' | 'focus',
    focusing: boolean,
  ): Array<{ x: number; y: number }> {
    return getCrewOffsets(formation, focusing);
  }

  public render(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
    const pctx = this.pctx;
    pctx.imageSmoothingEnabled = false;

    if (data.titleBackdropOnly) {
      this.drawTitleStarfield(pctx, data);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0C091F';
      ctx.fillRect(0, 0, GAME_W, GAME_H);
      ctx.drawImage(this.offCanvas, 0, 0, GAME_W, GAME_H);
      ctx.restore();
      return;
    }

    const players = data.players && data.players.length > 0 ? data.players : [data.player];

    // 1. Render entire game world onto integer 270×380 pixel-art framebuffer
    this.drawBackground(pctx, data);

    if (data.heatwaveIntensity > 0.01) {
      pctx.fillStyle = `rgba(255, 77, 61, ${0.14 * data.heatwaveIntensity})`;
      pctx.fillRect(0, 0, PIX_W, PIX_H);
    }

    if (data.ipoActiveTimer > 0) {
      this.drawIpoUltimateFX(
        pctx,
        players,
        data.ipoActiveTimer,
        data.ipoBeamAlpha,
        data.time,
        Boolean(data.tagSuperActive),
      );
    }

    for (const f of data.foams) {
      this.drawFoamZone(pctx, f);
    }

    for (const pk of data.pickups) {
      this.drawPickup(pctx, pk, data.time);
    }

    for (const b of data.bullets) {
      if (!b.dead && b.owner === 'player') this.drawBullet(pctx, b, data.time);
    }

    this.drawTollGateBeams(pctx, data.enemies, data.time);
    for (const e of data.enemies) {
      this.drawEnemy(pctx, e, data.time);
    }
    if (data.boss) {
      this.drawBoss(pctx, data.boss, data.time);
    }

    if (data.tetherActive && players.length >= 2 && players[0].alive && players[1].alive) {
      this.drawFizzTether(pctx, players[0], players[1], data.time);
    }

    for (const p of players) {
      if (!p.alive && data.coopActive) {
        const rescuer = players.find((o) => o.playerIndex !== p.playerIndex) ?? null;
        this.drawRescueBeacon(pctx, p, rescuer, data.time);
      } else {
        this.drawPlayer(pctx, p, data.time, data.alwaysShowHitbox);
      }
    }

    for (const mf of data.muzzleFlashes) {
      this.drawMuzzleFlash(pctx, mf);
    }

    for (const pt of data.particles) {
      this.drawParticle(pctx, pt);
    }

    // Enemy bullets crisp on top for arcade readability!
    for (const b of data.bullets) {
      if (!b.dead && b.owner === 'enemy') {
        this.drawBullet(pctx, b, data.time, data.highContrastBullets);
      }
    }

    if (players.some((p) => p.alive && p.dashTimer > 0)) {
      const p1Dashing = players.some((p) => p.playerIndex === 0 && p.alive && p.dashTimer > 0);
      this.drawSpeedLines(pctx, data.time, p1Dashing ? '#63F2FF' : '#FF66A6');
    }

    // 2. Upscale 270×380 framebuffer 2× nearest-neighbor onto main 540×760 canvas
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0C091F';
    ctx.fillRect(0, 0, GAME_W, GAME_H);
    const shakeScale = data.reducedFlash ? 0.25 : 1;
    const sx = Math.round((data.shakeX * shakeScale) / PIX_SCALE) * PIX_SCALE;
    const sy = Math.round((data.shakeY * shakeScale) / PIX_SCALE) * PIX_SCALE;
    ctx.drawImage(this.offCanvas, sx, sy, GAME_W, GAME_H);
    ctx.restore();

    // 3. Sharp native-resolution overlays & HUD typography
    if (data.coopActive) {
      for (const p of players) {
        if (p.alive) {
          this.drawCoopPlayerTag(ctx, p);
        } else {
          this.drawRescueBeaconLabel(
            ctx,
            p,
            data.rescueHintText ?? 'DASH / HOLD',
            data.rescueChargingLabel ?? 'RESCUING',
            data.coopQuickHint ?? 'BONUS',
            data.time,
          );
        }
      }
    }
    for (const sf of data.scoreFloats) {
      this.drawScoreFloat(ctx, sf);
    }

    for (const pop of data.popups) {
      this.drawComicPopup(ctx, pop);
    }

    if (data.screenFlash > 0.01) {
      const flashAlpha = Math.min(data.reducedFlash ? 0.14 : 0.85, data.screenFlash);
      ctx.fillStyle = `rgba(255, 248, 214, ${flashAlpha})`;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    if (data.warningActive) {
      this.drawWarningOverlay(ctx, data);
    }

    if (data.showArcadeHud) {
      this.drawInCrtHud(ctx, data);
      if (data.stageIndex === 3 && data.laneSignal && data.laneSignal.phase !== 'idle') {
        this.drawLaneSignalBanner(ctx, data);
      }
      if (data.skillBanner && !data.warningActive) {
        this.drawSkillBanner(ctx, data.skillBanner, Boolean(data.boss && !data.boss.defeatedTimer));
      }
    }
  }

  private drawBlit(
    pctx: CanvasRenderingContext2D,
    sprite: HTMLCanvasElement,
    cx: number,
    cy: number,
  ): void {
    pctx.drawImage(
      sprite,
      Math.round(cx - sprite.width / 2),
      Math.round(cy - sprite.height / 2),
    );
  }

  /** Ordered Bayer-like horizontal sky bands with checkerboard dither rows. */
  private drawBandedSky(pctx: CanvasRenderingContext2D, stops: readonly string[]): void {
    const bandH = Math.ceil(PIX_H / stops.length);
    for (let i = 0; i < stops.length; i++) {
      const y0 = i * bandH;
      pctx.fillStyle = stops[i];
      pctx.fillRect(0, y0, PIX_W, bandH);
      if (i < stops.length - 1) {
        pctx.fillStyle = stops[i + 1];
        for (let dy = 0; dy < 6; dy++) {
          const y = y0 + bandH - 6 + dy;
          const density = dy < 2 ? 4 : dy < 4 ? 2 : 1;
          for (let x = 0; x < PIX_W; x++) {
            if ((x + (dy & 1) * 2) % density === 0 && (dy >= 2 || (x & 1) === 0)) {
              pctx.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    }
  }

  /** Calm starfield-only cosmos shown behind the title screen and title modals (DIP, etc.). */
  private drawTitleStarfield(pctx: CanvasRenderingContext2D, data: RenderContextData): void {
    pctx.drawImage(this.bgTitleCanvas, 0, 0);
    for (const s of data.stars) {
      const sx = px(s.x);
      const sy = px(s.y);
      const bright = Math.sin(data.time * 3 + s.twinkle) > 0.25;
      if (s.layer === 2 && bright) {
        drawPxStar(pctx, sx, sy, 2, s.color);
      } else {
        pctx.fillStyle = s.color;
        pctx.fillRect(sx, sy, s.layer === 0 ? 1 : 2, s.layer === 0 ? 1 : 2);
      }
    }
  }

  private drawBackground(pctx: CanvasRenderingContext2D, data: RenderContextData): void {
    const { stageIndex, time, stars, bgProps } = data;
    const stageBg = this.bgStageCanvases[stageIndex] ?? this.bgStageCanvases[0];
    pctx.drawImage(stageBg, 0, 0);

    if (stageIndex === 0) {
      // Pre-baked stepped pixel continents
      const cDrift = Math.round((time * 2) % 30);
      pctx.drawImage(
        this.s1ContinentsLeft,
        76 + Math.floor(cDrift * 0.15) - 28,
        PIX_H - 18 - 28,
      );
      pctx.drawImage(
        this.s1ContinentsRight,
        196 - Math.floor(cDrift * 0.12) - 32,
        PIX_H - 22 - 32,
      );
      // Blocky pixel clouds
      const drift = Math.round((time * 5) % 40);
      pctx.fillStyle = '#F4ECD8';
      pctx.fillRect(36 + drift, PIX_H - 12, 46, 5);
      pctx.fillRect(46 + drift, PIX_H - 16, 26, 4);
      pctx.fillRect(168 - drift, PIX_H - 9, 52, 5);
      pctx.fillRect(182 - drift, PIX_H - 13, 28, 4);
    } else if (stageIndex === 1) {
      // Pre-baked amber & magenta Fryer Nebula clouds
      const s1 = Math.round(Math.sin(time * 0.4) * 6);
      pctx.drawImage(this.nebulaAmberSprite, 48 - 58, 106 + s1 - 58);
      pctx.drawImage(this.nebulaMagentaSprite, 218 - 66, 210 - s1 - 66);
    } else if (stageIndex === 2) {
      // Pre-baked Proxima Centauri red dwarf per integer pulse
      const pulse = Math.round(Math.sin(time * 1.4) * 3);
      const sx = Math.round(PIX_W / 2);
      const sy = 82;
      pctx.drawImage(this.getProximaSprite(pulse), 0, 0);
      drawPxRing(pctx, sx, sy, 118 + pulse, '#FFC928', true, Math.floor(time * 8));
    }

    if (stageIndex === 3) {
      // Stage 4: Neon 3-lane highway scrolling lane markers & active lane signal highlights
      const laneDashOff = Math.floor((time * 108) % 24);
      pctx.fillStyle = '#FFC928';
      for (let y = -24 + laneDashOff; y < PIX_H + 24; y += 24) {
        pctx.fillRect(90, y, 1, 9);
        pctx.fillRect(180, y, 1, 9);
      }

      const sig = data.laneSignal;
      if (sig && sig.phase !== 'idle') {
        const lx = sig.lane * 90;
        const blink = (Math.floor(time * 14) & 1) === 0;
        if (sig.kind === 'express') {
          const alpha =
            sig.phase === 'active' ? 0.18 + 0.05 * Math.sin(time * 10) : blink ? 0.11 : 0.05;
          pctx.fillStyle = `rgba(99, 242, 255, ${alpha})`;
          pctx.fillRect(lx, 0, 90, PIX_H);
          pctx.fillStyle = sig.phase === 'active' ? '#63F2FF' : '#3BA8D9';
          if (sig.phase === 'active') {
            pctx.fillRect(lx + 2, 0, 1, PIX_H);
            pctx.fillRect(lx + 87, 0, 1, PIX_H);
          } else {
            for (let y = (laneDashOff >> 1) - 12; y < PIX_H; y += 12) {
              if (blink) {
                pctx.fillRect(lx + 2, y, 1, 6);
                pctx.fillRect(lx + 87, y, 1, 6);
              }
            }
          }
        } else {
          const pulse = 0.5 + 0.5 * Math.sin(time * 14);
          const alpha = sig.phase === 'active' ? 0.2 + 0.08 * pulse : 0.11 + 0.08 * pulse;
          pctx.fillStyle = `rgba(255, 77, 61, ${alpha})`;
          pctx.fillRect(lx, 0, 90, PIX_H);
          for (let y = -16 + Math.floor((time * 72) % 16); y < PIX_H; y += 16) {
            pctx.fillStyle = (Math.floor(y / 16) & 1) === 0 ? '#FFC928' : '#FF4D3D';
            pctx.fillRect(lx + 2, y, 2, 8);
            pctx.fillRect(lx + 86, y, 2, 8);
          }
        }
      }

      // Subtle animated neon highway lane chevrons across all 3 lanes (brighter in active express/convoy)
      const chevOff = Math.floor((time * 96) % 44);
      for (let lane = 0; lane < 3; lane++) {
        const lcx = lane * 90 + 45;
        const isSigLane = Boolean(sig && sig.phase !== 'idle' && sig.lane === lane);
        const isExpressActive = isSigLane && sig?.kind === 'express' && sig.phase === 'active';
        const isConvoy = isSigLane && sig?.kind === 'convoy';
        pctx.fillStyle = isExpressActive
          ? '#63F2FF'
          : isConvoy
            ? '#FFC928'
            : isSigLane
              ? '#3BA8D9'
              : '#2D285E';
        for (let y = -20 + chevOff; y < PIX_H + 20; y += 44) {
          for (let dy = 0; dy < 7; dy++) {
            const ry = y + dy;
            if (ry < 0 || ry >= PIX_H) continue;
            const dx = (6 - dy) * 3;
            pctx.fillRect(lcx - dx - 2, ry, 3, 1);
            pctx.fillRect(lcx + dx, ry, 3, 1);
          }
        }
      }
    } else {
      // Pre-baked pixel space highway rails & fast scanline scrolling center dashes + cached chevron frames
      pctx.drawImage(this.highwayRailsCanvas, 0, 0);

      const mid = Math.round(PIX_W / 2);
      const dashOff = Math.floor((time * 92) % 24);
      pctx.fillStyle = '#4BC4D9';
      for (let y = -24 + dashOff; y < PIX_H + 24; y += 24) {
        pctx.fillRect(mid - 1, y, 2, 11);
      }
      const rawPhase = ((time * 82) % 46 + 46) % 46;
      const chevIdx = Math.min(15, Math.floor((rawPhase / 46) * 16));
      pctx.drawImage(this.chevronFrames[chevIdx], mid - 70, 0);
    }

    // Crisp integer pixel stars
    for (const s of stars) {
      const sx = px(s.x);
      const sy = px(s.y);
      const bright = Math.sin(time * 3 + s.twinkle) > 0.25;
      if (s.layer === 2 && bright) {
        drawPxStar(pctx, sx, sy, 2, s.color);
      } else {
        pctx.fillStyle = s.color;
        pctx.fillRect(sx, sy, s.layer === 0 ? 1 : 2, s.layer === 0 ? 1 : 2);
      }
    }

    // Scenic retro-comic pixel props (shootable secrets carry a sparkling pixel star!)
    for (const prop of bgProps) {
      const x = px(prop.x);
      const y = px(prop.y);
      pctx.save();
      pctx.globalAlpha = prop.destructible ? 1 : 0.65;
      if (prop.kind === 'arch-beacon' || prop.kind === 'arch-tower') {
        this.drawBlit(pctx, prop.hitFlash > 0 ? this.sprites.archMini : this.sprites.archMini, x, y);
        if (prop.hitFlash > 0) {
          fillPxDisk(pctx, x, y, 7, '#FFFFFF', true);
        }
      } else if (prop.kind === 'fry') {
        pctx.fillStyle = '#130D24';
        pctx.fillRect(x - 5, y - 11, 10, 22);
        pctx.fillStyle = prop.hitFlash > 0 ? '#FFFFFF' : '#FFC928';
        pctx.fillRect(x - 4, y - 10, 8, 20);
        pctx.fillStyle = '#FFF6D6';
        pctx.fillRect(x - 3, y - 9, 2, 18);
        pctx.fillStyle = '#C9830E';
        pctx.fillRect(x + 2, y - 9, 2, 18);
      } else if (prop.kind === 'burger-sat') {
        pctx.fillStyle = '#130D24';
        pctx.fillRect(x - 17, y - 7, 34, 14);
        pctx.fillStyle = '#2B5B9C';
        pctx.fillRect(x - 16, y - 3, 9, 6);
        pctx.fillRect(x + 7, y - 3, 9, 6);
        pctx.fillStyle = prop.hitFlash > 0 ? '#FFFFFF' : '#E8353E';
        pctx.fillRect(x - 6, y - 6, 12, 12);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(x - 4, y - 4, 2, 8);
        pctx.fillRect(x + 2, y - 4, 2, 8);
        pctx.fillStyle = '#FFCA3A';
        pctx.fillRect(x - 6, y, 12, 2);
      } else {
        pctx.fillStyle = '#130D24';
        pctx.fillRect(x - 1, y - 6, 3, 14);
        pctx.fillStyle = '#E8353E';
        pctx.fillRect(x, y - 5, 1, 12);
        pctx.fillRect(x, y - 5, 6, 2);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(x + 5, y - 6, 3, 3);
      }
      if (prop.destructible && Math.floor(time * 8 + prop.y) % 2 === 0) {
        drawPxStar(pctx, x + 8, y - 9, 3, '#FFE359');
      }
      pctx.restore();
    }
  }

  private drawPlayer(
    pctx: CanvasRenderingContext2D,
    p: PlayerState,
    time: number,
    alwaysShowHitbox = false,
  ): void {
    const x = px(p.x);
    const y = px(p.y);
    const blink = p.iframeTimer > 0 && Math.floor(p.iframeTimer * 18) % 2 === 0;
    const frame = Math.floor(time * 8) & 1;

    pctx.save();
    if (blink) pctx.globalAlpha = 0.45;

    // Animated pixel cola rocket flame below raft
    const flameSpr = this.sprites.flame[frame];
    this.drawBlit(pctx, flameSpr, x, y + 16 + (p.dashTimer > 0 ? 4 : 0));
    if (p.dashTimer > 0) {
      this.drawBlit(pctx, flameSpr, x - 9, y + 14);
      this.drawBlit(pctx, flameSpr, x + 9, y + 14);
    }

    // Faceted 16-bit Cola Ice Raft + damage cracks (multi-flavor v1.5 chassis + berry P2!)
    const dmgState = p.maxIce - p.ice >= 2 ? 2 : p.maxIce - p.ice === 1 ? 1 : 0;
    const isP2 = p.playerIndex === 1;
    const raftSet =
      p.chassis === 'zero'
        ? this.sprites.colaIceZero
        : p.chassis === 'lemon'
          ? this.sprites.colaIceLemon
          : isP2
            ? this.sprites.colaIceBerry
            : this.sprites.colaIce;
    if (p.overfizzActive) {
      const auraCol = (Math.floor(time * 16) & 1) === 0 ? '#FFC928' : isP2 ? '#FF66A6' : '#63F2FF';
      drawPxRing(pctx, x, y, 19 + Math.round(p.overfizz * 3), auraCol, true, Math.floor(time * 18));
      if (p.overfizz > 0.5) {
        drawPxRing(pctx, x, y, 23, '#FFF8E8', true, -Math.floor(time * 22));
      }
    }
    this.drawBlit(pctx, raftSet[dmgState], x, y + 1);

    // Great Sea Slug pixel hero sitting atop raft
    const slugSprite = isP2 ? this.sprites.p2Slug[frame] : this.sprites.umiusi[frame];
    this.drawBlit(pctx, slugSprite, x + Math.round(p.bank * 1.5), y - 2);

    // Pixel steam puffs when heating up on Stage 3
    if (p.heat > 45) {
      pctx.fillStyle = '#F4ECD8';
      for (let i = -1; i <= 1; i++) {
        const sy = y - 16 - ((Math.floor(time * 18) + (i + 1) * 5) % 9);
        pctx.fillRect(x + i * 8, sy, 2, 2);
      }
    }
    pctx.restore();

    // Non-humanoid pixel crew mates
    const offsets = this.getCrewOffsets(p.formation, p.focusing);
    p.crew.forEach((cid, i) => {
      const off = offsets[i];
      if (!off) return;
      const cx = px(p.x + off.x);
      const cy = px(p.y + off.y + Math.sin(time * 5 + i * 1.7) * 3);
      if (cid === 'pigeon') {
        this.drawBlit(pctx, this.sprites.pigeon[frame], cx, cy);
      } else if (cid === 'jellyfish') {
        this.drawBlit(pctx, this.sprites.jellyfish[frame], cx, cy);
      } else if (cid === 'pufferfish') {
        this.drawBlit(pctx, this.sprites.pufferfish[p.pufferPuffTimer > 0 ? 1 : 0], cx, cy);
      } else if (cid === 'mantis') {
        this.drawBlit(pctx, this.sprites.mantis[p.mantisPunchTimer > 0 ? 1 : 0], cx, cy);
      } else if (cid === 'heron') {
        this.drawBlit(pctx, this.sprites.heron[p.heronStrikeTimer > 0 ? 1 : 0], cx, cy);
      } else if (cid === 'octopus') {
        this.drawBlit(pctx, this.sprites.octopus[p.octopusPulseTimer > 0 ? 1 : 0], cx, cy);
      }
    });

    // Exact 10px core hitbox pixel indicator in Focus mode or DIP Always-Hitbox
    if (p.focusing || alwaysShowHitbox) {
      const hr = px(PLAYER_HITBOX_R);
      const ringCol = isP2 ? '#FFC928' : '#63F2FF';
      const coreCol = isP2 ? '#FF66A6' : '#E8353E';
      drawPxRing(pctx, x, y, hr + 4 + (frame === 1 ? 1 : 0), ringCol, true, Math.floor(time * 12));
      fillPxDisk(pctx, x, y, hr, '#130D24');
      fillPxDisk(pctx, x, y, Math.max(2, hr - 1), coreCol);
      pctx.fillStyle = '#FFFFFF';
      pctx.fillRect(x - 1, y - 1, 3, 3);
    }
  }

  private drawFizzTether(
    pctx: CanvasRenderingContext2D,
    p1: PlayerState,
    p2: PlayerState,
    time: number,
  ): void {
    const x0 = px(p1.x);
    const y0 = px(p1.y);
    const x1 = px(p2.x);
    const y1 = px(p2.y);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    const nx = -dy / dist;
    const ny = dx / dist;
    const segs = 10;
    const tick = Math.floor(time * 22);

    pctx.save();
    let prevX = x0;
    let prevY = y0;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const jitter =
        i === segs ? 0 : Math.sin(time * 26 + i * 2.3) * 2.6 + ((i + tick) & 1 ? 1.2 : -1.2);
      const curX = Math.round(x0 + dx * t + nx * jitter);
      const curY = Math.round(y0 + dy * t + ny * jitter);
      // Soft wide glow pass + crisp mint/gold dashed arc
      pctx.globalAlpha = 0.35;
      drawPxLine(pctx, prevX, prevY, curX, curY, '#32E6B7', 3);
      pctx.globalAlpha = 0.95;
      const col = ((i + tick) & 1) === 0 ? '#32E6B7' : '#FFC928';
      drawPxLine(pctx, prevX, prevY, curX, curY, col, 1);
      prevX = curX;
      prevY = curY;
    }

    // Pulsing tether node at midpoint
    const mx = Math.round((x0 + x1) / 2);
    const my = Math.round((y0 + y1) / 2);
    pctx.globalAlpha = 0.95;
    drawPxStar(pctx, mx, my, (tick & 1) === 0 ? 3 : 2, '#FFC928');
    pctx.fillStyle = '#FFFFFF';
    pctx.fillRect(mx, my, 1, 1);
    pctx.restore();
  }

  private drawRescueBeacon(
    pctx: CanvasRenderingContext2D,
    p: PlayerState,
    rescuer: PlayerState | null,
    time: number,
  ): void {
    const x = px(p.x);
    const y = px(p.y);
    const tick = Math.floor(time * 14);
    const frame = Math.floor(time * 8) & 1;
    const isP2 = p.playerIndex === 1;
    const progress = Math.max(0, Math.min(1, p.rescueProgress));
    const isQuick = p.downTimer > 0;
    const charging = progress > 0.01;

    // Outer proximity aura at px(COOP_RESCUE_RADIUS) (37px in 270×380 pixel buffer)
    const outerCol = charging
      ? (tick & 1) === 0
        ? '#32E6B7'
        : '#FFC928'
      : isQuick
        ? (tick & 1) === 0
          ? '#FFC928'
          : '#63F2FF'
        : '#63F2FF';
    drawPxRing(pctx, x, y, px(COOP_RESCUE_RADIUS), outerCol, true, tick);

    // Crackling ice-mint Cryo-Tow beam when living partner is within rescue radius
    if (
      rescuer &&
      rescuer.alive &&
      Math.hypot(rescuer.x - p.x, rescuer.y - p.y) <= COOP_RESCUE_RADIUS
    ) {
      const rx0 = px(rescuer.x);
      const ry0 = px(rescuer.y);
      const dx = x - rx0;
      const dy = y - ry0;
      const dist = Math.hypot(dx, dy);
      if (dist >= 2) {
        const nx = -dy / dist;
        const ny = dx / dist;
        const segs = 8;
        const beamTick = Math.floor(time * 22);
        pctx.save();
        let prevX = rx0;
        let prevY = ry0;
        for (let i = 1; i <= segs; i++) {
          const t = i / segs;
          const jitter =
            i === segs
              ? 0
              : Math.sin(time * 26 + i * 2.3) * 2.4 + ((i + beamTick) & 1 ? 1.1 : -1.1);
          const curX = Math.round(rx0 + dx * t + nx * jitter);
          const curY = Math.round(ry0 + dy * t + ny * jitter);
          pctx.globalAlpha = 0.35;
          drawPxLine(pctx, prevX, prevY, curX, curY, '#32E6B7', 3);
          pctx.globalAlpha = 0.95;
          const col = ((i + beamTick) & 1) === 0 ? '#32E6B7' : '#FFC928';
          drawPxLine(pctx, prevX, prevY, curX, curY, col, 1);
          prevX = curX;
          prevY = curY;
        }
        pctx.restore();
      }
    }

    // Inner Cryo-Bubble Capsule (radius 15 in pixel coords)
    fillPxDisk(
      pctx,
      x,
      y,
      15,
      isP2 ? 'rgba(255, 102, 166, 0.24)' : 'rgba(99, 242, 255, 0.24)',
    );

    // Bobbing dimmed mini slug sprite inside bubble
    const bobY = Math.round(Math.sin(time * 5) * 1.5);
    pctx.save();
    pctx.globalAlpha = 0.65;
    this.drawBlit(pctx, isP2 ? this.sprites.p2Slug[frame] : this.sprites.umiusi[frame], x, y + bobY);
    pctx.restore();

    // Crisp bubble rim + upper-left specular pixel highlight glint
    drawPxRing(pctx, x, y, 15, isP2 ? '#FF99C8' : '#63F2FF', false);
    pctx.fillStyle = '#FFFFFF';
    const plotGlint = (gx: number, gy: number, gw: number, gh: number): void => {
      if (gx + gw > 0 && gx < PIX_W && gy + gh > 0 && gy < PIX_H) {
        const x0 = Math.max(0, gx);
        const y0 = Math.max(0, gy);
        const x1 = Math.min(PIX_W, gx + gw);
        const y1 = Math.min(PIX_H, gy + gh);
        if (x1 > x0 && y1 > y0) pctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
    };
    plotGlint(x - 8, y - 7, 2, 2);
    plotGlint(x - 6, y - 9, 3, 1);
    plotGlint(x - 9, y - 5, 1, 2);

    // Filling rescue progress arc at radius 18..19 in bright mint-gold
    if (charging) {
      const steps = Math.max(6, Math.round(progress * 96));
      for (let i = 0; i <= steps; i++) {
        const a = -Math.PI / 2 + (i / 96) * Math.PI * 2;
        const col = (i & 3) < 2 ? '#32E6B7' : '#FFC928';
        pctx.fillStyle = col;
        for (const rr of [18, 19]) {
          const rx = Math.round(x + Math.cos(a) * rr);
          const ry = Math.round(y + Math.sin(a) * rr);
          if (rx >= 0 && rx < PIX_W && ry >= 0 && ry < PIX_H) {
            pctx.fillRect(rx, ry, 1, 1);
          }
        }
      }
    }
  }

  private drawCoopPlayerTag(ctx: CanvasRenderingContext2D, p: PlayerState): void {
    const isP2 = p.playerIndex === 1;
    const tag = isP2 ? '2P' : '1P';
    const x = Math.max(20, Math.min(GAME_W - 20, p.x));
    const y = Math.min(GAME_H - 42, p.y + 44);
    ctx.save();
    ctx.font = '900 10px ui-monospace, "SF Mono", "Menlo", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(13, 9, 26, 0.86)';
    ctx.strokeStyle = isP2 ? PALETTE.slugCoral : PALETTE.iceCyan;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 7, 26, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isP2 ? PALETTE.slugCoral : PALETTE.iceCyan;
    ctx.fillText(tag, x, y + 0.5);
    ctx.restore();
  }

  private drawRescueBeaconLabel(
    ctx: CanvasRenderingContext2D,
    p: PlayerState,
    hintText: string,
    chargingText: string,
    quickHint: string,
    time: number,
  ): void {
    const isP2 = p.playerIndex === 1;
    const tag = isP2 ? '2P' : '1P';
    const flash = (Math.floor(time * 8) & 1) === 0;

    let label: string;
    let borderCol: string;
    let textCol: string;
    if (p.rescueProgress > 0.02) {
      label = `${tag} ${chargingText} ${Math.round(Math.min(1, p.rescueProgress) * 100)}%`;
      borderCol = '#32E6B7';
      textCol = '#32E6B7';
    } else if (p.downTimer > 0) {
      label = `${tag} ${hintText} · ${quickHint} ${Math.max(1, Math.ceil(p.downTimer))}s`;
      borderCol = flash ? PALETTE.archYellow : PALETTE.iceCyan;
      textCol = flash ? PALETTE.archYellow : PALETTE.iceCyan;
    } else {
      label = `${tag} ${hintText}`;
      borderCol = PALETTE.iceCyan;
      textCol = PALETTE.iceCyan;
    }

    ctx.save();
    ctx.font = '900 10px "Arial Black", "PingFang SC", ui-monospace, monospace';
    const w = Math.max(84, this.measureCached(ctx, label) + 14);
    const x = Math.max(w / 2 + 6, Math.min(GAME_W - w / 2 - 6, p.x));
    const y = Math.max(52, p.y - 54);

    ctx.fillStyle = 'rgba(19, 13, 36, 0.92)';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 10, w, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textCol;
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }

  private drawTollGateBeams(pctx: CanvasRenderingContext2D, enemies: readonly Enemy[], time: number): void {
    const tick = Math.floor(time * 18);
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.kind !== 'toll-barrier' || a.tollGroupId === undefined || a.hp <= 0) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.kind !== 'toll-barrier' || b.tollGroupId !== a.tollGroupId || b.hp <= 0) continue;
        const x0 = px(Math.min(a.x, b.x));
        const x1 = px(Math.max(a.x, b.x));
        const ly = px((a.y + a.knockbackY + b.y + b.knockbackY) * 0.5);
        if (a.tollDashed || b.tollDashed) {
          // Gate already dashed through: pulsing dashed cyan/amber trail
          for (let sx = x0; sx <= x1; sx += 8) {
            pctx.fillStyle = ((sx + tick) & 1) === 0 ? '#63F2FF' : '#FFC928';
            pctx.fillRect(sx, ly - 1, Math.min(4, x1 - sx + 1), 2);
          }
        } else {
          // Live crimson/gold laser bar connecting paired toll barriers
          const w = Math.max(1, x1 - x0 + 1);
          pctx.fillStyle = '#130D24';
          pctx.fillRect(x0, ly - 3, w, 6);
          pctx.fillStyle = (tick & 1) === 0 ? '#FF4D3D' : '#E8353E';
          pctx.fillRect(x0, ly - 2, w, 4);
          pctx.fillStyle = (tick & 1) === 0 ? '#FFC928' : '#FFF6D6';
          pctx.fillRect(x0, ly - 1, w, 2);
        }
      }
    }
  }

  private drawEnemy(pctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
    const x = px(e.x);
    const y = px(e.y + e.knockbackY);
    const frame = Math.floor(time * 6 + e.id) & 1;
    const flash = e.isMidBoss ? isBossFlashActive(e.hitFlash, time) : e.hitFlash > 0;

    // Flare-mirror laser telegraph & pixel beam
    if (e.kind === 'flare-mirror' && (e.laserWarn > 0 || e.laserFire > 0)) {
      const ex = x + Math.cos(e.laserAngle) * 320;
      const ey = y + Math.sin(e.laserAngle) * 320;
      if (e.laserWarn > 0) {
        drawPxLine(pctx, x, y, ex, ey, Math.floor(time * 16) % 2 === 0 ? '#FFC928' : '#E8353E', 1);
      } else {
        drawPxLine(pctx, x, y, ex, ey, '#130D24', 10);
        drawPxLine(pctx, x, y, ex, ey, '#FF4D3D', 7);
        drawPxLine(pctx, x, y, ex, ey, '#FFC928', 4);
        drawPxLine(pctx, x, y, ex, ey, '#FFFFFF', 2);
      }
    }

    // Mid-boss pixel wing pods behind enemy sprite
    if (e.isMidBoss) {
      pctx.fillStyle = '#130D24';
      pctx.fillRect(x - 21, y - 6, 42, 12);
      pctx.fillStyle = flash ? '#FFE8A3' : '#D99414';
      pctx.fillRect(x - 20, y - 5, 40, 10);
      pctx.fillStyle = '#FFC928';
      pctx.fillRect(x - 19, y - 3, 8, 4);
      pctx.fillRect(x + 11, y - 3, 8, 4);
    }

    if (e.kind === 'hauler') {
      // Shimmering pixel tractor-beam cone
      pctx.fillStyle = 'rgba(99, 242, 255, 0.32)';
      pctx.fillRect(x - 5, y - 9, 10, 10);
      this.drawBlit(pctx, this.sprites.archMini, x, y - 10);
      this.drawBlit(pctx, flash ? this.sprites.saucerFlash[frame] : this.sprites.saucer[frame], x, y + 3);
    } else if (e.kind === 'snail') {
      this.drawBlit(pctx, flash ? this.sprites.snailFlash[frame] : this.sprites.snail[frame], x, y);
    } else if (e.kind === 'ketchup') {
      this.drawBlit(pctx, flash ? this.sprites.ketchupFlash[frame] : this.sprites.ketchup[frame], x, y);
    } else if (e.kind === 'fryer') {
      this.drawBlit(pctx, flash ? this.sprites.fryerFlash[frame] : this.sprites.fryer[frame], x, y);
    } else if (e.kind === 'cheese-guard') {
      this.drawBlit(
        pctx,
        flash ? this.sprites.saucerHelmetFlash[frame] : this.sprites.saucerHelmet[frame],
        x,
        y - 1,
      );
      if (e.shieldHp > 0) {
        // Chunky pixel cheddar shield arc
        pctx.fillStyle = '#130D24';
        pctx.fillRect(x - 14, y + 7, 28, 7);
        pctx.fillStyle = '#FFCA3A';
        pctx.fillRect(x - 13, y + 8, 26, 4);
        pctx.fillStyle = '#FFF6D6';
        pctx.fillRect(x - 12, y + 8, 12, 1);
        pctx.fillRect(x - 7, y + 12, 3, 2);
        pctx.fillRect(x + 4, y + 12, 3, 3);
      }
    } else if (e.kind === 'cone') {
      this.drawBlit(pctx, flash ? this.sprites.coneFlash : this.sprites.cone, x, y);
    } else if (e.kind === 'elite-slug') {
      this.drawBlit(pctx, flash ? this.sprites.eliteWingsFlash : this.sprites.eliteWings, x, y + 2);
      this.drawBlit(
        pctx,
        flash ? this.sprites.saucerHelmetFlash[frame] : this.sprites.saucerHelmet[frame],
        x,
        y,
      );
    } else if (e.kind === 'flare-mirror') {
      this.drawBlit(
        pctx,
        flash ? this.sprites.flareMirrorFlash[frame] : this.sprites.flareMirror[frame],
        x,
        y,
      );
    } else if (e.kind === 'order-drone') {
      this.drawBlit(
        pctx,
        flash ? this.sprites.orderDroneFlash[frame] : this.sprites.orderDrone[frame],
        x,
        y,
      );
    } else if (e.kind === 'delivery-van') {
      this.drawBlit(
        pctx,
        flash ? this.sprites.deliveryVanFlash[frame] : this.sprites.deliveryVan[frame],
        x,
        y,
      );
    } else if (e.kind === 'toll-barrier') {
      this.drawBlit(
        pctx,
        flash ? this.sprites.tollBarrierFlash[frame] : this.sprites.tollBarrier[frame],
        x,
        y,
      );
    }

    if (e.isMidBoss) {
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      pctx.fillStyle = '#130D24';
      pctx.fillRect(x - 20, y - 20, 40, 5);
      pctx.fillStyle = ratio > 0.35 ? '#FFC928' : '#FF4D3D';
      pctx.fillRect(x - 19, y - 19, Math.round(38 * ratio), 3);
    }

    if (e.slowTimer > 0) {
      drawPxRing(pctx, x, y, 13, '#63F2FF', true, Math.floor(time * 10));
    }
    if (e.venomTimer > 0) {
      drawVenomRing(pctx, x, y, Math.max(12, px(e.r) + 3), time);
    }
  }

  private drawBoss(pctx: CanvasRenderingContext2D, b: BossState, time: number): void {
    const x = px(b.x);
    const y = px(b.y + Math.sin(time * 3) * 4);
    const flash = isBossFlashActive(b.hitFlash, time);

    // Laser warning / beam
    if (b.laserState === 'warn') {
      const lx = px(b.laserX);
      pctx.fillStyle = 'rgba(255, 201, 40, 0.22)';
      pctx.fillRect(lx - 12, y + 14, 24, PIX_H - y);
      for (let yy = y + 14; yy < PIX_H; yy += 8) {
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(lx - 1, yy, 2, 4);
      }
    } else if (b.laserState === 'fire') {
      const lx = px(b.laserX);
      pctx.fillStyle = '#130D24';
      pctx.fillRect(lx - 16, y + 13, 32, PIX_H - y);
      pctx.fillStyle = '#FF4D3D';
      pctx.fillRect(lx - 14, y + 13, 28, PIX_H - y);
      pctx.fillStyle = '#FFCA3A';
      pctx.fillRect(lx - 9, y + 13, 18, PIX_H - y);
      pctx.fillStyle = '#FFFFFF';
      pctx.fillRect(lx - 4, y + 13, 8, PIX_H - y);
    }

    if (b.kind === 'hauler-boss') {
      // Animated pixel thruster flames
      const fh = 5 + (Math.floor(time * 16) & 1) * 3;
      for (const sx of [-20, 20]) {
        pctx.fillStyle = '#FF7D2E';
        pctx.fillRect(x + sx - 3, y + 22, 6, fh);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(x + sx - 2, y + 22, 4, fh - 2);
      }
      this.drawBlit(pctx, flash ? this.sprites.haulerBossFlash : this.sprites.haulerBoss, x, y - 2);
    } else if (b.kind === 'burger-boss') {
      const fh = 5 + (Math.floor(time * 16) & 1) * 3;
      for (const sx of [-18, 18]) {
        pctx.fillStyle = '#FF7D2E';
        pctx.fillRect(x + sx - 3, y + 21, 6, fh);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(x + sx - 1, y + 21, 2, fh - 2);
      }
      this.drawBlit(pctx, flash ? this.sprites.burgerBossFlash : this.sprites.burgerBoss, x, y);
      for (const pt of b.parts) {
        if (!pt.alive) continue;
        const tx = x + px(pt.offsetX);
        const ty = y + px(pt.offsetY);
        this.drawBlit(
          pctx,
          isBossFlashActive(pt.hitFlash, time)
            ? this.sprites.burgerTurretFlash
            : this.sprites.burgerTurret,
          tx,
          ty,
        );
        if (pt.venomTimer > 0) {
          drawVenomRing(pctx, tx, ty, px(pt.r) + 3, time);
        }
        const ratio = Math.max(0, Math.min(1, pt.hp / pt.maxHp));
        pctx.fillStyle = '#130D24';
        pctx.fillRect(tx - 12, ty + 14, 24, 4);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(tx - 11, ty + 15, Math.round(22 * ratio), 2);
      }
    } else if (b.kind === 'drive-thru-boss') {
      const fh = 5 + (Math.floor(time * 16) & 1) * 3;
      for (const sx of [-19, 19]) {
        pctx.fillStyle = '#FF7D2E';
        pctx.fillRect(x + sx - 3, y + 23, 6, fh);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(x + sx - 1, y + 23, 2, fh - 2);
      }
      for (const pt of b.parts) {
        if (!pt.alive) continue;
        const tx = x + px(pt.offsetX);
        const ty = y + px(pt.offsetY);
        pctx.fillStyle = '#5F6C82';
        pctx.fillRect(Math.min(x, tx), ty - 2, Math.abs(x - tx), 4);
      }
      if (Math.abs(b.x - b.targetX) > 10) {
        const txTarget = Math.max(8, Math.min(PIX_W - 8, px(b.targetX)));
        const tyTarget = y - 26;
        const snapFlash = (Math.floor(time * 16) & 1) === 0;
        const snapCol = snapFlash ? '#63F2FF' : '#FFC928';
        const accentCol = snapFlash ? '#FFC928' : '#FFF6D6';
        pctx.fillStyle = '#130D24';
        pctx.fillRect(txTarget - 7, tyTarget - 4, 3, 9);
        pctx.fillRect(txTarget + 4, tyTarget - 4, 3, 9);
        pctx.fillRect(txTarget - 4, tyTarget - 2, 8, 5);
        pctx.fillStyle = snapCol;
        pctx.fillRect(txTarget - 6, tyTarget - 3, 1, 7);
        pctx.fillRect(txTarget - 5, tyTarget - 3, 2, 1);
        pctx.fillRect(txTarget - 5, tyTarget + 3, 2, 1);
        pctx.fillRect(txTarget + 5, tyTarget - 3, 1, 7);
        pctx.fillRect(txTarget + 3, tyTarget - 3, 2, 1);
        pctx.fillRect(txTarget + 3, tyTarget + 3, 2, 1);
        pctx.fillStyle = accentCol;
        pctx.fillRect(txTarget - 3, tyTarget - 1, 2, 2);
        pctx.fillRect(txTarget + 1, tyTarget - 1, 2, 2);
        pctx.fillRect(txTarget - 1, tyTarget + 1, 2, 2);
      }
      if (b.phase >= 2) {
        drawPxRing(pctx, x, y, 42, '#FFC928', true, Math.floor(time * 12));
      }
      if (b.phase >= 3) {
        const pulse = Math.floor(time * 12) & 1;
        drawPxRing(pctx, x, y, 46 + pulse, '#FF4D3D', false);
        drawPxRing(pctx, x, y, 49, '#63F2FF', true, -Math.floor(time * 14));
      }
      this.drawBlit(
        pctx,
        flash ? this.sprites.driveThruBossFlash : this.sprites.driveThruBoss,
        x,
        y,
      );
      for (const pt of b.parts) {
        if (!pt.alive) continue;
        const tx = x + px(pt.offsetX);
        const ty = y + px(pt.offsetY);
        this.drawBlit(
          pctx,
          isBossFlashActive(pt.hitFlash, time)
            ? this.sprites.driveThruHornFlash
            : this.sprites.driveThruHorn,
          tx,
          ty,
        );
        if (pt.venomTimer > 0) {
          drawVenomRing(pctx, tx, ty, px(pt.r) + 3, time);
        }
        const ratio = Math.max(0, Math.min(1, pt.hp / pt.maxHp));
        pctx.fillStyle = '#130D24';
        pctx.fillRect(tx - 12, ty + 14, 24, 4);
        pctx.fillStyle = ratio > 0.35 ? '#FFC928' : '#FF4D3D';
        pctx.fillRect(tx - 11, ty + 15, Math.round(22 * ratio), 2);
      }
    } else if (b.kind === 'tlb-fortress') {
      const fh = 6 + (Math.floor(time * 18) & 1) * 4;
      for (const sx of [-24, 24]) {
        pctx.fillStyle = '#FF7D2E';
        pctx.fillRect(x + sx - 4, y + 29, 8, fh);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(x + sx - 2, y + 29, 4, fh - 2);
      }
      for (const pt of b.parts) {
        if (!pt.alive) continue;
        const tx = x + px(pt.offsetX);
        const ty = y + px(pt.offsetY);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(Math.min(x, tx), Math.min(y, ty), Math.max(3, Math.abs(x - tx)), 3);
      }
      if (b.phase >= 2) {
        drawPxRing(pctx, x, y, 54, '#63F2FF', true, Math.floor(time * 12));
      }
      if (b.phase >= 3) {
        drawPxRing(pctx, x, y, 58, '#FF4D3D', false);
      }
      if (b.phase >= 4) {
        const pulse = Math.floor(time * 14) & 1;
        drawPxRing(pctx, x, y, 60 + pulse * 2, '#FFC928', false);
        drawPxRing(pctx, x, y, 64 + pulse * 2, '#FFF6D6', true, -Math.floor(time * 18));
        drawPxRing(pctx, x, y - 10, 32 + pulse, '#FFC928', true, Math.floor(time * 16));
      }
      this.drawBlit(pctx, flash ? this.sprites.tlbFortressFlash : this.sprites.tlbFortress, x, y);
      for (const pt of b.parts) {
        const tx = x + px(pt.offsetX);
        const ty = y + px(pt.offsetY);
        if (pt.alive) {
          this.drawBlit(
            pctx,
            isBossFlashActive(pt.hitFlash, time)
              ? this.sprites.tlbModuleFlash
              : this.sprites.tlbModule,
            tx,
            ty,
          );
          if (pt.venomTimer > 0) {
            drawVenomRing(pctx, tx, ty, px(pt.r) + 3, time);
          }
          const ratio = Math.max(0, Math.min(1, pt.hp / pt.maxHp));
          const barY = pt.id === 'tlb-core' ? ty + 14 : ty - 18;
          pctx.fillStyle = '#130D24';
          pctx.fillRect(tx - 12, barY, 24, 4);
          pctx.fillStyle = ratio > 0.35 ? '#FFC928' : '#FF4D3D';
          pctx.fillRect(tx - 11, barY + 1, Math.round(22 * ratio), 2);
        } else {
          this.drawBlit(pctx, this.sprites.tlbModuleRuined, tx, ty + 2);
          const smokeY = ty - 3 - (Math.floor(time * 10 + Math.abs(pt.offsetX)) % 10);
          pctx.fillStyle = '#8F849E';
          pctx.fillRect(tx - 3, smokeY, 5, 4);
        }
      }
    } else {
      // Stage 3 Emperor Fortress: flanking destructible Golden Arch Towers + citadel core
      for (const pt of b.parts) {
        const tx = x + px(pt.offsetX);
        const ty = y + px(pt.offsetY);
        if (pt.alive) {
          pctx.fillStyle = '#FFC928';
          pctx.fillRect(Math.min(x, tx), ty + 4, Math.abs(x - tx), 3);
          this.drawBlit(
            pctx,
            isBossFlashActive(pt.hitFlash, time)
              ? this.sprites.archTowerAliveFlash
              : this.sprites.archTowerAlive,
            tx,
            ty - 2,
          );
          if (pt.venomTimer > 0) {
            drawVenomRing(pctx, tx, ty, px(pt.r) + 3, time);
          }
          const ratio = Math.max(0, Math.min(1, pt.hp / pt.maxHp));
          pctx.fillStyle = '#130D24';
          pctx.fillRect(tx - 12, ty - 22, 24, 4);
          pctx.fillStyle = ratio > 0.35 ? '#FFC928' : '#FF4D3D';
          pctx.fillRect(tx - 11, ty - 21, Math.round(22 * ratio), 2);
        } else {
          this.drawBlit(pctx, this.sprites.archTowerRuined, tx, ty + 6);
          const smokeY = ty - 2 - (Math.floor(time * 10 + Math.abs(pt.offsetX)) % 10);
          pctx.fillStyle = '#8F849E';
          pctx.fillRect(tx - 3, smokeY, 5, 4);
        }
      }

      if (b.phase >= 2) {
        drawPxRing(pctx, x, y, 42, '#63F2FF', true, Math.floor(time * 12));
      }
      if (b.phase === 3) {
        drawPxRing(pctx, x, y, 48 + (Math.floor(time * 10) & 1), '#FF4D3D', false);
        drawPxRing(pctx, x, y, 51, '#FFC928', true, -Math.floor(time * 14));
      }
      this.drawBlit(pctx, flash ? this.sprites.emperorBossFlash : this.sprites.emperorBoss, x, y);
    }

    if (b.venomTimer > 0) {
      drawVenomRing(pctx, x, y, px(b.r * 0.85) + 4, time);
    }

    // Invincible phase-shift barrier ring!
    if (b.phaseShiftTimer > 0) {
      const col = Math.floor(time * 22) % 2 === 0 ? '#63F2FF' : '#FFF6D6';
      drawPxRing(pctx, x, y, px(b.r) + 8, col, false);
      drawPxRing(pctx, x, y, px(b.r) + 12, '#FFC928', true, Math.floor(time * 20));
    }
  }

  private drawBullet(
    pctx: CanvasRenderingContext2D,
    b: Bullet,
    time: number,
    highContrast = false,
  ): void {
    const x = px(b.x);
    const y = px(b.y);
    if (b.owner === 'player') {
      if (b.style === 'salt') this.drawBlit(pctx, this.sprites.bSalt, x, y);
      else if (b.style === 'feather') this.drawBlit(pctx, this.sprites.bFeather, x, y);
      else if (b.style === 'jelly-arc') this.drawBlit(pctx, this.sprites.bJelly, x, y);
      else if (b.style === 'puffer-spine') this.drawBlit(pctx, this.sprites.bPuffer, x, y);
      else if (b.style === 'heron-wave') {
        this.drawBlit(pctx, this.sprites.bHeron, x, y);
        if (Math.floor(time * 16 + b.x * 0.1) & 1) {
          pctx.fillStyle = '#FFFFFF';
          pctx.fillRect(x, y - 5, 1, 1);
        }
      } else if (b.style === 'octopus-beam') {
        this.drawBlit(pctx, this.sprites.bOctopus, x, y);
      } else {
        this.drawBlit(pctx, this.sprites.bMantis, x, y);
      }
    } else {
      if (highContrast) {
        const cr = Math.max(4, px(b.r) + 2);
        const pulseCol = (Math.floor(time * 12) & 1) === 0 ? '#00FFFF' : '#FFFFFF';
        this.drawBlit(pctx, this.getHcHaloSprite(cr, pulseCol), x, y);
      }
      if (b.style === 'arch-boom') {
        const frame = Math.floor(time * 12 + b.spin) & 3;
        this.drawBlit(pctx, this.sprites.bArchBoom[frame], x, y);
      } else if (b.style === 'ketchup') {
        this.drawBlit(pctx, this.sprites.bKetchup, x, y);
      } else if (b.style === 'cheese-ring') {
        this.drawBlit(pctx, this.sprites.bCheese, x, y);
      } else if (b.style === 'cone-shot') {
        this.drawBlit(pctx, this.sprites.bCone, x, y);
      } else if (b.style === 'orb-orange') {
        this.drawBlit(pctx, this.sprites.bOrbOrange, x, y);
      } else {
        this.drawBlit(pctx, this.sprites.bOrbRed, x, y);
      }
    }
  }

  private drawPickup(pctx: CanvasRenderingContext2D, pk: Pickup, time: number): void {
    const x = px(pk.x);
    const y = px(pk.y + Math.sin(time * 7 + pk.x * 0.05) * 2);
    if (pk.kind === 'fries') {
      this.drawBlit(pctx, this.sprites.pkFries, x, y);
      if (Math.sin(time * 12 + pk.x) > 0.5) pctx.fillRect(x + 2, y - 5, 1, 1);
    } else if (pk.kind === 'arch') {
      if (Math.floor(time * 8) & 1) drawPxRing(pctx, x, y, 9, '#FFE359', true);
      this.drawBlit(pctx, this.sprites.pkArch, x, y);
    } else if (pk.kind === 'ice') {
      this.drawBlit(pctx, this.sprites.pkIce, x, y);
    } else if (pk.kind === 'soda') {
      this.drawBlit(pctx, this.sprites.pkSoda, x, y);
    } else if (pk.kind === 'power') {
      if (Math.floor(time * 10) & 1) drawPxRing(pctx, x, y, 9, '#FFC928', true);
      this.drawBlit(pctx, this.sprites.pkPower, x, y);
    } else {
      if (Math.floor(time * 8) & 1) drawPxRing(pctx, x, y, 9, '#32E6B7', true);
      this.drawBlit(pctx, this.sprites.pkCrate, x, y);
    }
  }

  private drawFoamZone(pctx: CanvasRenderingContext2D, f: FoamZone): void {
    const a = Math.max(0, f.life / f.maxLife);
    const fx = px(f.x);
    const fy = px(f.y);
    const fr = px(f.r);
    pctx.save();
    pctx.globalAlpha = a * 0.72;
    if (fr === 14) {
      this.drawBlit(pctx, this.foamSprite, fx, fy);
    } else {
      fillPxDisk(pctx, fx, fy, fr, '#C9FAFF', true);
      drawPxRing(pctx, fx, fy, fr, '#63F2FF');
    }
    pctx.restore();
  }

  private drawMuzzleFlash(pctx: CanvasRenderingContext2D, mf: MuzzleFlash): void {
    drawPxStar(pctx, px(mf.x), px(mf.y), Math.max(2, px(mf.r)), '#FFFFFF');
  }

  private drawParticle(pctx: CanvasRenderingContext2D, pt: Particle): void {
    const a = Math.max(0, pt.life / pt.maxLife);
    const x = px(pt.x);
    const y = px(pt.y);
    const r = Math.max(1, px(pt.size));
    if (pt.kind === 'ring') {
      drawPxRing(pctx, x, y, r * (1 + (1 - a) * 2.4), pt.color, a < 0.45);
    } else if (pt.kind === 'fireball') {
      const fr = Math.max(2, Math.round(r * (0.9 + (1 - a) * 0.8)));
      const outer = a > 0.72 ? '#FFFFFF' : a > 0.4 ? '#FFC928' : pt.color;
      this.drawCachedDisk(pctx, x, y, fr + 1, '#130D24');
      this.drawCachedDisk(pctx, x, y, fr, outer);
      if (a > 0.35) this.drawCachedDisk(pctx, x - 1, y - 1, Math.max(1, fr - 2), '#FFF6D6');
    } else if (pt.kind === 'spark') {
      pctx.fillStyle = pt.color;
      pctx.fillRect(x - 1, y - 1, 3, 2);
    } else if (pt.kind === 'star') {
      drawPxStar(pctx, x, y, Math.max(1, r), pt.color);
    } else if (pt.kind === 'shard') {
      pctx.fillStyle = '#130D24';
      pctx.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
      pctx.fillStyle = pt.color;
      pctx.fillRect(x - r + 1, y - r + 1, Math.max(1, r * 2 - 1), Math.max(1, r * 2 - 1));
    } else {
      this.drawCachedDisk(pctx, x, y, r, pt.color, a < 0.4);
    }
  }

  private drawIpoUltimateFX(
    pctx: CanvasRenderingContext2D,
    players: readonly PlayerState[],
    timer: number,
    beamAlpha: number,
    time: number,
    tagSuperActive = false,
  ): void {
    const alivePlayers = players.filter((p) => p.alive);
    const targets = alivePlayers.length > 0 ? alivePlayers : [players[0]];
    const bw = 64 + ((Math.floor(time * 20) & 1) ? 8 : 0);
    const duration = tagSuperActive ? 2.4 : 1.85;
    const progress = Math.max(0, Math.min(1, 1 - timer / duration));

    pctx.save();
    pctx.globalAlpha = beamAlpha * 0.78;
    for (const pl of targets) {
      if (!pl) continue;
      const pxX = px(pl.x);
      const pxY = px(pl.y);
      pctx.fillStyle = tagSuperActive ? '#FF66A6' : '#F5A642';
      pctx.fillRect(pxX - bw / 2, 0, bw, pxY + 6);
      pctx.fillStyle = tagSuperActive ? '#FFC928' : '#63F2FF';
      pctx.fillRect(pxX - bw / 4, 0, bw / 2, pxY + 6);
      pctx.fillStyle = '#FFFFFF';
      pctx.fillRect(pxX - 6, 0, 12, pxY + 6);

      if (tagSuperActive) {
        drawPxRing(pctx, pxX, pxY, Math.max(8, progress * 340), '#FFC928', false);
        drawPxRing(pctx, pxX, pxY, Math.max(6, progress * 315), '#FF66A6', false);
        drawPxRing(pctx, pxX, pxY, Math.max(5, progress * 285), '#FFFFFF', true);
      } else {
        drawPxRing(pctx, pxX, pxY, Math.max(8, progress * 340), '#FFC928', false);
        drawPxRing(pctx, pxX, pxY, Math.max(6, progress * 315), '#FFFFFF', true);
      }
    }
    pctx.restore();
  }

  private drawSpeedLines(pctx: CanvasRenderingContext2D, time: number, color: string): void {
    pctx.fillStyle = color;
    const offset = Math.floor((time * 420) % 60);
    for (let i = 0; i < 12; i++) {
      const x = (i * 23 + Math.floor(offset * 0.25)) % PIX_W;
      const y = ((i * 59 + offset) % (PIX_H + 40)) - 20;
      pctx.fillRect(x, y, 1, 24);
    }
  }

  // ---------- Crisp Native 540×760 Overlays & HUD Typography ----------

  private drawScoreFloat(ctx: CanvasRenderingContext2D, sf: ScoreFloat): void {
    const a = Math.max(0, sf.life / sf.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 2.4);
    ctx.translate(sf.x, sf.y);
    ctx.scale(sf.scale, sf.scale);
    ctx.font = '900 13.5px ui-monospace, "SF Mono", "Menlo", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(sf.text, 0, 0);
    ctx.fillStyle = sf.color;
    ctx.fillText(sf.text, 0, 0);
    ctx.restore();
  }

  private drawComicPopup(ctx: CanvasRenderingContext2D, pop: ComicPopup): void {
    const ratio = pop.life / pop.maxLife;
    const alpha = ratio > 0.25 ? 1 : Math.max(0, ratio / 0.25);
    const popScale = ratio > 0.88 ? pop.scale * (1.22 - (ratio - 0.88) * 1.8) : pop.scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pop.x, pop.y);
    ctx.rotate(pop.tilt);
    ctx.scale(popScale, popScale);

    ctx.font = '900 16px "Arial Black", "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const w = Math.max(52, this.measureCached(ctx, pop.text) + 20);
    ctx.fillStyle = 'rgba(11, 7, 22, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 3, -11, w, 28, 6);
    ctx.fill();

    ctx.fillStyle = pop.bgColor;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -14, w, 28, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0.5);
    ctx.restore();
  }

  private drawSkillBanner(
    ctx: CanvasRenderingContext2D,
    banner: SkillBanner,
    bossBarVisible: boolean,
  ): void {
    const progress = 1 - banner.life / banner.maxLife;
    const alpha = progress > 0.78 ? Math.max(0, (1 - progress) / 0.22) : 1;
    const slideX = progress < 0.12 ? -((0.12 - progress) / 0.12) * 34 : 0;
    const baseY = bossBarVisible ? 88 : 66;
    const hasSub = Boolean(banner.sub);
    const boxH = hasSub ? 46 : 34;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(GAME_W / 2 + slideX, baseY);

    ctx.font = '900 18px "Arial Black", "PingFang SC", system-ui, sans-serif';
    const textW = this.measureCached(ctx, banner.text);
    ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
    const subW = hasSub ? this.measureCached(ctx, banner.sub) : 0;
    const w = Math.max(196, Math.max(textW, subW) + 44);

    ctx.transform(1, 0, -0.14, 1, 0, 0);
    ctx.fillStyle = '#090612';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 4, -boxH / 2 + 4, w, boxH, 7);
    ctx.fill();

    ctx.fillStyle = 'rgba(19, 13, 36, 0.94)';
    ctx.strokeStyle = banner.accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -boxH / 2, w, boxH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.transform(1, 0, 0.14, 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 18px "Arial Black", "PingFang SC", system-ui, sans-serif';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#090612';
    const textY = hasSub ? -7 : 1;
    ctx.strokeText(banner.text, 0, textY);
    ctx.fillStyle = banner.accent;
    ctx.fillText(banner.text, 0, textY);

    if (hasSub) {
      ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
      ctx.fillStyle = PALETTE.cream;
      ctx.fillText(banner.sub, 0, 12);
    }

    ctx.restore();
  }

  private drawLaneSignalBanner(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
    const sig = data.laneSignal;
    if (!sig || sig.phase === 'idle') return;
    const text = sig.kind === 'express' ? data.laneExpressText : data.laneConvoyText;
    if (!text) return;

    const bossBarVisible = Boolean(data.boss && !data.boss.defeatedTimer);
    const y = bossBarVisible ? 92 : 52;
    const isConvoy = sig.kind === 'convoy';
    const flash = (Math.floor(data.time * 12) & 1) === 0;

    ctx.save();
    ctx.font = '900 11px "Arial Black", "PingFang SC", system-ui, sans-serif';
    const w = Math.max(132, Math.min(174, this.measureCached(ctx, text) + 20));
    const cx = Math.max(w / 2 + 6, Math.min(GAME_W - w / 2 - 6, sig.lane * 180 + 90));

    ctx.fillStyle = 'rgba(12, 8, 28, 0.92)';
    ctx.strokeStyle = isConvoy
      ? flash
        ? PALETTE.dinerRed
        : PALETTE.archYellow
      : sig.phase === 'active'
        ? PALETTE.iceCyan
        : '#3BA8D9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, y - 12, w, 24, 5);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isConvoy ? (flash ? PALETTE.archYellow : '#FF6870') : PALETTE.iceCyan;
    ctx.fillText(text, cx, y);
    ctx.restore();
  }

  private drawWarningOverlay(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
    const isTlb = Boolean(data.tlbActive);
    const strobe = 0.5 + 0.5 * Math.sin(data.time * (isTlb ? 22 : 16));
    ctx.save();
    if (isTlb) {
      ctx.fillStyle = `rgba(255, 77, 61, ${0.18 + strobe * 0.22})`;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
      ctx.fillStyle = `rgba(255, 201, 40, ${0.07 + strobe * 0.11})`;
      ctx.fillRect(0, 274, GAME_W, 198);
    } else {
      ctx.fillStyle = `rgba(232, 53, 62, ${0.12 + strobe * 0.16})`;
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }

    const drawHazardTape = (y: number, dir: number) => {
      ctx.fillStyle = isTlb && strobe > 0.65 ? '#FFF6D6' : PALETTE.archYellow;
      ctx.fillRect(0, y, GAME_W, 24);
      ctx.fillStyle = isTlb ? '#4A0B14' : PALETTE.ink;
      const shift = (((data.time * (isTlb ? 125 : 95) * dir) % 36) + 36) % 36;
      for (let x = -40; x < GAME_W + 40; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x + shift, y);
        ctx.lineTo(x + shift + 16, y);
        ctx.lineTo(x + shift + 4, y + 24);
        ctx.lineTo(x + shift - 12, y + 24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(0, y, GAME_W, 2.5);
      ctx.fillRect(0, y + 21.5, GAME_W, 2.5);
    };
    drawHazardTape(274, 1);
    drawHazardTape(448, -1);

    ctx.fillStyle = isTlb ? 'rgba(34, 8, 22, 0.94)' : 'rgba(18, 14, 36, 0.92)';
    ctx.fillRect(0, 298, GAME_W, 150);
    if (isTlb) {
      ctx.strokeStyle = PALETTE.archYellow;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(10, 304, GAME_W - 20, 138);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.68 + strobe * 0.32;
    ctx.font = `900 ${isTlb ? 32 : 40}px "Arial Black", "PingFang SC", system-ui, sans-serif`;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 6;
    ctx.strokeText(`⚠ ${data.warningTitle} ⚠`, GAME_W / 2, 344);
    ctx.fillStyle = isTlb
      ? strobe > 0.5
        ? '#FFF6D6'
        : PALETTE.archYellow
      : strobe > 0.5
        ? PALETTE.archYellow
        : PALETTE.dinerRed;
    ctx.fillText(`⚠ ${data.warningTitle} ⚠`, GAME_W / 2, 344);

    ctx.globalAlpha = 1;
    ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(data.warningSub, GAME_W / 2, 384);

    ctx.font = '900 16px ui-monospace, "SF Mono", "Menlo", monospace';
    ctx.fillStyle = isTlb ? PALETTE.archYellow : PALETTE.iceCyan;
    ctx.fillText(
      `${data.warningBossName}  |  ${data.warningArmorLabel}: ${data.warningBossArmor}`,
      GAME_W / 2,
      418,
    );
    ctx.restore();
  }

  private drawInCrtHud(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
    ctx.save();
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(12, 8, 28, 0.72)';
    ctx.fillRect(0, 0, GAME_W, 30);

    ctx.font = '900 14px ui-monospace, "SF Mono", "Menlo", monospace';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;

    const isReturnLoop = data.loop === 2;
    let stTxt = isReturnLoop
      ? `2-${(data.returnStageIndex ?? 0) + 1} ${data.ly.toFixed(2)}LY`
      : `ST-${data.stageIndex + 1} ${data.ly.toFixed(2)}LY`;
    let stColor: string = isReturnLoop ? PALETTE.archYellow : PALETTE.iceCyan;
    if (data.gameMode === 'boss_rush') {
      const sec = data.runElapsedMs / 1000;
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      const cs = Math.floor((data.runElapsedMs % 1000) / 10);
      stTxt = `BR ${data.bossRushStep + 1}/${data.bossRushTotal} ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
      stColor = PALETTE.archYellow;
    } else if (data.gameMode === 'caravan') {
      const left = Math.max(0, data.caravanTimeLeft);
      const m = Math.floor(left / 60);
      const s = Math.floor(left % 60);
      const cs = Math.floor((left % 1) * 100);
      stTxt = `TIME ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
      stColor = left <= 15 && Math.floor(data.time * 8) % 2 === 0 ? PALETTE.dinerRed : PALETTE.archYellow;
    } else if (data.gameMode === 'daily') {
      stTxt = `DAILY ${data.dailyDate.slice(5)}`;
      stColor = PALETTE.mantisEmerald;
    } else if (data.gameMode === 'practice') {
      stTxt = data.tlbActive ? 'PRACTICE TLB Ω' : `PRACTICE ST-${data.stageIndex + 1}`;
      stColor = PALETTE.gaugeMint;
    }
    if (data.replayPlaying) {
      stTxt = `▶ ${data.replayLabel}`;
      stColor = PALETTE.archYellow;
    }

    if (data.coopActive) {
      ctx.textAlign = 'left';
      const p1Txt = `1P ${String(data.p1Score ?? data.score).padStart(7, '0')}`;
      ctx.strokeText(p1Txt, 12, 16);
      ctx.fillStyle = PALETTE.iceCyan;
      ctx.fillText(p1Txt, 12, 16);

      ctx.textAlign = 'center';
      const hiTxt = `HI ${String(data.hiScore).padStart(7, '0')}`;
      ctx.strokeText(hiTxt, GAME_W / 2, 16);
      ctx.fillStyle = PALETTE.archYellow;
      ctx.fillText(hiTxt, GAME_W / 2, 16);

      ctx.textAlign = 'right';
      const p2Txt = `2P ${String(data.p2Score ?? 0).padStart(7, '0')}`;
      ctx.strokeText(p2Txt, GAME_W - 12, 16);
      ctx.fillStyle = PALETTE.slugCoral;
      ctx.fillText(p2Txt, GAME_W - 12, 16);

      // Shift ST/LY slightly below as compact pill so nothing overlaps boss bar or top bar
      const bossVisible = Boolean(data.boss && !data.boss.defeatedTimer);
      const pillY = bossVisible ? 64 : 40;
      ctx.save();
      ctx.font = '900 10px ui-monospace, "SF Mono", "Menlo", monospace';
      const retTxt = isReturnLoop && !data.replayPlaying ? `${data.returnBadge ?? '◀ RETURN'} ` : '';
      const fullSt = `${retTxt}${stTxt}`;
      const stW = this.measureCached(ctx, fullSt) + 14;
      const pillX = GAME_W - 10 - stW;
      ctx.fillStyle = 'rgba(12, 8, 28, 0.84)';
      ctx.strokeStyle = isReturnLoop ? PALETTE.archYellow : stColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY - 9, stW, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillStyle = stColor;
      ctx.fillText(fullSt, GAME_W - 17, pillY + 0.5);
      ctx.restore();
    } else {
      ctx.textAlign = 'left';
      const scoreTxt = `1UP ${String(data.score).padStart(7, '0')}`;
      ctx.strokeText(scoreTxt, 12, 16);
      ctx.fillStyle = PALETTE.cream;
      ctx.fillText(scoreTxt, 12, 16);

      ctx.textAlign = 'center';
      const hiTxt = `HI ${String(data.hiScore).padStart(7, '0')}`;
      ctx.strokeText(hiTxt, GAME_W / 2, 16);
      ctx.fillStyle = PALETTE.archYellow;
      ctx.fillText(hiTxt, GAME_W / 2, 16);

      ctx.textAlign = 'right';
      ctx.strokeText(stTxt, GAME_W - 12, 16);
      ctx.fillStyle = stColor;
      ctx.fillText(stTxt, GAME_W - 12, 16);

      if (isReturnLoop && !data.replayPlaying) {
        const badgeTxt = data.returnBadge ?? '◀ RETURN';
        const stW = this.measureCached(ctx, stTxt);
        ctx.save();
        ctx.font = '900 10px "Arial Black", "PingFang SC", ui-monospace, monospace';
        const bw = this.measureCached(ctx, badgeTxt) + 12;
        const bx = GAME_W - 12 - stW - 6 - bw;
        ctx.fillStyle = '#FF4D3D';
        ctx.strokeStyle = PALETTE.archYellow;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, 6, bw, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFF6D6';
        ctx.fillText(badgeTxt, bx + bw / 2, 15.5);
        ctx.restore();
      }
    }

    if (data.recentTrophyText) {
      ctx.save();
      ctx.fillStyle = 'rgba(19, 13, 36, 0.94)';
      ctx.strokeStyle = PALETTE.archYellow;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(GAME_W / 2 - 178, 36, 356, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '900 12.5px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.fillStyle = PALETTE.archYellow;
      ctx.fillText(`★ ${data.recentTrophyText}`, GAME_W / 2, 51);
      ctx.restore();
    }

    if (data.boss && !data.boss.defeatedTimer) {
      const bx = 56;
      const bw = GAME_W - 112;
      const by = 38;
      ctx.fillStyle = 'rgba(18, 14, 36, 0.85)';
      ctx.fillRect(bx - 2, by - 2, bw + 4, 14);
      const ratio = Math.max(0, Math.min(1, data.boss.hp / data.boss.maxHp));
      if (!this.bossBarGrad || this.bossBarGradCtx !== ctx) {
        const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        bg.addColorStop(0, PALETTE.dinerRed);
        bg.addColorStop(0.55, PALETTE.orangeHot);
        bg.addColorStop(1, PALETTE.archYellow);
        this.bossBarGrad = bg;
        this.bossBarGradCtx = ctx;
      }
      ctx.fillStyle = data.boss.phaseShiftTimer > 0 ? PALETTE.iceCyan : this.bossBarGrad;
      ctx.fillRect(bx, by, bw * ratio, 10);
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, 10);
      ctx.font = '900 10px ui-monospace, "SF Mono", "Menlo", monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = data.boss.phaseShiftTimer > 0 ? PALETTE.iceCyan : PALETTE.archYellow;
      ctx.fillText(`${data.bossLabel} P${data.boss.phase}/${data.boss.totalPhases}`, bx, by + 20);
    }

    if (data.extendBannerTimer > 0 && Math.floor(data.time * 12) % 2 === 0) {
      ctx.fillStyle = 'rgba(19, 13, 36, 0.92)';
      ctx.strokeStyle = PALETTE.archYellow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(GAME_W / 2 - 140, 62, 280, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '900 16px "Arial Black", "PingFang SC", system-ui, sans-serif';
      ctx.fillStyle = PALETTE.archYellow;
      ctx.fillText(`★ ${data.extendText} ★`, GAME_W / 2, 78);
    }

    if (data.chainCount >= 2 && !data.attractDemo) {
      const high = data.chainCount >= 25;
      ctx.textAlign = 'left';
      ctx.font = '900 22px ui-monospace, "SF Mono", "Menlo", monospace';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 4;
      ctx.strokeText(`${data.chainCount}`, 14, 96);
      ctx.fillStyle = high ? PALETTE.archYellow : PALETTE.gaugeMint;
      ctx.fillText(`${data.chainCount}`, 14, 96);

      ctx.font = '900 10px ui-monospace, "SF Mono", "Menlo", monospace';
      ctx.fillStyle = PALETTE.cream;
      ctx.fillText(data.chainLabel, 14, 113);

      ctx.fillStyle = 'rgba(18, 14, 36, 0.8)';
      ctx.fillRect(14, 120, 74, 6);
      ctx.fillStyle = high ? PALETTE.archYellow : PALETTE.gaugeMint;
      ctx.fillRect(14, 120, 74 * Math.max(0, Math.min(1, data.chainRatio)), 6);
    }

    if (data.attractDemo) {
      if (Math.floor(data.time * 2.6) % 2 === 0) {
        ctx.fillStyle = 'rgba(19, 13, 36, 0.82)';
        ctx.fillRect(0, 126, GAME_W, 38);
        ctx.textAlign = 'center';
        ctx.font = '900 18px "Arial Black", "PingFang SC", system-ui, sans-serif';
        ctx.fillStyle = PALETTE.archYellow;
        ctx.fillText(data.demoBannerText, GAME_W / 2, 146);
      }
      ctx.textAlign = 'center';
      ctx.font = '900 14px ui-monospace, "SF Mono", "Menlo", monospace';
      ctx.fillStyle = PALETTE.cream;
      ctx.fillText(
        `${data.insertCoinText}  ·  ${data.creditLabel} ${String(data.credits).padStart(2, '0')}`,
        GAME_W / 2,
        GAME_H - 42,
      );
    }

    if (data.coopActive && data.players && data.players.length >= 2) {
      const p1 = data.players[0];
      const p2 = data.players[1];
      ctx.fillStyle = 'rgba(12, 8, 28, 0.82)';
      ctx.fillRect(0, GAME_H - 30, GAME_W, 30);

      const drawCoopMiniBar = (
        pl: PlayerState,
        startX: number,
        tag: string,
        accent: string,
      ): void => {
        ctx.textAlign = 'left';
        ctx.font = '900 10px ui-monospace, "SF Mono", "Menlo", monospace';
        ctx.fillStyle = accent;
        ctx.fillText(tag, startX, GAME_H - 14);

        const iceX = startX + 18;
        for (let i = 0; i < pl.maxIce; i++) {
          const filled = pl.alive && i < pl.ice;
          ctx.fillStyle = filled ? accent : 'rgba(255,255,255,0.16)';
          ctx.fillRect(iceX + i * 11, GAME_H - 19, 9, 9);
          if (filled) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.fillRect(iceX + i * 11 + 1, GAME_H - 19 + 1, 2, 2);
          }
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 1;
          ctx.strokeRect(iceX + i * 11, GAME_H - 19, 9, 9);
        }

        const fx = iceX + pl.maxIce * 11 + 6;
        const fw = 68;
        ctx.fillStyle = '#1C1830';
        ctx.fillRect(fx, GAME_H - 19, fw, 9);
        const tagBlink = (Math.floor(data.time * 12) & 1) === 0;
        const fizzFull = pl.fizz >= 100;
        const rescuing = !pl.alive && pl.rescueProgress > 0.02;
        ctx.fillStyle = rescuing
          ? '#32E6B7'
          : !pl.alive
            ? 'rgba(255, 77, 61, 0.35)'
            : data.tagSuperReady
              ? tagBlink
                ? PALETTE.archYellow
                : PALETTE.slugCoral
              : pl.overfizzActive
                ? tagBlink
                  ? PALETTE.archYellow
                  : accent
                : fizzFull
                  ? tagBlink
                    ? PALETTE.archYellow
                    : PALETTE.white
                  : accent;
        if (pl.alive) {
          ctx.fillRect(fx, GAME_H - 19, fw * Math.min(1, pl.fizz / 100), 9);
        } else if (rescuing) {
          ctx.fillRect(fx, GAME_H - 19, fw * Math.min(1, pl.rescueProgress), 9);
        }
        ctx.strokeStyle = rescuing
          ? '#32E6B7'
          : data.tagSuperReady
            ? PALETTE.archYellow
            : pl.alive
              ? PALETTE.cream
              : PALETTE.dinerRed;
        ctx.lineWidth = 1;
        ctx.strokeRect(fx, GAME_H - 19, fw, 9);

        ctx.textAlign = 'left';
        ctx.font = '900 9.5px ui-monospace, "SF Mono", "Menlo", monospace';
        if (!pl.alive) {
          if (rescuing) {
            ctx.fillStyle = '#32E6B7';
            ctx.fillText(`${Math.round(Math.min(1, pl.rescueProgress) * 100)}%`, fx + fw + 4, GAME_H - 14);
          } else {
            ctx.fillStyle = tagBlink ? PALETTE.dinerRed : '#FFA6A9';
            ctx.fillText(data.statusDownText ?? 'DOWN', fx + fw + 4, GAME_H - 14);
          }
        } else {
          ctx.fillStyle =
            data.tagSuperReady || fizzFull || pl.overfizzActive ? PALETTE.archYellow : PALETTE.cream;
          const pctTxt = pl.overfizzActive
            ? 'OVER'
            : fizzFull
              ? 'MAX'
              : `${Math.round(pl.fizz)}%`;
          ctx.fillText(pctTxt, fx + fw + 4, GAME_H - 14);
        }
      };

      drawCoopMiniBar(p1, 10, '1P', PALETTE.iceCyan);
      drawCoopMiniBar(p2, 346, '2P', PALETTE.slugCoral);

      ctx.textAlign = 'center';
      ctx.font = '900 10px ui-monospace, "SF Mono", "Menlo", monospace';
      ctx.fillStyle = PALETTE.archYellow;
      ctx.fillText(
        `★×${data.arches} C${String(data.credits).padStart(2, '0')}`,
        GAME_W / 2,
        GAME_H - 14,
      );
    } else {
      ctx.fillStyle = 'rgba(12, 8, 28, 0.78)';
      ctx.fillRect(0, GAME_H - 28, GAME_W, 28);

      for (let i = 0; i < data.player.maxIce; i++) {
        const filled = i < data.player.ice;
        ctx.fillStyle = filled ? PALETTE.iceCyan : 'rgba(255,255,255,0.16)';
        ctx.fillRect(12 + i * 16, GAME_H - 20, 12, 12);
        if (filled) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(12 + i * 16 + 1, GAME_H - 20 + 1, 2, 2);
        }
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(12 + i * 16, GAME_H - 20, 12, 12);
      }

      const fx = 12 + data.player.maxIce * 16 + 14;
      const fw = 122;
      ctx.fillStyle = '#1C1830';
      ctx.fillRect(fx, GAME_H - 19, fw, 10);
      const fizzFull = data.player.fizz >= 100;
      const isOverfizz = data.player.overfizzActive;
      ctx.fillStyle = isOverfizz
        ? Math.floor(data.time * 14) % 2 === 0
          ? PALETTE.archYellow
          : PALETTE.iceCyan
        : fizzFull
          ? Math.floor(data.time * 10) % 2 === 0
            ? PALETTE.archYellow
            : PALETTE.white
          : PALETTE.colaLight;
      ctx.fillRect(fx, GAME_H - 19, fw * Math.min(1, data.player.fizz / 100), 10);
      if (isOverfizz && data.player.overfizz > 0.02) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(fx, GAME_H - 21, fw * Math.min(1, data.player.overfizz), 2);
      }
      ctx.strokeStyle = isOverfizz ? PALETTE.archYellow : PALETTE.cream;
      ctx.lineWidth = 1;
      ctx.strokeRect(fx, GAME_H - 19, fw, 10);
      ctx.textAlign = 'left';
      ctx.font = '900 10px ui-monospace, "SF Mono", "Menlo", monospace';
      ctx.fillStyle = isOverfizz || fizzFull ? PALETTE.archYellow : PALETTE.cream;
      ctx.fillText(
        isOverfizz
          ? data.overfizzLabel
          : fizzFull
            ? (data.superReadyTag ?? 'MAX [X]')
            : `${Math.round(data.player.fizz)}%`,
        fx + fw + 6,
        GAME_H - 14,
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.archYellow;
      ctx.fillText(
        `★×${data.arches}  M${data.medalStep + 1}  ${data.creditLabel} ${String(data.credits).padStart(2, '0')}`,
        GAME_W - 12,
        GAME_H - 14,
      );
    }

    ctx.restore();
  }
}
