import { GAME_H, GAME_W, PALETTE, PLAYER_HITBOX_R } from '../constants.ts';
import type {
  BgProp,
  BossState,
  Bullet,
  ComicPopup,
  Enemy,
  FoamZone,
  MuzzleFlash,
  Particle,
  Pickup,
  PlayerState,
  ScoreFloat,
  SkillBanner,
  StarSpec,
} from '../types.ts';
import { PixelSpriteBank } from './pixelSprites.ts';

const PIX_SCALE = 2;
const PIX_W = GAME_W / PIX_SCALE; // 270
const PIX_H = GAME_H / PIX_SCALE; // 380

export interface RenderContextData {
  time: number;
  stageIndex: number;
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
}

function px(v: number): number {
  return Math.round(v / PIX_SCALE);
}

function isBossFlashActive(hitFlash: number, time: number): boolean {
  if (hitFlash <= 0) return false;
  if (hitFlash > 0.12) return (Math.floor(time * 24) & 1) === 0;
  return hitFlash > 0.088;
}

/** Draw a crisp integer-pixel circle outline using mid-point steps (zero AA!). */
function drawPxRing(
  pctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  dashed = false,
  phase = 0,
): void {
  const ir = Math.max(1, Math.round(r));
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const steps = Math.max(16, Math.round(ir * 6));
  pctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    if (dashed && ((i + phase) & 7) >= 4) continue;
    const a = (i / steps) * Math.PI * 2;
    const x = icx + Math.round(Math.cos(a) * ir);
    const y = icy + Math.round(Math.sin(a) * ir);
    pctx.fillRect(x, y, 1, 1);
  }
}

/** Draw a filled integer-pixel circle/disk without anti-aliasing. */
function fillPxDisk(
  pctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  dither = false,
): void {
  const ir = Math.round(r);
  const r2 = ir * ir;
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  pctx.fillStyle = color;
  for (let dy = -ir; dy <= ir; dy++) {
    const dxMax = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
    if (!dither) {
      pctx.fillRect(icx - dxMax, icy + dy, dxMax * 2 + 1, 1);
    } else {
      for (let dx = -dxMax; dx <= dxMax; dx++) {
        if (((icx + dx + icy + dy) & 1) === 0) {
          pctx.fillRect(icx + dx, icy + dy, 1, 1);
        }
      }
    }
  }
}

/** Draw a crisp integer-pixel diagonal line (Bresenham). */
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
    pctx.fillRect(ix0 - half, iy0 - half, thickness, thickness);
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

  constructor() {
    this.offCanvas = document.createElement('canvas');
    this.offCanvas.width = PIX_W;
    this.offCanvas.height = PIX_H;
    const g = this.offCanvas.getContext('2d');
    if (!g) throw new Error('Pixel framebuffer context unavailable');
    g.imageSmoothingEnabled = false;
    this.pctx = g;
    this.sprites = new PixelSpriteBank();
  }

  public getCrewOffsets(
    formation: 'wide' | 'focus',
    focusing: boolean,
  ): Array<{ x: number; y: number }> {
    if (formation === 'focus' || focusing) {
      return [
        { x: -24, y: -22 },
        { x: 24, y: -22 },
        { x: -32, y: 12 },
        { x: 32, y: 12 },
      ];
    }
    return [
      { x: -48, y: -8 },
      { x: 48, y: -8 },
      { x: -44, y: 26 },
      { x: 44, y: 26 },
    ];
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

    // 1. Render entire game world onto integer 270×380 pixel-art framebuffer
    this.drawBackground(pctx, data);

    if (data.heatwaveIntensity > 0.01) {
      pctx.fillStyle = `rgba(255, 77, 61, ${0.14 * data.heatwaveIntensity})`;
      pctx.fillRect(0, 0, PIX_W, PIX_H);
    }

    if (data.ipoActiveTimer > 0) {
      this.drawIpoUltimateFX(pctx, data.player, data.ipoActiveTimer, data.ipoBeamAlpha, data.time);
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

    for (const e of data.enemies) {
      this.drawEnemy(pctx, e, data.time);
    }
    if (data.boss) {
      this.drawBoss(pctx, data.boss, data.time);
    }

    this.drawPlayer(pctx, data.player, data.time, data.alwaysShowHitbox);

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

    if (data.player.dashTimer > 0) {
      this.drawSpeedLines(pctx, data.time, '#63F2FF');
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
    this.drawBandedSky(pctx, ['#0B081C', '#100C28', '#151034', '#130D24']);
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

    if (stageIndex === 0) {
      this.drawBandedSky(pctx, ['#0B081C', '#110E2E', '#161742', '#1B2D66', '#1C4888']);
      // Pixel Earth horizon with atmospheric cyan rim & stepped continents
      const ecx = Math.round(PIX_W / 2);
      const ecy = PIX_H + 145;
      fillPxDisk(pctx, ecx, ecy, 212, '#3BA8D9', true);
      fillPxDisk(pctx, ecx, ecy, 206, '#63F2FF');
      fillPxDisk(pctx, ecx, ecy, 204, '#1F67C2');
      // Stepped pixel continents
      const cDrift = Math.round((time * 2) % 30);
      fillPxDisk(pctx, 76 + Math.floor(cDrift * 0.15), PIX_H - 18, 28, '#32A885');
      fillPxDisk(pctx, 108 + Math.floor(cDrift * 0.15), PIX_H - 8, 16, '#27886B');
      fillPxDisk(pctx, 196 - Math.floor(cDrift * 0.12), PIX_H - 22, 32, '#32A885');
      // Blocky pixel clouds
      const drift = Math.round((time * 5) % 40);
      pctx.fillStyle = '#F4ECD8';
      pctx.fillRect(36 + drift, PIX_H - 12, 46, 5);
      pctx.fillRect(46 + drift, PIX_H - 16, 26, 4);
      pctx.fillRect(168 - drift, PIX_H - 9, 52, 5);
      pctx.fillRect(182 - drift, PIX_H - 13, 28, 4);
    } else if (stageIndex === 1) {
      this.drawBandedSky(pctx, ['#120826', '#210D3B', '#37144E', '#521B54', '#6C1E4D']);
      // Dithered amber & magenta Fryer Nebula clouds
      const s1 = Math.round(Math.sin(time * 0.4) * 6);
      fillPxDisk(pctx, 48, 106 + s1, 56, '#D96B27', true);
      fillPxDisk(pctx, 56, 98 + s1, 32, '#F5A642', true);
      fillPxDisk(pctx, 218, 210 - s1, 64, '#C4246A', true);
      fillPxDisk(pctx, 210, 204 - s1, 36, '#FF66A6', true);
    } else {
      this.drawBandedSky(pctx, ['#24061D', '#3D0B28', '#5B1231', '#420F2C', '#1D0A26']);
      // Proxima Centauri red dwarf with pixel flare loops & sunspots
      const pulse = Math.round(Math.sin(time * 1.4) * 3);
      const sx = Math.round(PIX_W / 2);
      const sy = 82;
      drawPxRing(pctx, sx - 76, sy - 4, 24, '#FFC928', false);
      drawPxRing(pctx, sx + 76, sy + 2, 26, '#FF7D2E', false);
      fillPxDisk(pctx, sx, sy, 106 + pulse, '#C4246A', true);
      fillPxDisk(pctx, sx, sy, 88 + pulse, '#E8353E');
      fillPxDisk(pctx, sx - 8, sy - 10, 56, '#FF6842', true);
      fillPxDisk(pctx, sx - 12, sy - 16, 32, '#FF9E3B', true);
      // Stepped pixel sunspots
      pctx.fillStyle = '#7D1219';
      pctx.fillRect(sx + 20, sy + 10, 14, 6);
      pctx.fillRect(sx - 32, sy + 18, 10, 5);
      pctx.fillRect(sx + 8, sy - 28, 12, 4);
      drawPxRing(pctx, sx, sy, 118 + pulse, '#FFC928', true, Math.floor(time * 8));
    }

    // Crisp pixel space highway rails & scrolling center dashes + chevrons
    drawPxLine(pctx, 102, 0, 34, PIX_H, '#25607B', 1);
    drawPxLine(pctx, 168, 0, 236, PIX_H, '#25607B', 1);

    const dashOff = Math.floor((time * 92) % 24);
    pctx.fillStyle = '#4BC4D9';
    for (let y = -24 + dashOff; y < PIX_H + 24; y += 24) {
      pctx.fillRect(PIX_W / 2 - 1, y, 2, 11);
    }
    const chevOff = Math.floor((time * 82) % 46);
    for (let y = -20 + chevOff; y < PIX_H + 20; y += 46) {
      const half = 16 + Math.round((y / PIX_H) * 44);
      drawPxLine(pctx, PIX_W / 2 - half, y + 9, PIX_W / 2, y, '#1D4D66', 1);
      drawPxLine(pctx, PIX_W / 2, y, PIX_W / 2 + half, y + 9, '#1D4D66', 1);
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

    // Faceted 16-bit Cola Ice Raft + damage cracks (multi-flavor v1.5 chassis!)
    const dmgState = p.maxIce - p.ice >= 2 ? 2 : p.maxIce - p.ice === 1 ? 1 : 0;
    const raftSet =
      p.chassis === 'zero'
        ? this.sprites.colaIceZero
        : p.chassis === 'lemon'
          ? this.sprites.colaIceLemon
          : this.sprites.colaIce;
    if (p.overfizzActive) {
      const auraCol = (Math.floor(time * 16) & 1) === 0 ? '#FFC928' : '#63F2FF';
      drawPxRing(pctx, x, y, 19 + Math.round(p.overfizz * 3), auraCol, true, Math.floor(time * 18));
      if (p.overfizz > 0.5) {
        drawPxRing(pctx, x, y, 23, '#FFF8E8', true, -Math.floor(time * 22));
      }
    }
    this.drawBlit(pctx, raftSet[dmgState], x, y + 1);

    // Great Sea Slug pixel hero sitting atop raft
    this.drawBlit(pctx, this.sprites.umiusi[frame], x + Math.round(p.bank * 1.5), y - 2);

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
      }
    });

    // Exact 10px core hitbox pixel indicator in Focus mode or DIP Always-Hitbox
    if (p.focusing || alwaysShowHitbox) {
      const hr = px(PLAYER_HITBOX_R);
      drawPxRing(pctx, x, y, hr + 4 + (frame === 1 ? 1 : 0), '#63F2FF', true, Math.floor(time * 12));
      fillPxDisk(pctx, x, y, hr, '#130D24');
      fillPxDisk(pctx, x, y, Math.max(2, hr - 1), '#E8353E');
      pctx.fillStyle = '#FFFFFF';
      pctx.fillRect(x - 1, y - 1, 3, 3);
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
        const ratio = Math.max(0, Math.min(1, pt.hp / pt.maxHp));
        pctx.fillStyle = '#130D24';
        pctx.fillRect(tx - 12, ty + 14, 24, 4);
        pctx.fillStyle = '#FFC928';
        pctx.fillRect(tx - 11, ty + 15, Math.round(22 * ratio), 2);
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
      else this.drawBlit(pctx, this.sprites.bMantis, x, y);
    } else {
      if (highContrast) {
        const cr = Math.max(4, px(b.r) + 2);
        const pulseCol = (Math.floor(time * 12) & 1) === 0 ? '#00FFFF' : '#FFFFFF';
        drawPxRing(pctx, x, y, cr + 1, '#090612');
        drawPxRing(pctx, x, y, cr, pulseCol);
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
    pctx.save();
    pctx.globalAlpha = a * 0.72;
    fillPxDisk(pctx, px(f.x), px(f.y), px(f.r), '#C9FAFF', true);
    drawPxRing(pctx, px(f.x), px(f.y), px(f.r), '#63F2FF');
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
      fillPxDisk(pctx, x, y, fr + 1, '#130D24');
      fillPxDisk(pctx, x, y, fr, outer);
      if (a > 0.35) fillPxDisk(pctx, x - 1, y - 1, Math.max(1, fr - 2), '#FFF6D6');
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
      fillPxDisk(pctx, x, y, r, pt.color, a < 0.4);
    }
  }

  private drawIpoUltimateFX(
    pctx: CanvasRenderingContext2D,
    player: PlayerState,
    timer: number,
    beamAlpha: number,
    time: number,
  ): void {
    const pxX = px(player.x);
    const pxY = px(player.y);
    const bw = 64 + ((Math.floor(time * 20) & 1) ? 8 : 0);
    pctx.save();
    pctx.globalAlpha = beamAlpha * 0.78;
    pctx.fillStyle = '#F5A642';
    pctx.fillRect(pxX - bw / 2, 0, bw, pxY + 6);
    pctx.fillStyle = '#63F2FF';
    pctx.fillRect(pxX - bw / 4, 0, bw / 2, pxY + 6);
    pctx.fillStyle = '#FFFFFF';
    pctx.fillRect(pxX - 6, 0, 12, pxY + 6);
    const progress = 1 - timer / 1.85;
    drawPxRing(pctx, pxX, pxY, Math.max(8, progress * 340), '#FFC928', false);
    drawPxRing(pctx, pxX, pxY, Math.max(6, progress * 315), '#FFFFFF', true);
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

    const w = Math.max(52, ctx.measureText(pop.text).width + 20);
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
    const textW = ctx.measureText(banner.text).width;
    ctx.font = '800 11px "PingFang SC", system-ui, sans-serif';
    const subW = hasSub ? ctx.measureText(banner.sub).width : 0;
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

  private drawWarningOverlay(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
    const strobe = 0.5 + 0.5 * Math.sin(data.time * 16);
    ctx.save();
    ctx.fillStyle = `rgba(232, 53, 62, ${0.12 + strobe * 0.16})`;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    const drawHazardTape = (y: number, dir: number) => {
      ctx.fillStyle = PALETTE.archYellow;
      ctx.fillRect(0, y, GAME_W, 24);
      ctx.fillStyle = PALETTE.ink;
      const shift = (((data.time * 95 * dir) % 36) + 36) % 36;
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

    ctx.fillStyle = 'rgba(18, 14, 36, 0.92)';
    ctx.fillRect(0, 298, GAME_W, 150);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.68 + strobe * 0.32;
    ctx.font = '900 40px "Arial Black", "PingFang SC", system-ui, sans-serif';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 6;
    ctx.strokeText(`⚠ ${data.warningTitle} ⚠`, GAME_W / 2, 344);
    ctx.fillStyle = strobe > 0.5 ? PALETTE.archYellow : PALETTE.dinerRed;
    ctx.fillText(`⚠ ${data.warningTitle} ⚠`, GAME_W / 2, 344);

    ctx.globalAlpha = 1;
    ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(data.warningSub, GAME_W / 2, 384);

    ctx.font = '900 16px ui-monospace, "SF Mono", "Menlo", monospace';
    ctx.fillStyle = PALETTE.iceCyan;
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
    let stTxt = `ST-${data.stageIndex + 1} ${data.ly.toFixed(2)}LY`;
    let stColor: string = PALETTE.iceCyan;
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
      stTxt = `PRACTICE ST-${data.stageIndex + 1}`;
      stColor = PALETTE.gaugeMint;
    }
    if (data.replayPlaying) {
      stTxt = `▶ ${data.replayLabel}`;
      stColor = PALETTE.archYellow;
    }
    ctx.strokeText(stTxt, GAME_W - 12, 16);
    ctx.fillStyle = stColor;
    ctx.fillText(stTxt, GAME_W - 12, 16);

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
      const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      bg.addColorStop(0, PALETTE.dinerRed);
      bg.addColorStop(0.55, PALETTE.orangeHot);
      bg.addColorStop(1, PALETTE.archYellow);
      ctx.fillStyle = data.boss.phaseShiftTimer > 0 ? PALETTE.iceCyan : bg;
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

    ctx.fillStyle = 'rgba(12, 8, 28, 0.78)';
    ctx.fillRect(0, GAME_H - 28, GAME_W, 28);

    for (let i = 0; i < data.player.maxIce; i++) {
      ctx.fillStyle = i < data.player.ice ? PALETTE.iceCyan : 'rgba(255,255,255,0.16)';
      ctx.fillRect(12 + i * 16, GAME_H - 20, 12, 12);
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
      isOverfizz ? data.overfizzLabel : fizzFull ? 'MAX [X]' : `${Math.round(data.player.fizz)}%`,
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

    ctx.restore();
  }
}
