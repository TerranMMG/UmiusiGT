export type PixelSprite = HTMLCanvasElement;

const OUTLINE = '#130D24';
const FLASH_COLOR = '#FFFDF6';

function mixHex(hex: string, targetHex: string, ratio: number): string {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(targetHex.slice(1), 16);
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * ratio);
  const g = Math.round(ag + (bg - ag) * ratio);
  const bl = Math.round(ab + (bb - ab) * ratio);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function setPx(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

function bakeMatrix(
  rows: readonly string[],
  palette: Record<string, string>,
  flash = false,
): PixelSprite {
  const h = rows.length;
  const w = rows[0].length;
  const [c, ctx] = makeCanvas(w, h);
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = flash ? FLASH_COLOR : palette[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

/**
 * Adds a 1px dark-indigo outline around any filled pixels drawn in a canvas buffer
 * (works with pure integer arrays so it's 100% compatible with headless tests).
 */
class PixelBuf {
  public readonly w: number;
  public readonly h: number;
  private grid: (string | null)[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.grid = new Array(w * h).fill(null);
  }

  public set(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.grid[iy * this.w + ix] = color;
  }

  public get(x: number, y: number): string | null {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return null;
    return this.grid[y * this.w + x];
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        this.set(xx, yy, color);
      }
    }
  }

  public ditherRect(
    x: number,
    y: number,
    w: number,
    h: number,
    c1: string,
    c2: string,
    ratio = 0.5,
  ): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const checker = (xx + yy) & 1;
        if (ratio >= 0.75) {
          this.set(xx, yy, checker === 0 || (xx & 1) === 0 ? c1 : c2);
        } else if (ratio <= 0.25) {
          this.set(xx, yy, checker === 0 && (yy & 1) === 0 ? c1 : c2);
        } else {
          this.set(xx, yy, checker === 0 ? c1 : c2);
        }
      }
    }
  }

  public ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    fillFn: (x: number, y: number, nx: number, ny: number) => string | null,
  ): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          const col = fillFn(x, y, nx, ny);
          if (col) this.set(x, y, col);
        }
      }
    }
  }

  public circle(cx: number, cy: number, r: number, color: string): void {
    this.ellipse(cx, cy, r, r, () => color);
  }

  public outline(color = OUTLINE): void {
    const add: Array<[number, number]> = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== null) continue;
        if (
          this.get(x - 1, y) !== null ||
          this.get(x + 1, y) !== null ||
          this.get(x, y - 1) !== null ||
          this.get(x, y + 1) !== null
        ) {
          add.push([x, y]);
        }
      }
    }
    for (const [x, y] of add) this.set(x, y, color);
  }

  public toCanvas(flash: boolean | 'boss' = false): PixelSprite {
    const [c, ctx] = makeCanvas(this.w, this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.grid[y * this.w + x];
        if (!col) continue;
        let out = col;
        if (flash && col !== OUTLINE) {
          out =
            flash === 'boss'
              ? mixHex(col, '#FFF8E8', 0.36)
              : mixHex(col, FLASH_COLOR, 0.5);
        }
        setPx(ctx, x, y, out);
      }
    }
    return c;
  }
}

function drawArchIntoBuf(
  buf: PixelBuf,
  cx: number,
  topY: number,
  halfW: number,
  archH: number,
  thick: number,
  baseW: number,
  baseH: number,
): void {
  const baseTop = topY + archH - 2;
  // Parabolic single golden arch with 3-shade bevel
  for (let y = topY; y <= baseTop + 1; y++) {
    for (let x = cx - halfW - 1; x <= cx + halfW + 1; x++) {
      const t = (y - topY) / Math.max(1, archH);
      const outer = Math.sqrt(Math.max(0, t)) * halfW;
      const inner = Math.max(0, outer - thick);
      const dx = Math.abs(x - cx);
      if (y === topY && dx <= halfW * 0.35) {
        buf.set(x, y, '#FFF6D6');
      } else if (dx <= outer && dx >= inner) {
        const hi = x < cx && y < topY + archH * 0.55;
        const spec = dx > outer - 1.5 && y < topY + archH * 0.4 && x <= cx;
        buf.set(x, y, spec ? '#FFF6D6' : hi ? '#FFE058' : x > cx + 2 ? '#C9830E' : '#FFC928');
      }
    }
  }
  // Crimson diner base + cream blank sign plate
  const bx = Math.round(cx - baseW / 2);
  buf.rect(bx, baseTop, baseW, baseH, '#A81C24');
  buf.rect(bx + 1, baseTop + 1, baseW - 2, Math.max(1, baseH - 3), '#E8353E');
  buf.rect(bx + 2, baseTop + 1, Math.max(1, baseW - 4), 1, '#FF6870');
  const px = bx + Math.max(2, Math.floor(baseW * 0.16));
  const pw = Math.max(3, baseW - Math.max(4, Math.floor(baseW * 0.32)));
  const py = baseTop + 2;
  const ph = Math.max(2, baseH - 4);
  buf.rect(px, py, pw, ph, '#F4ECD8');
  buf.rect(px, py, pw, 1, '#FFFFFF');
}

function drawLandSlugIntoBuf(
  buf: PixelBuf,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  emperor = false,
): void {
  if (emperor) {
    // High-collared crimson & gold cape behind slug
    for (let y = cy - ry - 5; y <= cy + ry + 1; y++) {
      const spread = y < cy ? rx + 4 - Math.floor((y - (cy - ry - 5)) * 0.4) : rx + 3;
      for (let x = cx - spread; x <= cx + spread; x++) {
        if (y < cy - ry - 1 && Math.abs(x - cx) < rx - 2) continue;
        buf.set(x, y, Math.abs(x - cx) >= spread - 1 ? '#FFC928' : x < cx ? '#E8353E' : '#A81C24');
      }
    }
  }

  // Olive-green 3-tone slug body
  buf.ellipse(cx, cy, rx, ry, (_x, _y, nx, ny) => {
    if (ny > 0.3 && Math.abs(nx) < 0.65) return '#B8D470';
    if (nx > 0.25 || ny > 0.15) return '#567322';
    return '#82A63C';
  });

  // Eyestalks
  const stalkH = Math.max(3, Math.round(ry * 0.85));
  for (const dir of [-1, 1]) {
    const sx = cx + dir * Math.max(2, Math.round(rx * 0.45));
    for (let i = 0; i < stalkH; i++) {
      buf.set(sx + (i > 1 ? dir : 0), cy - ry - i, '#82A63C');
    }
    const ex = sx + dir;
    const ey = cy - ry - stalkH;
    buf.rect(ex - 1, ey - 1, 3, 3, '#FFFFFF');
    buf.set(ex, ey, OUTLINE);
    buf.set(ex - dir, ey - 1, '#3D5416'); // cheeky angry brow
  }

  // Mischievous pixel grin
  for (let x = cx - Math.max(2, Math.floor(rx * 0.4)); x <= cx + Math.max(2, Math.floor(rx * 0.4)); x++) {
    buf.set(x, cy + Math.max(1, Math.floor(ry * 0.25)) + (Math.abs(x - cx) === 0 ? 1 : 0), OUTLINE);
  }

  if (emperor) {
    // Crimson & gold space-overlord dome helmet
    buf.ellipse(cx, cy - ry + 1, rx, Math.max(4, Math.round(ry * 0.7)), (x, _y, _nx, ny) => {
      if (ny > 0.15) return null;
      if (Math.abs(x - cx) <= 1) return '#FFC928';
      return x < cx ? '#E8353E' : '#A81C24';
    });
    buf.rect(cx - rx, cy - ry + 1, rx * 2 + 1, 1, '#FFC928');
  }
}

export class PixelSpriteBank {
  public readonly colaIce: [PixelSprite, PixelSprite, PixelSprite];
  public readonly colaIceZero: [PixelSprite, PixelSprite, PixelSprite];
  public readonly colaIceLemon: [PixelSprite, PixelSprite, PixelSprite];
  public readonly colaIceBerry: [PixelSprite, PixelSprite, PixelSprite];
  public readonly flame: [PixelSprite, PixelSprite];
  public readonly umiusi: [PixelSprite, PixelSprite];
  public readonly p2Slug: [PixelSprite, PixelSprite];

  public readonly pigeon: [PixelSprite, PixelSprite];
  public readonly jellyfish: [PixelSprite, PixelSprite];
  public readonly pufferfish: [PixelSprite, PixelSprite];
  public readonly mantis: [PixelSprite, PixelSprite];
  public readonly heron: [PixelSprite, PixelSprite];
  public readonly octopus: [PixelSprite, PixelSprite];

  public readonly snail: [PixelSprite, PixelSprite];
  public readonly snailFlash: [PixelSprite, PixelSprite];
  public readonly saucer: [PixelSprite, PixelSprite];
  public readonly saucerFlash: [PixelSprite, PixelSprite];
  public readonly saucerHelmet: [PixelSprite, PixelSprite];
  public readonly saucerHelmetFlash: [PixelSprite, PixelSprite];
  public readonly archMini: PixelSprite;
  public readonly archBig: PixelSprite;
  public readonly ketchup: [PixelSprite, PixelSprite];
  public readonly ketchupFlash: [PixelSprite, PixelSprite];
  public readonly fryer: [PixelSprite, PixelSprite];
  public readonly fryerFlash: [PixelSprite, PixelSprite];
  public readonly cone: PixelSprite;
  public readonly coneFlash: PixelSprite;
  public readonly eliteWings: PixelSprite;
  public readonly eliteWingsFlash: PixelSprite;
  public readonly flareMirror: [PixelSprite, PixelSprite];
  public readonly flareMirrorFlash: [PixelSprite, PixelSprite];
  public readonly orderDrone: [PixelSprite, PixelSprite];
  public readonly orderDroneFlash: [PixelSprite, PixelSprite];
  public readonly deliveryVan: [PixelSprite, PixelSprite];
  public readonly deliveryVanFlash: [PixelSprite, PixelSprite];
  public readonly tollBarrier: [PixelSprite, PixelSprite];
  public readonly tollBarrierFlash: [PixelSprite, PixelSprite];

  public readonly haulerBoss: PixelSprite;
  public readonly haulerBossFlash: PixelSprite;
  public readonly burgerBoss: PixelSprite;
  public readonly burgerBossFlash: PixelSprite;
  public readonly burgerTurret: PixelSprite;
  public readonly burgerTurretFlash: PixelSprite;
  public readonly emperorBoss: PixelSprite;
  public readonly emperorBossFlash: PixelSprite;
  public readonly archTowerAlive: PixelSprite;
  public readonly archTowerAliveFlash: PixelSprite;
  public readonly archTowerRuined: PixelSprite;
  public readonly driveThruBoss: PixelSprite;
  public readonly driveThruBossFlash: PixelSprite;
  public readonly driveThruHorn: PixelSprite;
  public readonly driveThruHornFlash: PixelSprite;
  public readonly tlbFortress: PixelSprite;
  public readonly tlbFortressFlash: PixelSprite;
  public readonly tlbModule: PixelSprite;
  public readonly tlbModuleFlash: PixelSprite;
  public readonly tlbModuleRuined: PixelSprite;

  public readonly bSalt: PixelSprite;
  public readonly bFeather: PixelSprite;
  public readonly bJelly: PixelSprite;
  public readonly bPuffer: PixelSprite;
  public readonly bMantis: PixelSprite;
  public readonly bHeron: PixelSprite;
  public readonly bOctopus: PixelSprite;

  public readonly bOrbRed: PixelSprite;
  public readonly bOrbOrange: PixelSprite;
  public readonly bCheese: PixelSprite;
  public readonly bCone: PixelSprite;
  public readonly bKetchup: PixelSprite;
  public readonly bArchBoom: [PixelSprite, PixelSprite, PixelSprite, PixelSprite];

  public readonly pkFries: PixelSprite;
  public readonly pkArch: PixelSprite;
  public readonly pkIce: PixelSprite;
  public readonly pkSoda: PixelSprite;
  public readonly pkCrate: PixelSprite;
  public readonly pkPower: PixelSprite;

  constructor() {
    this.colaIce = [
      this.bakeColaIce(0, 'classic'),
      this.bakeColaIce(1, 'classic'),
      this.bakeColaIce(2, 'classic'),
    ];
    this.colaIceZero = [
      this.bakeColaIce(0, 'zero'),
      this.bakeColaIce(1, 'zero'),
      this.bakeColaIce(2, 'zero'),
    ];
    this.colaIceLemon = [
      this.bakeColaIce(0, 'lemon'),
      this.bakeColaIce(1, 'lemon'),
      this.bakeColaIce(2, 'lemon'),
    ];
    this.colaIceBerry = [
      this.bakeColaIce(0, 'berry'),
      this.bakeColaIce(1, 'berry'),
      this.bakeColaIce(2, 'berry'),
    ];
    this.flame = [this.bakeFlame(0), this.bakeFlame(1)];
    this.umiusi = [this.bakeUmiusi(0), this.bakeUmiusi(1)];
    this.p2Slug = [this.bakeP2Slug(0), this.bakeP2Slug(1)];

    this.pigeon = [this.bakePigeon(0), this.bakePigeon(1)];
    this.jellyfish = [this.bakeJellyfish(0), this.bakeJellyfish(1)];
    this.pufferfish = [this.bakePufferfish(false), this.bakePufferfish(true)];
    this.mantis = [this.bakeMantis(0), this.bakeMantis(1)];
    this.heron = [this.bakeHeron(0), this.bakeHeron(1)];
    this.octopus = [this.bakeOctopus(0), this.bakeOctopus(1)];

    this.snail = [this.bakeSnail(0, false), this.bakeSnail(1, false)];
    this.snailFlash = [this.bakeSnail(0, true), this.bakeSnail(1, true)];
    this.saucer = [this.bakeSaucer(0, false, false), this.bakeSaucer(1, false, false)];
    this.saucerFlash = [this.bakeSaucer(0, false, true), this.bakeSaucer(1, false, true)];
    this.saucerHelmet = [this.bakeSaucer(0, true, false), this.bakeSaucer(1, true, false)];
    this.saucerHelmetFlash = [this.bakeSaucer(0, true, true), this.bakeSaucer(1, true, true)];

    this.archMini = this.bakeArchMini();
    this.archBig = this.bakeArchBig();

    this.ketchup = [this.bakeKetchup(0, false), this.bakeKetchup(1, false)];
    this.ketchupFlash = [this.bakeKetchup(0, true), this.bakeKetchup(1, true)];
    this.fryer = [this.bakeFryer(0, false), this.bakeFryer(1, false)];
    this.fryerFlash = [this.bakeFryer(0, true), this.bakeFryer(1, true)];
    this.cone = this.bakeCone(false);
    this.coneFlash = this.bakeCone(true);
    this.eliteWings = this.bakeEliteWings(false);
    this.eliteWingsFlash = this.bakeEliteWings(true);
    this.flareMirror = [this.bakeFlareMirror(0, false), this.bakeFlareMirror(1, false)];
    this.flareMirrorFlash = [this.bakeFlareMirror(0, true), this.bakeFlareMirror(1, true)];
    this.orderDrone = [this.bakeOrderDrone(0, false), this.bakeOrderDrone(1, false)];
    this.orderDroneFlash = [this.bakeOrderDrone(0, true), this.bakeOrderDrone(1, true)];
    this.deliveryVan = [this.bakeDeliveryVan(0, false), this.bakeDeliveryVan(1, false)];
    this.deliveryVanFlash = [this.bakeDeliveryVan(0, true), this.bakeDeliveryVan(1, true)];
    this.tollBarrier = [this.bakeTollBarrier(0, false), this.bakeTollBarrier(1, false)];
    this.tollBarrierFlash = [this.bakeTollBarrier(0, true), this.bakeTollBarrier(1, true)];

    this.haulerBoss = this.bakeHaulerBoss(false);
    this.haulerBossFlash = this.bakeHaulerBoss(true);
    this.burgerBoss = this.bakeBurgerBoss(false);
    this.burgerBossFlash = this.bakeBurgerBoss(true);
    this.burgerTurret = this.bakeBurgerTurret(false);
    this.burgerTurretFlash = this.bakeBurgerTurret(true);
    this.emperorBoss = this.bakeEmperorBoss(false);
    this.emperorBossFlash = this.bakeEmperorBoss(true);
    this.archTowerAlive = this.bakeArchTowerAlive(false);
    this.archTowerAliveFlash = this.bakeArchTowerAlive(true);
    this.archTowerRuined = this.bakeArchTowerRuined();
    this.driveThruBoss = this.bakeDriveThruBoss(false);
    this.driveThruBossFlash = this.bakeDriveThruBoss(true);
    this.driveThruHorn = this.bakeDriveThruHorn(false);
    this.driveThruHornFlash = this.bakeDriveThruHorn(true);
    this.tlbFortress = this.bakeTlbFortress(false);
    this.tlbFortressFlash = this.bakeTlbFortress(true);
    this.tlbModule = this.bakeTlbModule(false);
    this.tlbModuleFlash = this.bakeTlbModule(true);
    this.tlbModuleRuined = this.bakeTlbModuleRuined();

    this.bSalt = this.bakeSaltBullet();
    this.bFeather = this.bakeFeatherBullet();
    this.bJelly = this.bakeJellyBullet();
    this.bPuffer = this.bakePufferBullet();
    this.bMantis = this.bakeMantisBullet();
    this.bHeron = this.bakeHeronBullet();
    this.bOctopus = this.bakeOctopusBullet();

    this.bOrbRed = this.bakeOrb('#A81C24', '#E8353E', '#FF8880');
    this.bOrbOrange = this.bakeOrb('#B84E16', '#FF7D2E', '#FFE058');
    this.bCheese = this.bakeCheeseBullet();
    this.bCone = this.bakeConeBullet();
    this.bKetchup = this.bakeKetchupBullet();
    this.bArchBoom = [
      this.bakeArchBoom(0),
      this.bakeArchBoom(1),
      this.bakeArchBoom(2),
      this.bakeArchBoom(3),
    ];

    this.pkFries = this.bakePkFries();
    this.pkArch = this.bakePkArch();
    this.pkIce = this.bakePkIce();
    this.pkSoda = this.bakePkSoda();
    this.pkCrate = this.bakePkCrate();
    this.pkPower = this.bakePkPower();
  }

  private bakeColaIce(
    damage: number,
    flavor: 'classic' | 'zero' | 'lemon' | 'berry' = 'classic',
  ): PixelSprite {
    const b = new PixelBuf(32, 30);
    const pal =
      flavor === 'zero'
        ? { rimHi: '#E0FFFF', rimLo: '#32E6B7', c1: '#7589A6', c2: '#3E4B66', c3: '#22273D', c4: '#101221' }
        : flavor === 'lemon'
          ? { rimHi: '#FFFDE0', rimLo: '#63F2FF', c1: '#FFF380', c2: '#FFD13B', c3: '#E6A217', c4: '#996200' }
          : flavor === 'berry'
            ? { rimHi: '#FFFFFF', rimLo: '#63F2FF', c1: '#FF9AC5', c2: '#FF66A6', c3: '#C4246A', c4: '#7A1240' }
            : { rimHi: '#C9FAFF', rimLo: '#63F2FF', c1: '#FFB85C', c2: '#E27C2D', c3: '#B84E16', c4: '#6E2808' };
    // Faceted 16-bit crystal cola ice block
    b.ellipse(16, 15, 13, 12, (x, y, nx, ny) => {
      if (Math.abs(nx) + Math.abs(ny) > 1.48) return null;
      // Frosted bevel rim
      const edge = Math.abs(nx) > 0.78 || Math.abs(ny) > 0.76 || Math.abs(nx) + Math.abs(ny) > 1.28;
      if (edge) {
        return x < 16 && y < 14 ? pal.rimHi : pal.rimLo;
      }
      // 4-shade interior + diagonal facet dithering
      if (x + y < 22) return pal.c1;
      if (x + y < 27) return (x + y) % 2 === 0 ? pal.c1 : pal.c2;
      if (x + y < 35) return (x + y) % 2 === 0 ? pal.c2 : pal.c3;
      return pal.c4;
    });
    // Diagonal white crystal specular glint
    b.rect(8, 7, 5, 2, '#FFFFFF');
    b.set(7, 9, '#C9FAFF');
    b.set(13, 6, '#C9FAFF');
    // Pixel soda bubbles
    b.rect(19, 17, 2, 2, '#F4ECD8');
    b.set(19, 17, '#FFFFFF');
    b.set(11, 18, '#F4ECD8');
    b.set(22, 11, '#F4ECD8');
    // Cracks when damaged
    if (damage >= 1) {
      b.set(6, 14, OUTLINE);
      b.set(7, 14, '#C9FAFF');
      b.set(8, 15, OUTLINE);
      b.set(9, 16, OUTLINE);
      b.set(8, 17, OUTLINE);
      b.set(7, 18, OUTLINE);
    }
    if (damage >= 2) {
      b.set(24, 12, OUTLINE);
      b.set(23, 13, OUTLINE);
      b.set(22, 14, '#C9FAFF');
      b.set(23, 15, OUTLINE);
      b.set(24, 16, OUTLINE);
    }
    b.outline();
    return b.toCanvas();
  }

  private bakeFlame(frame: number): PixelSprite {
    const rows =
      frame === 0
        ? [
            'o.cccc.o',
            'c.cwwc.c',
            '.cwwwwc.',
            '.cyyyyc.',
            '..cyyc..',
            '..oYYo..',
            '...oo...',
            '........',
          ]
        : [
            'c.cccc.c',
            '.cwwwwc.',
            '.cyyyyc.',
            '.cYYYYc.',
            '..cyyc..',
            '..cYYc..',
            '..oYYo..',
            '...oo...',
          ];
    return bakeMatrix(rows, {
      c: '#63F2FF',
      w: '#FFFFFF',
      y: '#FFE058',
      Y: '#FF7D2E',
      o: '#130D24',
    });
  }

  private bakeUmiusi(frame: number): PixelSprite {
    const p: Record<string, string> = {
      k: OUTLINE,
      r: '#FF66A6',
      p: '#FFA6CC',
      b: '#3388FF',
      d: '#1B4AA6',
      l: '#78BEFF',
      y: '#FFE359',
      g: '#D99414',
      G: '#FFC928',
      a: '#F5A642',
      w: '#FFFFFF',
      s: '#3B2C22',
      c: '#63F2FF',
    };
    const f0 = [
      '....k..k....k..k....',
      '...krk..k..k..krk...',
      '...kpk..kkkk..kpk...',
      '....kbkkGGGGkkbk....',
      '...ksgGwaGGwaGgsK...'.replace('K', 'k'),
      '...kkgGaaGGaaGgkk...',
      '..krkbbblbbblbbkrk..',
      '.kpkbblbbbbbbbdbkpk.',
      '.krkbbybbblbbbybkrk.',
      'kpkbbblbbyybbbdbkpk.',
      '.krkbbbbbllbbbdbkrk.',
      '.krkbbbbyybbbbdbkrk.',
      '..krkbbblbbbybbkrk..',
      '.kpkbbbbbbbbbbdbkpk.',
      '..krkbbrckcrbbkrk...',
      '..kpkkrpcrcpcrkpk...',
      '...krkpkkrkpkkrk....',
      '....kkk..kk..kkk....',
    ];
    const f1 = [
      '...k..k......k..k...',
      '..krk...k..k...krk..',
      '...kpk..kkkk..kpk...',
      '....kbkkGGGGkkbk....',
      '...ksgGwaGGwaGgsk...',
      '...kkgGaaGGaaGgkk...',
      '.krkbbbblbbblbbbkrk.',
      '..kpkblbbbbbbbdbkpk.',
      '.krkbbybbblbbbybkrk.',
      '.krkbblbbyybbbdbkrk.',
      'kpkbbbbbbllbbbdbkpk.',
      '.krkbbbbyybbbbdbkrk.',
      '..krkbbblbbbybbkrk..',
      '..krkbbbbbbbbbdbkrk.',
      '.kpkbbbrckcrbbbkpK..'.replace('K', 'k'),
      '..kpkkrpcrcpcrkpk...',
      '...krkpkkrkpkkrk....',
      '....kkk..kk..kkk....',
    ];
    return bakeMatrix(frame === 0 ? f0 : f1, p);
  }

  private bakeP2Slug(frame: number): PixelSprite {
    const p: Record<string, string> = {
      k: OUTLINE,
      r: '#FF66A6',
      d: '#E8357C',
      l: '#FF9AC5',
      m: '#32E6B7',
      M: '#A8FFE4',
      c: '#63F2FF',
      y: '#FFE359',
      t: '#2BB39E',
      g: '#D99414',
      G: '#FFC928',
      a: '#C9FAFF',
      w: '#FFFFFF',
      s: '#3B2C22',
    };
    const f0 = [
      '....k..k....k..k....',
      '...kmk..k..k..kmk...',
      '...kMk..kkkk..kMk...',
      '....ktkkGGGGkktk....',
      '...kstGwaGGwaGtsk...',
      '...kktGaaGGaaGtkk...',
      '..kmkrrrlrrrlrrkmk..',
      '.kMkrrmrrrrrrrdmkMk.',
      '.kmkrryrrrlrrryrkmk.',
      'kMkrrrlrryyrrrdrkMk.',
      '.kmkrrrrrllrrrdrkmk.',
      '.kmkrrrryyrrrrdrkmk.',
      '..kmkrrrlrrryrrkmk..',
      '.kMkrrrrrrrrrrdrkMk.',
      '..kmkrrMckcrMrrkmk..',
      '..kMkkMrcrcrMkkMk...',
      '...kmkMkkrrkkMkmk...',
      '....kkk..kk..kkk....',
    ];
    const f1 = [
      '...k..k......k..k...',
      '..kmk...k..k...kmk..',
      '...kMk..kkkk..kMk...',
      '....ktkkGGGGkktk....',
      '...kstGwaGGwaGtsk...',
      '...kktGaaGGaaGtkk...',
      '..kmkrrrlrrrlrrkmk..',
      '..kMkrlrrrrrrrdmkMk.',
      '.kmkrryrrrlrrryrkmk.',
      '.kmkrrlrryyrrrdrkmk.',
      'kMkrrrrrrllrrrdrkMk.',
      '.kmkrrrryyrrrrdrkmk.',
      '..kmkrrrlrrryrrkmk..',
      '..kmkrrrrrrrrrdrkmk.',
      '.kMkrrrMckcrMrrkMk..',
      '..kMkkMrcrcrMkkMk...',
      '...kmkMkkrrkkMkmk...',
      '....kkk..kk..kkk....',
    ];
    return bakeMatrix(frame === 0 ? f0 : f1, p);
  }

  private bakePigeon(frame: number): PixelSprite {
    const p: Record<string, string> = {
      k: OUTLINE,
      g: '#9AA8BA',
      d: '#4B5568',
      l: '#EDF2F7',
      w: '#FFFFFF',
      t: '#2BB39E',
      r: '#E8353E',
      y: '#FFC928',
      a: '#F5A642',
    };
    const f0 = [
      '.......k..k.......',
      '......kykk........',
      '.....kggggk.......',
      '....kagkkgak......',
      '....kaglkgak......',
      '.....kttttk.......',
      '....krwrwrwrk.....',
      '...kkrwrrrrkrk....',
      '.kkggklllllkgkggk.',
      'kggddglllllgddggk.',
      'kgddggllllllggddgk',
      '.kggkgllllllgkggk.',
      '..kkk.kllllk.kkk..',
      '......kggggk......',
      '.......kkkk.......',
    ];
    const f1 = [
      '.......k..k.......',
      '......kykk........',
      '.....kggggk.......',
      '....kagkkgak......',
      '....kaglkgak......',
      '.....kttttk.......',
      '....krwrwrwrk.....',
      '..kkgkrwrrrrkrggk.',
      '.kgddklllllkgddgk.',
      '.kggdglllllgdggk..',
      '..kggkllllllkggk..',
      '...kk.kllllk.kk...',
      '......kggggk......',
      '.......kkkk.......',
      '..................',
    ];
    return bakeMatrix(frame === 0 ? f0 : f1, p);
  }

  private bakeJellyfish(frame: number): PixelSprite {
    const p: Record<string, string> = {
      k: OUTLINE,
      l: '#C4A1FF',
      d: '#8E68DB',
      c: '#7FF6FF',
      w: '#FFFFFF',
      p: '#FF99DF',
    };
    const f0 = [
      '.....kkkkkk.....',
      '...kkccwwcckk...',
      '..kcccllllccck..',
      '.kcllppllppclck.',
      '.kcllpllplllldk.',
      'kcllkwllwklllddk',
      'kclllllllldllddk',
      '.kkddddddddddkk.',
      '..kc.kl.kl.k.ck.',
      '..k..k..k..k..k.',
      '...k..k..k..k...',
      '..kc.kl..k.k.ck.',
      '...k..k..k..k...',
      '..k...k...k..k..',
    ];
    const f1 = [
      '....kkkkkkkk....',
      '..kkccwwwwcckk..',
      '.kcccllllllccck.',
      '.kcllppllppclck.',
      'kclllpllpllllddk',
      'kcllkwllwklllddk',
      '.kkddddddddddkk.',
      '..k..k..k..k..k.',
      '...kc.kl.kl.ck..',
      '..k..k..k..k..k.',
      '..k...k...k...k.',
      '...kc.kl..k.ck..',
      '..k...k...k..k..',
      '................',
    ];
    return bakeMatrix(frame === 0 ? f0 : f1, p);
  }

  private bakePufferfish(puffed: boolean): PixelSprite {
    const b = new PixelBuf(18, 18);
    const r = puffed ? 6.2 : 5.4;
    // Outlined triangular pixel spikes
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sx = 9 + Math.cos(a) * (r + (puffed ? 2.4 : 1.4));
      const sy = 9 + Math.sin(a) * (r + (puffed ? 2.4 : 1.4));
      b.set(sx, sy, '#FFE8A3');
      b.set(sx + Math.cos(a), sy + Math.sin(a), OUTLINE);
    }
    // Side fan fins
    b.rect(1, 8, 2, 3, '#F59E3B');
    b.rect(15, 8, 2, 3, '#F59E3B');
    // Spherical body
    b.ellipse(9, 9, r, r - 0.3, (x, y, _nx, ny) => {
      if (ny < -0.15) {
        if ((x + y) % 5 === 0) return '#B86614';
        return ny < -0.5 ? '#FFB64D' : '#F59E3B';
      }
      return ny > 0.45 ? '#F0CE7F' : '#FFE8A3';
    });
    // Eyes & blush
    b.rect(6, 7, 2, 2, OUTLINE);
    b.set(6, 7, '#FFFFFF');
    b.rect(11, 7, 2, 2, OUTLINE);
    b.set(11, 7, '#FFFFFF');
    b.set(5, 10, '#FF66A6');
    b.set(13, 10, '#FF66A6');
    b.outline();
    return b.toCanvas();
  }

  private bakeMantis(frame: number): PixelSprite {
    const p: Record<string, string> = {
      k: OUTLINE,
      e: '#2ED8A3',
      d: '#199A73',
      c: '#63F2FF',
      r: '#E8353E',
      o: '#FF6E54',
      w: '#FFFFFF',
      y: '#FFE359',
      b: '#3388FF',
    };
    const punch = frame === 1;
    const rows = punch
      ? [
          '..kcccccccccck..',
          '.kcwwwo..owwwck.',
          '.kkoowk..kwoook.',
          '..kkkyk..kykkk..',
          '....kkrkkrkk....',
          '...krrrrrrrrrk..',
          '...keeceecddkrk.',
          '....keeeedddk...',
          '...keeecceddk...',
          '....keeeekdk....',
          '...keeecceddk...',
          '....keeeeedk....',
          '...koobbbbook...',
          '....kkkkkkkk....',
        ]
      : [
          '....k.k..k.k....',
          '...kykk..kkyk...',
          '....kkrkkrkk....',
          '..kkrrrrrrrrrk..',
          '.kwokrrrrrrrrk..',
          '.koowkeecddkrk..',
          '..kkkeeeedddk...',
          '...keeecceddk...',
          '....keeeekdk....',
          '...keeecceddk...',
          '....keeeeedk....',
          '...koobbbbook...',
          '....kkkkkkkk....',
          '................',
        ];
    return bakeMatrix(rows, p);
  }

  private bakeHeron(frame: number): PixelSprite {
    const p: Record<string, string> = {
      k: OUTLINE,
      n: '#1F2A44',
      N: '#2E3E63',
      w: '#F4F7FA',
      s: '#D6E0EC',
      g: '#6A7B96',
      r: '#E8353E',
      a: '#F5A642',
      b: '#2B3245',
      y: '#FFC928',
      B: '#3388FF',
      c: '#63F2FF',
    };
    const rows =
      frame === 0
        ? [
            '....................',
            '....................',
            '....................',
            '......kkkkkk........',
            '.kkkkkNNNNNNkkk.....',
            'kbbbbNnnNnnnwwwkk...',
            '.kbbbnrNaNnnnkkwwk..',
            '..kbbwsswwwwNnnkkk..',
            '...kkwwwwwwwNnnwwk..',
            '...kwwBBywwNggNnnwk.',
            '..kwwwyBBwggggggNkk.',
            '..kwwwwwwgggggggNk..',
            '..kwwwwwsgggggggNk..',
            '..kwwwwwsggggggNnk..',
            '...kwwwssgggggNnk...',
            '...kwwssssNggnnk....',
            '....ksssssNNNNk.....',
            '.....kkkkkknnk......',
            '......kyk..kyk......',
            '.....kyyk..kyyk.....',
            '......kkk...kkk.....',
            '....................',
          ]
        : [
            '....kkk.............',
            '...kcbbk............',
            '...kcbbbk...........',
            '....kcbNkkk.........',
            '....kcbNnnNkkkk.....',
            '....kNnrNaNnwwwkk...',
            '....kwsswwwNnkkwwk..',
            '....kwwwwwwNnnkkkk..',
            '...kwwBBywNggNnnwwk.',
            '...kwwyBBwcgggggNwk.',
            '..kwwwwwwcggggggNkk.',
            '..kwwwwwsgggggggNk..',
            '..kwwwwwsggggggNnk..',
            '...kwwwssgggggNnk...',
            '...kwwssssNggnnk....',
            '....ksssssNNNNk.....',
            '.....kkkkkknnk......',
            '......kyk..kyk......',
            '.....kyyk..kyyk.....',
            '......kkk...kkk.....',
            '....................',
            '....................',
          ];
    return bakeMatrix(rows, p);
  }

  private bakeOctopus(frame: number): PixelSprite {
    const p: Record<string, string> = {
      k: OUTLINE,
      d: '#4468E0',
      l: '#7C9BFF',
      o: '#F5E1B0',
      w: '#FFFFFF',
      h: '#C8D2E6',
      r: '#E8353E',
      y: '#FFC928',
      b: frame === 0 ? '#3388FF' : '#63F2FF',
      c: frame === 0 ? '#F5E1B0' : '#FFFFFF',
    };
    const rows =
      frame === 0
        ? [
            '.....kkkkkkkkkk.....',
            '...kkhhhhhhhhhhkk...',
            '..khkddddddddddkrkk.',
            '.khkdbbbddbbbddkryrk',
            '.khkdbcbddbcbddkrrk.',
            '.khkdbbbddbbbdbbbdk.',
            'khhkddllllddddbcbdk.',
            'khhkdwwwddwwwdbbbdk.',
            'khhkdkkkddkkkdddddk.',
            '.khkdwwwodwwwoodddk.',
            '.khhkooooooooooodk..',
            '..kkhhkoooooooodk...',
            '....kkdddddddddkk...',
            '...kddoooooooooodk..',
            '.kkddoododddodooddkk',
            'kddkdkdkdkkdkdkdkddk',
            'kokkdkokdkkdkokdkkok',
            '.kkkdkdkdkkdkdkdkkk.',
            '...kokdkokkokdkok...',
            '...kkkokkkkkkokkk...',
            '.....kkk....kkk.....',
            '....................',
          ]
        : [
            '.....kkkkkkkkkk.....',
            '...kkhhhhhhhhhhkk...',
            '..khkddddddddddkrkk.',
            '.khkdbbbddbbbddkryrk',
            '.khkdbcbddbcbddkrrk.',
            '.khkdbbbddbbbdbbbdk.',
            'khhkddcllcddddbcbdk.',
            'khhkdwwwddwwwdbbbdk.',
            'khhkdkkkddkkkdddddk.',
            '.khkdwwwodwwwoodddk.',
            '.khhkooooooooooodk..',
            '..kkhhkoooooooodk...',
            '....kkdddddddddkk...',
            '...kddoooooooooodk..',
            '.kkddoododddodooddkk',
            'kddkdkdkdkkdkdkdkddk',
            'kdokdkdkdkkdkdkdkodk',
            'kkkkokdkokkokdkokkkk',
            '...kkkokdkkdkokkk...',
            '.....kkkdkkdkkk.....',
            '.......kk..kk.......',
            '....................',
          ];
    return bakeMatrix(rows, p);
  }

  private bakeSnail(frame: number, flash: boolean): PixelSprite {
    const b = new PixelBuf(16, 16);
    drawLandSlugIntoBuf(b, 8, 9 + (frame === 1 ? 0 : 0), 5, 4, false);
    if (frame === 1) {
      b.set(4, 2, '#B8D470');
      b.set(12, 2, '#B8D470');
    }
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeSaucer(frame: number, helmet: boolean, flash: boolean): PixelSprite {
    const b = new PixelBuf(24, 18);
    // Slug inside dome
    drawLandSlugIntoBuf(b, 12, 7, 4, 3, false);
    if (helmet) {
      b.rect(8, 3, 9, 2, '#FFC928');
    }
    // Glass dome specular glint
    b.set(8, 4, '#FFFFFF');
    b.set(7, 5, '#C9FAFF');
    // Metallic 2-tone saucer rim
    b.ellipse(12, 11, 10, 4, (x, _y, _nx, ny) => {
      if (Math.abs(ny) < 0.22) return '#E8353E';
      if (ny < 0 && x < 14) return '#DCE6F2';
      if (ny > 0.25) return '#5F6C82';
      return '#9BA8BC';
    });
    // Blinking gold dome lights
    for (let i = -1; i <= 1; i++) {
      const lit = (frame + i + 3) % 2 === 0;
      b.rect(11 + i * 5, 11, 2, 1, lit ? '#FFC928' : '#7A5410');
    }
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeArchMini(): PixelSprite {
    const b = new PixelBuf(18, 16);
    drawArchIntoBuf(b, 9, 2, 6, 8, 2.2, 14, 5);
    b.outline();
    return b.toCanvas();
  }

  private bakeArchBig(): PixelSprite {
    const b = new PixelBuf(38, 30);
    drawArchIntoBuf(b, 19, 2, 15, 19, 4.2, 32, 8);
    b.outline();
    return b.toCanvas();
  }

  private bakeKetchup(frame: number, flash: boolean): PixelSprite {
    const b = new PixelBuf(18, 20);
    // Nozzle flame
    b.rect(8, 16, 2, frame === 0 ? 3 : 2, '#FFC928');
    if (frame === 0) b.set(8, 18, '#FF7D2E');
    // Bottle shell
    for (let y = 2; y <= 15; y++) {
      const half = y < 5 ? 3 : y < 10 ? 6 : Math.max(2, 6 - (y - 10));
      for (let x = 9 - half; x <= 9 + half; x++) {
        b.set(x, y, x > 10 ? '#A81C24' : x < 6 ? '#FF6870' : '#E8353E');
      }
    }
    b.rect(5, 6, 9, 3, '#F4ECD8');
    drawLandSlugIntoBuf(b, 9, 4, 2, 2, false);
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeFryer(frame: number, flash: boolean): PixelSprite {
    const b = new PixelBuf(24, 24);
    // Gold stabilizer fins
    if (frame === 0) {
      b.rect(10, 1, 4, 4, '#FFC928');
      b.rect(10, 19, 4, 4, '#FFC928');
      b.rect(1, 10, 4, 4, '#FFC928');
      b.rect(19, 10, 4, 4, '#FFC928');
    } else {
      b.rect(4, 4, 3, 3, '#FFC928');
      b.rect(17, 4, 3, 3, '#FFC928');
      b.rect(4, 17, 3, 3, '#FFC928');
      b.rect(17, 17, 3, 3, '#FFC928');
    }
    b.ellipse(12, 12, 8.5, 8.5, (x, y) => ((x + y) % 2 === 0 ? '#524666' : '#3C324E'));
    b.ellipse(12, 12, 5.2, 5.2, (x, y) => {
      if (x < 12 && y < 12) return '#FFC928';
      return (x + y) % 2 === 0 ? '#FF7D2E' : '#B84E16';
    });
    b.set(frame === 0 ? 10 : 13, frame === 0 ? 10 : 13, '#FFF6D6');
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeCone(flash: boolean): PixelSprite {
    const b = new PixelBuf(18, 22);
    // Crosshatch waffle cone
    for (let y = 10; y <= 20; y++) {
      const half = Math.max(1, Math.round(((20 - y) / 10) * 6));
      for (let x = 9 - half; x <= 9 + half; x++) {
        b.set(x, y, (x + y) % 3 === 0 ? '#A86E2B' : x < 9 ? '#EBC082' : '#CFA05D');
      }
    }
    // Swirled cream soft serve
    b.ellipse(9, 8, 6, 3, () => '#F4ECD8');
    b.ellipse(9, 5, 4.5, 2.5, () => '#FFFFFF');
    b.rect(8, 1, 3, 3, '#E8353E');
    b.set(8, 1, '#FFFFFF');
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeEliteWings(flash: boolean): PixelSprite {
    const b = new PixelBuf(32, 20);
    for (let i = 0; i < 10; i++) {
      b.rect(4 + i, 12 - Math.floor(i * 0.4), 3, 4, '#E8353E');
      b.rect(25 - i, 12 - Math.floor(i * 0.4), 3, 4, '#E8353E');
    }
    b.rect(3, 13, 3, 2, '#FFC928');
    b.rect(26, 13, 3, 2, '#FFC928');
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeFlareMirror(frame: number, flash: boolean): PixelSprite {
    const b = new PixelBuf(22, 22);
    for (let y = 2; y <= 19; y++) {
      for (let x = 2; x <= 19; x++) {
        const d = Math.abs(x - 10.5) + Math.abs(y - 10.5);
        if (d <= 8.5) {
          b.set(x, y, x < 10 && y < 10 ? '#FF66A6' : d <= 3.5 ? (frame === 0 ? '#FFFFFF' : '#FFC928') : '#C4246A');
        }
      }
    }
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeOrderDrone(frame: number, flash: boolean): PixelSprite {
    const b = new PixelBuf(22, 20);
    // Short side wing-fins
    b.rect(1, 9, 4, 4, '#5F6C82');
    b.rect(17, 9, 4, 4, '#5F6C82');
    b.rect(2, 9, 3, 1, '#DCE6F2');
    b.rect(17, 9, 3, 1, '#DCE6F2');
    b.set(1, 10, '#E8353E');
    b.set(20, 10, '#E8353E');
    // Tiny crimson roof bulb & stalk
    b.rect(10, 4, 2, 2, '#5F6C82');
    b.rect(9, 2, 4, 2, frame === 0 ? '#E8353E' : '#FF6870');
    b.set(10, 2, frame === 0 ? '#FFFFFF' : '#FFC928');
    // Metallic slate chassis
    b.ditherRect(5, 5, 12, 12, '#9BA8BC', '#5F6C82', 0.75);
    b.rect(5, 5, 12, 2, '#DCE6F2');
    b.rect(5, 15, 12, 2, '#3C4659');
    b.rect(5, 13, 12, 2, '#E8353E');
    // Glowing cyan speaker grille/screen (pulses frame 0/1)
    b.rect(7, 7, 8, 6, frame === 0 ? '#3388FF' : '#63F2FF');
    b.rect(8, 8, 6, 4, frame === 0 ? '#63F2FF' : '#C9FAFF');
    for (let gy = 8; gy <= 11; gy += 2) {
      b.rect(8, gy + (frame === 1 ? 1 : 0), 6, 1, frame === 0 ? '#1B4AA6' : '#3388FF');
    }
    b.set(8, 8, '#FFFFFF');
    if (frame === 1) b.rect(10, 9, 2, 2, '#FFFFFF');
    // Bottom hover thruster glow
    b.rect(8, 17, 6, 1, frame === 0 ? '#63F2FF' : '#FFC928');
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeDeliveryVan(frame: number, flash: boolean): PixelSprite {
    const b = new PixelBuf(26, 28);
    // Side armored fender pods
    b.rect(3, 10, 3, 10, '#A81C24');
    b.rect(20, 10, 3, 10, '#A81C24');
    b.rect(3, 10, 2, 5, '#E8353E');
    b.rect(21, 10, 2, 5, '#E8353E');
    // Twin rear thruster nozzles & animated exhaust
    b.rect(7, 22, 4, 2, '#4A3F5C');
    b.rect(15, 22, 4, 2, '#4A3F5C');
    b.rect(8, 22, 2, 1, '#9BA8BC');
    b.rect(16, 22, 2, 1, '#9BA8BC');
    const flameH = frame === 0 ? 3 : 2;
    b.rect(8, 24, 2, flameH, frame === 0 ? '#FF7D2E' : '#FFC928');
    b.rect(16, 24, 2, flameH, frame === 0 ? '#FF7D2E' : '#FFC928');
    if (frame === 0) {
      b.set(8, 24, '#FFF6D6');
      b.set(16, 24, '#FFF6D6');
    } else {
      b.set(9, 24, '#63F2FF');
      b.set(17, 24, '#63F2FF');
    }
    // Sleek crimson/cream armored saucer-van hull (top-down vertical view)
    b.ellipse(13, 13, 8.5, 9.5, (x, y, _nx, ny) => {
      if (ny > 0.72) return '#A81C24';
      if (x < 9 && y < 14) return '#FF6870';
      return x > 16 ? '#A81C24' : '#E8353E';
    });
    // Cream retro cargo roof panel
    b.rect(7, 10, 12, 10, '#F4ECD8');
    b.rect(7, 10, 12, 1, '#FFFFFF');
    b.rect(7, 19, 12, 1, '#DFD2B8');
    // Tinted dark cockpit visor
    b.rect(8, 6, 10, 3, '#22273D');
    b.rect(9, 7, 8, 2, '#3E4B66');
    b.rect(9, 7, 3, 1, '#63F2FF');
    b.set(10, 7, '#FFFFFF');
    // Miniature SINGLE golden arch roof beacon
    drawArchIntoBuf(b, 13, 11, 4, 5, 1.6, 10, 4);
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeTollBarrier(frame: number, flash: boolean): PixelSprite {
    const b = new PixelBuf(24, 18);
    // Tiny top dome beacon
    b.rect(10, 2, 4, 3, frame === 0 ? '#FFC928' : '#FFFFFF');
    b.set(10, 2, '#FFF6D6');
    b.set(13, 3, '#E8353E');
    // Side emitter fins
    b.rect(2, 8, 3, 4, '#E8353E');
    b.rect(19, 8, 3, 4, '#E8353E');
    b.set(2, 9, frame === 0 ? '#FFC928' : '#FF66A6');
    b.set(21, 9, frame === 0 ? '#FFC928' : '#FF66A6');
    // Pylon emitter housing
    b.ditherRect(5, 5, 14, 7, '#9BA8BC', '#5F6C82', 0.5);
    b.rect(5, 5, 14, 2, '#E8353E');
    b.rect(6, 5, 12, 1, '#FF6870');
    // Glowing magenta/gold laser lens node (pulses frame 0/1)
    b.circle(12, 9, 3, '#C4246A');
    b.circle(12, 9, 2, frame === 0 ? '#FF66A6' : '#FFC928');
    b.set(12, 9, frame === 0 ? '#FFC928' : '#FFFFFF');
    b.set(11, 8, '#FFFFFF');
    // Striped hazard base
    for (let y = 12; y <= 15; y++) {
      for (let x = 3; x <= 20; x++) {
        if (y === 12) {
          b.set(x, y, '#A81C24');
        } else {
          b.set(x, y, ((x + y) & 2) === 0 ? '#FFC928' : '#292235');
        }
      }
    }
    b.outline();
    return b.toCanvas(flash);
  }

  private bakeHaulerBoss(flash: boolean): PixelSprite {
    const b = new PixelBuf(70, 50);
    // Big golden arch atop tugboat
    drawArchIntoBuf(b, 35, 2, 20, 22, 5, 42, 8);
    // Twin thruster pods
    b.rect(10, 38, 12, 9, '#4A3F5C');
    b.rect(48, 38, 12, 9, '#4A3F5C');
    // Armored crimson-and-chrome tug hull
    b.ditherRect(6, 22, 58, 18, '#E8353E', '#A81C24', 0.75);
    b.rect(6, 22, 58, 2, '#FF6B73');
    b.rect(10, 30, 50, 6, '#F4ECD8');
    for (let rx = 14; rx <= 54; rx += 10) {
      b.rect(rx, 32, 2, 2, '#FFC928');
    }
    // Captain Slug bridge dome
    drawLandSlugIntoBuf(b, 35, 22, 7, 5, false);
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeBurgerBoss(flash: boolean): PixelSprite {
    const b = new PixelBuf(72, 52);
    // Bottom bun
    b.ellipse(36, 38, 31, 9, (_x, y) => (y > 40 ? '#B57029' : '#E59F4C'));
    // Mechanical grilled patty with orange vents
    b.ditherRect(4, 27, 64, 10, '#6E381E', '#4A2412', 0.5);
    b.rect(10, 30, 8, 3, '#FF7D2E');
    b.rect(54, 30, 8, 3, '#FF7D2E');
    // Melted cheddar drip curtain
    for (let x = 5; x < 67; x++) {
      const drip = 25 + Math.round(Math.abs(Math.sin(x * 0.25)) * 7);
      for (let y = 22; y <= drip; y++) {
        b.set(x, y, y === drip ? '#D99414' : '#FFCA3A');
      }
    }
    // Ruffled green lettuce
    for (let x = 5; x < 67; x++) {
      const h = 21 + ((x >> 1) & 1) * 2;
      b.rect(x, 18, 1, h - 18, (x & 3) === 0 ? '#A6C85A' : '#6A942E');
    }
    // Toasted golden brioche sesame dome
    b.ellipse(36, 20, 29, 17, (x, y, nx, ny) => {
      if (ny > 0) return null;
      if (nx < -0.25 && ny < -0.45) return '#FFD678';
      return (x + y) % 2 === 0 && ny > -0.3 ? '#D98C36' : '#F2B157';
    });
    for (const [sx, sy] of [
      [20, 12],
      [30, 7],
      [42, 8],
      [52, 13],
      [26, 15],
      [46, 15],
    ]) {
      b.rect(sx, sy, 3, 2, '#FFF6D6');
    }
    // Pulsing crimson core cannon
    b.circle(36, 32, 6, '#130D24');
    b.circle(36, 32, 4.5, '#E8353E');
    b.rect(34, 30, 3, 2, '#FFFFFF');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeBurgerTurret(flash: boolean): PixelSprite {
    const b = new PixelBuf(26, 26);
    b.ellipse(13, 13, 10, 10, (_x, y) => (y < 11 ? '#F2B157' : '#C97E2E'));
    b.rect(9, 14, 8, 7, '#E8353E');
    b.rect(11, 16, 4, 2, '#FFFFFF');
    b.rect(9, 7, 2, 1, '#FFF6D6');
    b.rect(15, 7, 2, 1, '#FFF6D6');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeEmperorBoss(flash: boolean): PixelSprite {
    const b = new PixelBuf(96, 58);
    // Rotating chrome radar ears at upper sides
    b.rect(18, 4, 10, 5, '#DCE6F2');
    b.rect(68, 4, 10, 5, '#DCE6F2');
    b.rect(22, 2, 2, 2, '#FFC928');
    b.rect(72, 2, 2, 2, '#FFC928');
    // Grand octagonal crimson-and-gold armored citadel hull
    for (let y = 10; y <= 49; y++) {
      const taper = y < 22 ? (22 - y) * 1.4 : y > 38 ? (y - 38) * 1.5 : 0;
      const lx = Math.round(6 + taper);
      const rx = Math.round(90 - taper);
      for (let x = lx; x <= rx; x++) {
        const border = y < 13 || y > 46 || x < lx + 3 || x > rx - 3;
        if (border) b.set(x, y, (x + y) % 2 === 0 ? '#E8353E' : '#FFC928');
        else b.set(x, y, (x + y) % 2 === 0 ? '#A81C24' : '#7D1219');
      }
    }
    // Riveted gold panel ribs
    for (let x = 22; x <= 74; x += 26) {
      b.rect(x, 12, 2, 36, '#D99414');
    }
    // Central golden-bezel glass command dome
    b.circle(48, 30, 20, '#FFC928');
    b.circle(48, 30, 17, '#A81C24');
    b.circle(48, 30, 15, '#C4246A');
    // Evil Land Slug Emperor in helmet & cape inside dome
    drawLandSlugIntoBuf(b, 48, 32, 9, 7, true);
    // Crisp dome reflection pixels
    b.rect(36, 20, 4, 1, '#FFFFFF');
    b.set(35, 21, '#C9FAFF');
    b.set(34, 22, '#C9FAFF');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeArchTowerAlive(flash: boolean): PixelSprite {
    const b = new PixelBuf(28, 34);
    drawArchIntoBuf(b, 14, 2, 10, 16, 3.2, 22, 8);
    b.rect(7, 25, 14, 6, '#A81C24');
    b.rect(9, 27, 10, 2, '#FFC928');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeArchTowerRuined(): PixelSprite {
    const b = new PixelBuf(28, 18);
    b.rect(5, 8, 18, 7, '#3A3148');
    b.rect(7, 5, 5, 4, '#292235');
    b.rect(16, 6, 4, 3, '#292235');
    b.set(12, 9, '#FF7D2E');
    b.set(14, 11, '#FFC928');
    b.outline();
    return b.toCanvas();
  }

  private bakeDriveThruBoss(flash: boolean): PixelSprite {
    const b = new PixelBuf(88, 58);
    // Twin thruster exhaust ports
    for (const tx of [17, 61]) {
      b.rect(tx, 48, 10, 6, '#4A3F5C');
      b.rect(tx + 1, 48, 8, 2, '#9BA8BC');
      b.rect(tx + 2, 52, 6, 2, '#FF7D2E');
      b.rect(tx + 3, 52, 4, 1, '#FFC928');
    }
    // Wide crimson/cream retro-diner fuselage
    for (let y = 20; y <= 48; y++) {
      const taper = y < 25 ? (25 - y) * 2 : y > 43 ? (y - 43) * 2 : 0;
      const lx = 5 + taper;
      const rx = 82 - taper;
      for (let x = lx; x <= rx; x++) {
        if (y <= 21) b.set(x, y, '#FF6B73');
        else if (y >= 46) b.set(x, y, '#A81C24');
        else b.set(x, y, (x + y) % 2 === 0 ? '#E8353E' : '#C9252E');
      }
    }
    // Cream retro side panels with gold rivets
    b.rect(10, 30, 10, 12, '#F4ECD8');
    b.rect(68, 30, 10, 12, '#F4ECD8');
    b.rect(10, 30, 10, 1, '#FFFFFF');
    b.rect(68, 30, 10, 1, '#FFFFFF');
    b.rect(10, 40, 10, 2, '#DFD2B8');
    b.rect(68, 40, 10, 2, '#DFD2B8');
    for (const rx of [12, 17, 70, 75]) {
      b.set(rx, 32, '#FFC928');
      b.set(rx, 38, '#FFC928');
    }
    // Proud SINGLE parabolic golden arch sign mounted on top
    drawArchIntoBuf(b, 44, 2, 17, 17, 4.2, 38, 7);
    // Striped diner awning rim above window
    for (let x = 18; x <= 69; x++) {
      const stripe = Math.floor((x - 18) / 4) % 2 === 0;
      for (let y = 24; y <= 27; y++) {
        b.set(x, y, y === 27 ? '#FFC928' : stripe ? '#F4ECD8' : '#E8353E');
      }
    }
    // Glowing cyan drive-thru order window frame
    b.rect(21, 28, 46, 18, '#5F6C82');
    b.rect(22, 28, 44, 16, '#1B4AA6');
    b.ditherRect(23, 29, 42, 14, '#3388FF', '#1B4AA6', 0.5);
    for (let sy = 30; sy <= 42; sy += 3) {
      b.rect(23, sy, 42, 1, '#63F2FF');
    }
    // Plump armless olive-green Land Slug manager inside order window
    drawLandSlugIntoBuf(b, 44, 38, 8, 5, false);
    // Tiny retro headset (earpiece + thin mic boom, strictly no arms)
    b.rect(34, 34, 3, 5, '#5F6C82');
    b.rect(35, 35, 2, 3, '#FFC928');
    b.set(37, 39, '#DCE6F2');
    b.rect(38, 40, 3, 1, '#DCE6F2');
    b.set(41, 40, '#FFC928');
    // Window counter ledge & glass reflection
    b.rect(21, 44, 46, 2, '#F4ECD8');
    b.rect(21, 44, 46, 1, '#FFFFFF');
    b.rect(25, 30, 5, 1, '#FFFFFF');
    b.set(24, 31, '#C9FAFF');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeDriveThruHorn(flash: boolean): PixelSprite {
    const b = new PixelBuf(28, 26);
    // Rear crimson/slate mounting bracket
    b.rect(7, 2, 14, 5, '#A81C24');
    b.rect(8, 3, 12, 3, '#E8353E');
    b.set(9, 4, '#FFC928');
    b.set(18, 4, '#FFC928');
    // Angled slate-and-crimson retro speaker horn
    b.ellipse(14, 14, 10, 8, (_x, y, nx, ny) => {
      const dist = Math.sqrt(nx * nx + ny * ny);
      if (dist > 0.86) return y < 14 ? '#E8353E' : '#A81C24';
      if (dist > 0.68) return '#FFC928';
      if (dist > 0.5) return y < 14 ? '#9BA8BC' : '#5F6C82';
      return '#3C4659';
    });
    // Concentric golden ring + glowing cyan core
    b.circle(14, 15, 4.5, '#FFC928');
    b.circle(14, 15, 3.2, '#3388FF');
    b.circle(14, 15, 2, '#63F2FF');
    b.rect(13, 14, 2, 1, '#FFFFFF');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeTlbFortress(flash: boolean): PixelSprite {
    const b = new PixelBuf(104, 68);
    // Twin dorsal radar spires
    for (const sx of [14, 83]) {
      b.rect(sx, 15, 7, 9, '#3E4B66');
      b.rect(sx + 1, 13, 5, 3, '#FFC928');
      b.rect(sx + 2, 11, 3, 2, '#63F2FF');
    }
    // Imposing crimson/gold/indigo command bastion hull
    for (let y = 21; y <= 60; y++) {
      const taper = y < 28 ? (28 - y) * 1.6 : y > 50 ? (y - 50) * 2.2 : 0;
      const lx = Math.round(4 + taper);
      const rx = Math.round(99 - taper);
      for (let x = lx; x <= rx; x++) {
        const edge = x < lx + 4 || x > rx - 4 || y > 56;
        if (edge) {
          b.set(x, y, (x + y) % 2 === 0 ? '#3E4B66' : '#22273D');
        } else if (y < 25) {
          b.set(x, y, '#FFC928');
        } else {
          b.set(x, y, (x + y) % 2 === 0 ? '#E8353E' : '#A81C24');
        }
      }
    }
    // Stepped indigo wing armor & gold rib plating
    b.rect(10, 29, 14, 22, '#22273D');
    b.rect(80, 29, 14, 22, '#22273D');
    b.rect(12, 31, 10, 18, '#3E4B66');
    b.rect(82, 31, 10, 18, '#3E4B66');
    b.rect(14, 34, 6, 4, '#63F2FF');
    b.rect(84, 34, 6, 4, '#63F2FF');
    for (const rx of [25, 77]) {
      b.rect(rx, 26, 2, 30, '#FFC928');
    }
    // Command throne backdrop inside giant arch opening
    b.ellipse(52, 23, 22, 16, (_x, y) => (y < 20 ? '#22193D' : '#3B245E'));
    // GIANT SINGLE parabolic golden arch crowning the fortress
    drawArchIntoBuf(b, 52, 2, 25, 34, 5.5, 56, 8);
    // Smug armless olive-green Chairman Land Slug in crimson-gold helmet & cape
    drawLandSlugIntoBuf(b, 52, 25, 8, 6, true);
    // Lower Omega plasma core maw & thruster ports
    b.rect(22, 57, 12, 6, '#3E4B66');
    b.rect(70, 57, 12, 6, '#3E4B66');
    b.rect(24, 60, 8, 3, '#FF7D2E');
    b.rect(72, 60, 8, 3, '#FF7D2E');
    b.rect(43, 46, 18, 16, '#22273D');
    b.rect(45, 48, 14, 12, '#FFC928');
    b.rect(47, 50, 10, 9, '#3388FF');
    b.rect(49, 52, 6, 6, '#63F2FF');
    b.rect(50, 53, 4, 2, '#FFFFFF');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeTlbModule(flash: boolean): PixelSprite {
    const b = new PixelBuf(26, 26);
    // Crane gantry struts
    b.rect(4, 5, 4, 16, '#3E4B66');
    b.rect(18, 5, 4, 16, '#3E4B66');
    b.rect(4, 5, 4, 2, '#9BA8BC');
    b.rect(18, 5, 4, 2, '#9BA8BC');
    // Armored crimson/indigo reactor housing
    b.ditherRect(6, 7, 14, 15, '#A81C24', '#7D1219', 0.5);
    b.rect(6, 10, 14, 10, '#22273D');
    b.rect(7, 11, 12, 8, '#3E4B66');
    // Single tiny golden arch badge
    drawArchIntoBuf(b, 13, 2, 4, 5, 1.5, 10, 4);
    // Glowing cyan/gold reactor core
    b.circle(13, 16, 4.2, '#FFC928');
    b.circle(13, 16, 3, '#3388FF');
    b.circle(13, 16, 1.8, '#63F2FF');
    b.set(12, 15, '#FFFFFF');
    b.outline();
    return b.toCanvas(flash ? 'boss' : false);
  }

  private bakeTlbModuleRuined(): PixelSprite {
    const b = new PixelBuf(26, 22);
    // Scorched ruined hull & broken crane stubs
    b.rect(4, 11, 18, 8, '#292235');
    b.rect(5, 12, 16, 6, '#3A3148');
    b.rect(5, 7, 4, 5, '#292235');
    b.rect(17, 8, 4, 4, '#292235');
    b.rect(9, 13, 8, 4, '#1D1829');
    b.rect(7, 15, 3, 2, '#7D1219');
    b.set(11, 14, '#FF7D2E');
    b.set(14, 15, '#FFC928');
    b.set(13, 12, '#FF7D2E');
    b.outline();
    return b.toCanvas();
  }

  private bakeSaltBullet(): PixelSprite {
    return bakeMatrix(
      [
        '.kkk.',
        'kcwck',
        'kcwck',
        'kcwck',
        'kcwck',
        'kcwck',
        'kcwck',
        'kcbck',
        '.kkk.',
      ],
      { k: OUTLINE, c: '#63F2FF', w: '#FFFFFF', b: '#3388FF' },
    );
  }

  private bakeFeatherBullet(): PixelSprite {
    return bakeMatrix(
      [
        '..k..',
        '.kwk.',
        '.kwk.',
        'kwtwk',
        'kwtwk',
        '.kwk.',
        '.kdk.',
        '..k..',
      ],
      { k: OUTLINE, w: '#F4ECD8', t: '#2BB39E', d: '#9AA8BA' },
    );
  }

  private bakeJellyBullet(): PixelSprite {
    return bakeMatrix(
      [
        '.kkkkk.',
        'kccwcck',
        'kclllck',
        'kclwlck',
        'kclllck',
        'kccccck',
        '.kkkkk.',
      ],
      { k: OUTLINE, c: '#7FF6FF', l: '#C4A1FF', w: '#FFFFFF' },
    );
  }

  private bakePufferBullet(): PixelSprite {
    return bakeMatrix(
      [
        '..k..',
        '.kwk.',
        '.kck.',
        'kccck',
        'kcccK'.replace('K', 'k'),
        '.kkk.',
      ],
      { k: OUTLINE, w: '#FFFFFF', c: '#C9FAFF' },
    );
  }

  private bakeMantisBullet(): PixelSprite {
    const b = new PixelBuf(13, 13);
    b.circle(6, 6, 5, '#63F2FF');
    b.circle(6, 6, 3.6, '#2ED8A3');
    b.rect(4, 4, 2, 2, '#FFFFFF');
    b.outline();
    return b.toCanvas();
  }

  private bakeHeronBullet(): PixelSprite {
    return bakeMatrix(
      [
        '.......kkkkkkkk.......',
        '.....kkwwwwwwwwkk.....',
        '...kkwwllllllllwwkk...',
        '..kwwllccccccccllwwk..',
        '.kwwlccbbbbbbbbcclwwk.',
        'kwwcbkkkkkkkkkkkkbcwwk',
        'kwcbkk..........kkbcwk',
        'kwbk..............kbwk',
        '.kck..............kck.',
        '.kbk..............kbk.',
        '..k................k..',
      ],
      {
        k: OUTLINE,
        w: '#FFFFFF',
        l: '#C9FAFF',
        c: '#63F2FF',
        b: '#3388FF',
      },
    );
  }

  private bakeOctopusBullet(): PixelSprite {
    return bakeMatrix(
      [
        '...kk...',
        '..kwwk..',
        '.kcwwck.',
        '.kbccbk.',
        'kbcwwcbk',
        '.kbccbk.',
        '.kcwwck.',
        '.kcwwck.',
        '.kbccbk.',
        'kbcwwcbk',
        '.kbccbk.',
        '.kcwwck.',
        '.kcwwck.',
        '.kbccbk.',
        'kbcwwcbk',
        '.kbccbk.',
        '..kcck..',
        '...kk...',
      ],
      {
        k: OUTLINE,
        w: '#FFFFFF',
        c: '#63F2FF',
        b: '#3388FF',
      },
    );
  }

  private bakeOrb(dark: string, mid: string, light: string): PixelSprite {
    return bakeMatrix(
      [
        '..kkkk..',
        '.kmmmmk.',
        'kmwwwwmk',
        'kwwWWwmK'.replace('K', 'k'),
        'kwwWWwmk',
        'kdmwwmdk',
        '.kddddk.',
        '..kkkk..',
      ],
      { k: OUTLINE, d: dark, m: mid, l: light, w: '#FFFFFF', W: light },
    );
  }

  private bakeCheeseBullet(): PixelSprite {
    return bakeMatrix(
      [
        '..kkkkk..',
        '.kyyyyyk.',
        'kyywwwyyk',
        'kywWWWwyk',
        'kywWWWwyk',
        'kyywwwyyk',
        'kddyyyddk',
        '.kdddddk.',
        '..kkkkk..',
      ],
      { k: OUTLINE, y: '#FFCA3A', d: '#D99414', w: '#FFFFFF', W: '#FFF6D6' },
    );
  }

  private bakeConeBullet(): PixelSprite {
    return bakeMatrix(
      [
        '...kk...',
        '..kppk..',
        '.kpwwpk.',
        'kpwwwwpk',
        'kpwwwwpk',
        '.kpwwpk.',
        '..kddk..',
        '...kk...',
      ],
      { k: OUTLINE, p: '#FF66A6', d: '#C4246A', w: '#FFFFFF' },
    );
  }

  private bakeKetchupBullet(): PixelSprite {
    return bakeMatrix(
      [
        '..kkk..',
        '.krrrk.',
        '.krwrk.',
        '.krwrk.',
        '.krwrk.',
        'kdrdrdk',
        'kd.k.dk',
        'k..k..k',
      ],
      { k: OUTLINE, r: '#E8353E', d: '#A81C24', w: '#FFFFFF' },
    );
  }

  private bakeArchBoom(angleIdx: number): PixelSprite {
    const base = [
      '..kkkkk..',
      '.kyYYYYk.',
      'kyy..yyyk',
      'kyk..kddk',
      'krkkkkrrk',
      '.kwwwwrk.',
      '..kkkkk..',
    ];
    let rows = base;
    if (angleIdx === 1 || angleIdx === 3) {
      // Rotate 90 degrees clockwise / ccw
      const h = base.length;
      const w = base[0].length;
      const out: string[] = [];
      for (let x = 0; x < w; x++) {
        let s = '';
        for (let y = h - 1; y >= 0; y--) s += base[y][x];
        out.push(s);
      }
      rows = angleIdx === 1 ? out : out.reverse().map((r) => r.split('').reverse().join(''));
    } else if (angleIdx === 2) {
      rows = base.slice().reverse().map((r) => r.split('').reverse().join(''));
    }
    return bakeMatrix(rows, {
      k: OUTLINE,
      y: '#FFC928',
      Y: '#FFF6D6',
      d: '#D99414',
      r: '#E8353E',
      w: '#F4ECD8',
    });
  }

  private bakePkFries(): PixelSprite {
    return bakeMatrix(
      [
        '.kkkkk.',
        'kwwyyyk',
        'kwyyydd',
        'kwyyydk',
        'kwyyydk',
        'kwyyydk',
        'kwyyydk',
        'kdddddk',
        '.kkkkk.',
      ],
      { k: OUTLINE, w: '#FFF6D6', y: '#FFC928', d: '#C9830E' },
    );
  }

  private bakePkArch(): PixelSprite {
    const b = new PixelBuf(14, 14);
    drawArchIntoBuf(b, 7, 2, 5, 7, 2, 11, 4);
    b.outline();
    return b.toCanvas();
  }

  private bakePkIce(): PixelSprite {
    return bakeMatrix(
      [
        '.kkkkkkkkkk.',
        'kwwcccccccck',
        'kwwcccbcccck',
        'kwccccccccbk',
        'kcccccccbbbk',
        'kccccccbbbbk',
        'kccccbbbbbbk',
        'kcccbbbbbbbk',
        '.kkkkkkkkkk.',
      ],
      { k: OUTLINE, w: '#FFFFFF', c: '#63F2FF', b: '#3388FF' },
    );
  }

  private bakePkSoda(): PixelSprite {
    return bakeMatrix(
      [
        '.....kkkkkk.',
        '....kwwwwwk.',
        '....k.kkk...',
        '.kkkkkkkkkk.',
        'kwwwwwwwwwwk',
        '.krrwwrrwwk.',
        '.krrwwrrwwk.',
        '..krwwrrwk..',
        '..krwwrrwk..',
        '..krwwrrwk..',
        '...kddddk...',
        '...kkkkkk...',
      ],
      { k: OUTLINE, w: '#F4ECD8', r: '#E8353E', d: '#A81C24' },
    );
  }

  private bakePkCrate(): PixelSprite {
    return bakeMatrix(
      [
        '.kkkkkkkkkkkk.',
        'kmmmmmmmmmmmmk',
        'kmggggggggggmk',
        'kmgmmwwwwmmgmk',
        'kyyyyywwyyyyyk',
        'kyyyywwwwyyyyk',
        'kyyyyywwyyyyyk',
        'kmgmmmmmmmmgmk',
        'kmddddddddddmk',
        '.kkkkkkkkkkkk.',
      ],
      { k: OUTLINE, m: '#32E6B7', g: '#A8FFE4', d: '#199A73', y: '#FFC928', w: '#FFFFFF' },
    );
  }

  private bakePkPower(): PixelSprite {
    return bakeMatrix(
      [
        '.kkkkkkkkkkkk.',
        'kyyyyyyyyyyyyk',
        'kyrrrrrrrrrryk',
        'kyrrwwwwwwrryk',
        'kyrrwwrrwwrryk',
        'kyrrwwwwwwrryk',
        'kyrrwwrrrrrryk',
        'kyrrwwrrrrrryk',
        'kydddddddddryk',
        '.kkkkkkkkkkkk.',
      ],
      { k: OUTLINE, y: '#FFC928', r: '#E8353E', d: '#A81C24', w: '#FFFFFF' },
    );
  }
}
