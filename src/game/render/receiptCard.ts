import type { Lang, RankGrade } from '../../i18n/types.ts';

export interface ReceiptData {
  lang: Lang;
  mode: string;
  initials: string;
  score: number;
  arches: number;
  rank: RankGrade;
  oneCC: boolean;
  victory?: boolean;
  rankTitle?: string;
  maxCombo: number;
  enemiesListed: number;
  ly: number;
  stageReached: number;
  continuesUsed: number;
  comboHistory?: readonly number[];
  date: string;
  difficulty?: string;
  clearTimeMs?: number;
  chassis?: string;
  allClearBadge?: '1-ALL' | '2-ALL' | '2-ALL★' | '';
  coopActive?: boolean;
  p1Score?: number;
  p2Score?: number;
  p2Chassis?: string;
  bossRushEx?: boolean;
  activeCrew?: readonly string[];
}

export interface ReceiptRow {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface ReceiptTextModel {
  storeTitle: string;
  storeSubtitle: string;
  orderMeta: string;
  statusBanner: string;
  statusClear: boolean;
  statusKnown: boolean;
  rows: ReceiptRow[];
  totalLabel: string;
  totalValue: string;
  rankLabel: string;
  rankEpithet: string;
  oneCCSeal: string;
  footerLine1: string;
  footerLine2: string;
  filename: string;
}

function sanitizeReceiptInitials(initials: string): string {
  const cleaned = initials
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3);
  return cleaned.length > 0 ? cleaned : 'UMI';
}

function formatMs(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const centis = Math.floor((clamped % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function modeLabel(mode: string, lang: Lang, bossRushEx?: boolean, coopActive?: boolean): string {
  const isZh = lang === 'zh';
  let base: string;
  switch (mode) {
    case 'campaign':
      base = isZh ? '比邻星远航战役' : 'GRAND TOUR CAMPAIGN';
      break;
    case 'endless':
      base = isZh ? '无限大冒险' : 'ENDLESS GRAND TOUR';
      break;
    case 'boss_rush':
      base = bossRushEx
        ? isZh
          ? '首领连战 EX (8战)'
          : 'BOSS RUSH EX (8)'
        : isZh
          ? '首领六连战'
          : 'BOSS RUSH';
      break;
    case 'caravan':
      base = isZh ? '2 分钟疾速赛' : '2-MIN CARAVAN';
      break;
    case 'daily':
      base = isZh ? '每日特快' : 'DAILY GRAND TOUR';
      break;
    case 'practice':
      base = isZh ? '专项练习' : 'PRACTICE RUN';
      break;
    default:
      base = mode.toUpperCase();
      break;
  }
  if (coopActive) {
    return `${base}${isZh ? ' (2P 双打)' : ' (2P CO-OP)'}`;
  }
  return base;
}

const CREW_SHORT_LABELS: Record<string, { zh: string; en: string }> = {
  pigeon: { zh: '鸽子', en: 'PIG' },
  jellyfish: { zh: '水母', en: 'JLY' },
  pufferfish: { zh: '河豚', en: 'PUF' },
  mantis: { zh: '皮皮虾', en: 'MTS' },
  heron: { zh: '夜鹭', en: 'HRN' },
  octopus: { zh: '蓝环', en: 'OCT' },
};

function difficultyLabel(diff: string, lang: Lang): string {
  if (lang === 'en') return diff.toUpperCase();
  switch (diff) {
    case 'novice':
      return '休闲';
    case 'arcade':
      return '街机';
    case 'maniac':
      return '狂热';
    default:
      return diff.toUpperCase();
  }
}

function chassisZhLabel(chassis: string): string {
  return chassis === 'zero' ? '零度苏打' : chassis === 'lemon' ? '海盐柠檬' : '经典焦糖';
}

function chassisEnLabel(chassis: string, compact = false): string {
  if (chassis === 'zero') return 'ZERO COLA';
  if (chassis === 'lemon') return compact ? 'LEMON' : 'SEA-SALT LEMON';
  return compact ? 'CLASSIC' : 'CLASSIC COLA';
}

/**
 * Pure data builder for the shareable thermal receipt card (unit-testable without DOM).
 */
export function buildReceiptLines(data: ReceiptData): ReceiptTextModel {
  const isZh = data.lang === 'zh';
  const id = sanitizeReceiptInitials(data.initials);
  const score = Math.max(0, Math.floor(data.score));
  const stageNum = Math.max(1, data.stageReached);

  const rows: ReceiptRow[] = [
    {
      label: isZh ? '机台模式' : 'MODE',
      value: modeLabel(data.mode, data.lang, data.bossRushEx, data.coopActive),
    },
    { label: isZh ? '驾驶编号' : 'PILOT ID', value: id },
    {
      label: isZh ? '抵达航段' : 'SECTOR',
      value: isZh ? `第 ${stageNum} 航段` : `STAGE 0${stageNum}`,
    },
    { label: isZh ? '光年里程' : 'DISTANCE', value: `${data.ly.toFixed(2)} LY` },
    {
      label: isZh ? '夺回金拱门' : 'GOLDEN ARCHES',
      value: isZh ? `${data.arches} 座` : `×${data.arches}`,
      highlight: true,
    },
    {
      label: isZh ? '最高连击' : 'MAX COMBO',
      value: isZh
        ? `${data.maxCombo} 连击`
        : `${data.maxCombo} ${data.maxCombo === 1 ? 'HIT' : 'HITS'}`,
    },
    {
      label: isZh ? '上市清算' : 'FOES SERVED',
      value: `${data.enemiesListed}`,
    },
    {
      label: isZh ? '续币次数' : 'CONTINUES',
      value: data.oneCC
        ? isZh
          ? '0 (一币通关!)'
          : '0 (1CC CLEAR!)'
        : String(data.continuesUsed),
      highlight: data.oneCC,
    },
  ];

  if (data.difficulty) {
    rows.push({
      label: isZh ? '难度档位' : 'DIFFICULTY',
      value: difficultyLabel(data.difficulty, data.lang),
    });
  }

  if (data.chassis) {
    const chLabel =
      data.coopActive && data.p2Chassis
        ? isZh
          ? `1P ${chassisZhLabel(data.chassis)} / 2P ${chassisZhLabel(data.p2Chassis)}`
          : `1P ${chassisEnLabel(data.chassis, true)} / 2P ${chassisEnLabel(data.p2Chassis, true)}`
        : isZh
          ? chassisZhLabel(data.chassis)
          : chassisEnLabel(data.chassis);
    rows.push({
      label: isZh ? '可乐冰底盘' : 'COLA ICE',
      value: chLabel,
    });
  }

  if (typeof data.clearTimeMs === 'number' && Number.isFinite(data.clearTimeMs) && data.clearTimeMs > 0) {
    rows.push({
      label: isZh ? '通关用时' : 'CLEAR TIME',
      value: formatMs(data.clearTimeMs),
      highlight: true,
    });
  }

  if (data.allClearBadge) {
    rows.push({
      label: isZh ? '周目达成' : 'CLEAR TIER',
      value: data.allClearBadge,
      highlight: true,
    });
  }

  if (data.coopActive && typeof data.p1Score === 'number' && typeof data.p2Score === 'number') {
    const p1 = Math.max(0, Math.floor(data.p1Score)).toLocaleString('en-US');
    const p2 = Math.max(0, Math.floor(data.p2Score)).toLocaleString('en-US');
    rows.push({
      label: isZh ? '双打贡献' : '2P SPLIT',
      value: `1P ${p1} / 2P ${p2}`,
    });
  }

  if (Array.isArray(data.activeCrew) && data.activeCrew.length > 0) {
    const crewText = data.activeCrew
      .map((crewId) => {
        const mapped = CREW_SHORT_LABELS[crewId];
        return mapped ? (isZh ? mapped.zh : mapped.en) : crewId.toUpperCase();
      })
      .join(' · ');
    rows.push({
      label: isZh ? '出战伙伴' : 'SQUAD',
      value: crewText,
    });
  }

  const statusKnown = typeof data.victory === 'boolean';
  const statusClear = data.victory === true || (data.victory === undefined && data.oneCC);
  const statusBanner =
    data.victory && data.allClearBadge === '2-ALL★'
      ? isZh
        ? '★ 2-ALL★ 真结局 · 黎明凯旋 ★'
        : '★ 2-ALL★ GRAND RETURN CLEAR ★'
      : data.victory && data.allClearBadge === '2-ALL'
        ? isZh
          ? '★ 2-ALL 返航达成 · 凯旋结账 ★'
          : '★ 2-ALL RETURN CLEAR ★'
        : data.victory === true
          ? isZh
            ? '★ 航程达成 · 凯旋结账 ★'
            : '★ PROXIMA CLEAR · MISSION COMPLETE ★'
          : data.victory === false
            ? isZh
              ? '— 远航中断 · 中途结账 —'
              : '— GRAND TOUR ENDED · SETTLEMENT —'
            : isZh
              ? '· 远航战绩明细 ·'
              : '· GRAND TOUR ORDER SUMMARY ·';

  const oneCCSeal =
    data.allClearBadge === '2-ALL★'
      ? data.oneCC
        ? '★ 1CC · 2-ALL★ ★'
        : '★ 2-ALL★ CLEAR ★'
      : data.allClearBadge === '2-ALL' && !data.oneCC
        ? '★ 2-ALL CLEAR ★'
        : isZh
          ? '★ 一币通关 ★'
          : '★ 1CC CLEAR ★';

  return {
    storeTitle: 'UMIUSI GT',
    storeSubtitle: isZh ? '比邻星特快 · 结账小票' : 'PROXIMA EXPRESS · ORDER RECEIPT',
    orderMeta: `${data.date}  ·  ${isZh ? '单号' : 'ORD'} #${String(score % 9999).padStart(4, '0')}`,
    statusBanner,
    statusClear,
    statusKnown,
    rows,
    totalLabel: isZh ? '最终总分' : 'TOTAL SCORE',
    totalValue: score.toLocaleString('en-US'),
    rankLabel: isZh ? '综合评级' : 'FINAL RANK',
    rankEpithet: data.rankTitle ?? (isZh ? `评级 ${data.rank}` : `GRADE ${data.rank}`),
    oneCCSeal,
    footerLine1: isZh ? '感谢搭乘冰镇可乐冰，欢迎再来！' : 'THANKS FOR RIDING COLA ICE—SEE YA!',
    footerLine2: 'terranmmg.github.io/UmiusiGT',
    filename: `umiusi-gt-receipt-${id}-${score}.png`,
  };
}

function drawDashedRule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color = '#6E6254',
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawDotLeader(
  ctx: CanvasRenderingContext2D,
  xStart: number,
  xEnd: number,
  y: number,
): void {
  if (xEnd - xStart < 14) return;
  ctx.save();
  ctx.fillStyle = 'rgba(110, 98, 84, 0.36)';
  for (let x = xStart; x <= xEnd; x += 7) {
    ctx.beginPath();
    ctx.arc(x, y + 3, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSingleArchEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 48;
  ctx.scale(s, s);
  ctx.translate(-24, -24);

  ctx.beginPath();
  ctx.moveTo(10, 38);
  ctx.bezierCurveTo(10, 10, 38, 10, 38, 38);
  ctx.strokeStyle = '#130D24';
  ctx.lineWidth = 11.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.strokeStyle = '#D99414';
  ctx.lineWidth = 7.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(10, 37);
  ctx.bezierCurveTo(10, 11, 37, 11, 37, 35);
  ctx.strokeStyle = '#FFC928';
  ctx.lineWidth = 4.8;
  ctx.stroke();

  ctx.fillStyle = '#E8353E';
  ctx.strokeStyle = '#130D24';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(6, 33, 36, 9, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F4ECD8';
  ctx.beginPath();
  ctx.roundRect(12, 35.5, 24, 4, 1);
  ctx.fill();
  ctx.restore();
}

function drawHollowRankStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rank: RankGrade,
): void {
  const color =
    rank === 'SSS' || rank === 'S' || rank === 'A'
      ? '#CF1E2C'
      : rank === 'B'
        ? '#1F56BA'
        : '#48415E';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.17);

  ctx.fillStyle = 'rgba(247, 241, 225, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font =
    rank === 'SSS'
      ? '900 22px "Arial Black", system-ui, sans-serif'
      : '900 32px "Arial Black", system-ui, sans-serif';
  ctx.fillText(rank, 0, 2);
  ctx.restore();
}

function drawSerratedReceiptPaper(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  tooth = 12,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, top + tooth);
  for (let x = left; x < left + width; x += tooth * 2) {
    ctx.lineTo(x + tooth, top);
    ctx.lineTo(Math.min(left + width, x + tooth * 2), top + tooth);
  }
  ctx.lineTo(left + width, top + height - tooth);
  for (let x = left + width; x > left; x -= tooth * 2) {
    ctx.lineTo(x - tooth, top + height);
    ctx.lineTo(Math.max(left, x - tooth * 2), top + height - tooth);
  }
  ctx.closePath();

  // Offset comic shadow
  ctx.save();
  ctx.translate(8, 10);
  ctx.fillStyle = '#090612';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#F7F1E1';
  ctx.fill();
  ctx.strokeStyle = '#130D24';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders a crisp 540×840 retro thermal fast-food receipt PNG canvas.
 */
export function renderReceiptCanvas(data: ReceiptData): HTMLCanvasElement {
  const model = buildReceiptLines(data);
  const w = 540;
  const h = Math.max(840, 560 + model.rows.length * 26);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D context unavailable for receipt export');
  }

  // Deep space cabinet backdrop with subtle halftone dots
  ctx.fillStyle = '#120E24';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 201, 40, 0.08)';
  for (let y = 16; y < h; y += 26) {
    for (let x = 16; x < w; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const left = 44;
  const width = w - 88;
  const top = 32;
  const height = h - 64;
  drawSerratedReceiptPaper(ctx, left, top, width, height);

  const cx = w / 2;
  drawSingleArchEmblem(ctx, cx, top + 50, 56);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#130D24';
  ctx.font = '900 32px "Arial Black", "PingFang SC", system-ui, sans-serif';
  ctx.fillText(model.storeTitle, cx, top + 98);

  ctx.font = '800 13px ui-monospace, "SF Mono", "PingFang SC", monospace';
  ctx.fillStyle = '#5C4F42';
  ctx.fillText(model.storeSubtitle, cx, top + 123);

  ctx.font = '700 11.5px ui-monospace, "SF Mono", monospace';
  ctx.fillStyle = '#75685A';
  ctx.fillText(model.orderMeta, cx, top + 143);

  // Outcome status banner pill
  const bannerX = left + 28;
  const bannerW = width - 56;
  const bannerY = top + 158;
  const bannerH = 28;
  ctx.save();
  ctx.fillStyle = model.statusClear
    ? '#CF1E2C'
    : model.statusKnown
      ? '#241E38'
      : '#E8DCC2';
  ctx.strokeStyle = '#130D24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = model.statusClear
    ? '#FFE066'
    : model.statusKnown
      ? '#F4ECD8'
      : '#130D24';
  ctx.font = '900 12px ui-monospace, "SF Mono", "PingFang SC", monospace';
  ctx.fillText(model.statusBanner, cx, bannerY + bannerH / 2 + 0.5);
  ctx.restore();

  drawDashedRule(ctx, left + 26, left + width - 26, top + 200);

  // Itemized receipt lines with subtle thermal dot leaders
  const labelFont = '800 13.5px ui-monospace, "SF Mono", "PingFang SC", monospace';
  const valueFont = '900 14px ui-monospace, "SF Mono", "PingFang SC", monospace';
  let ry = top + 224;
  const lineStep = model.rows.length >= 11 ? 25 : 28;
  const rowLeft = left + 28;
  const rowRight = left + width - 28;

  for (const row of model.rows) {
    ctx.font = labelFont;
    const labelW = ctx.measureText(row.label).width;
    ctx.font = valueFont;
    const valueW = ctx.measureText(row.value).width;

    drawDotLeader(ctx, rowLeft + labelW + 10, rowRight - valueW - 10, ry);

    ctx.textAlign = 'left';
    ctx.font = labelFont;
    ctx.fillStyle = '#4B4036';
    ctx.fillText(row.label, rowLeft, ry);

    ctx.textAlign = 'right';
    ctx.font = valueFont;
    ctx.fillStyle = row.highlight ? '#C9242C' : '#130D24';
    ctx.fillText(row.value, rowRight, ry);
    ry += lineStep;
  }

  const totalRuleY = ry - 8;
  drawDashedRule(ctx, left + 26, left + width - 26, totalRuleY);

  // Total Score block
  const totalY = totalRuleY + 32;
  ctx.textAlign = 'left';
  ctx.font = '900 16px ui-monospace, "SF Mono", "PingFang SC", monospace';
  ctx.fillStyle = '#130D24';
  ctx.fillText(model.totalLabel, rowLeft, totalY);

  ctx.textAlign = 'right';
  ctx.font = '900 30px ui-monospace, "SF Mono", monospace';
  ctx.fillStyle = '#E8353E';
  ctx.fillText(model.totalValue, rowRight, totalY);

  // Vintage double horizontal rule below Total Score
  ctx.save();
  ctx.strokeStyle = '#130D24';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(left + 26, totalY + 24);
  ctx.lineTo(left + width - 26, totalY + 24);
  ctx.stroke();
  ctx.restore();
  drawDashedRule(ctx, left + 26, left + width - 26, totalY + 29, '#6E6254');

  // Dedicated bottom Barcode + Footer zone
  const bcY = top + height - 94;
  const bcX = left + 56;
  const bcW = width - 112;

  // Dedicated zero-overlap Stamp & Seal zone between double-rule and barcode
  const stampY = Math.round((totalY + 29 + (bcY - 12)) / 2);
  const showGoldenSeal =
    data.oneCC || data.allClearBadge === '2-ALL★' || data.allClearBadge === '2-ALL';
  if (showGoldenSeal) {
    ctx.save();
    ctx.translate(cx - 72, stampY);
    ctx.rotate(-0.07);
    ctx.fillStyle = '#FFC928';
    ctx.strokeStyle = '#130D24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-72, -21, 144, 42, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#130D24';
    ctx.font = '900 14px ui-monospace, "SF Mono", "PingFang SC", monospace';
    ctx.fillText(model.oneCCSeal, 0, 1, 134);
    ctx.restore();

    drawHollowRankStamp(ctx, cx + 96, stampY, data.rank);
  } else {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#6E6254';
    ctx.font = '800 11px ui-monospace, "SF Mono", "PingFang SC", monospace';
    ctx.fillText(model.rankLabel, left + 32, stampY - 13);

    ctx.fillStyle = '#130D24';
    ctx.font = '900 18px "Arial Black", "PingFang SC", system-ui, sans-serif';
    ctx.fillText(model.rankEpithet, left + 32, stampY + 12);

    drawHollowRankStamp(ctx, left + width - 78, stampY, data.rank);
  }

  // Deterministic retro barcode bars
  let seed = Math.abs(data.score * 31 + data.arches * 97 + 1994) || 1994;
  ctx.fillStyle = '#130D24';
  let cursor = bcX;
  while (cursor < bcX + bcW - 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const barW = 2 + (seed % 4);
    const gap = 2 + ((seed >> 4) % 4);
    ctx.fillRect(cursor, bcY, barW, 32);
    cursor += barW + gap;
  }

  ctx.textAlign = 'center';
  ctx.font = '800 11.5px ui-monospace, "SF Mono", "PingFang SC", monospace';
  ctx.fillStyle = '#130D24';
  ctx.fillText(model.footerLine1, cx, bcY + 48);
  ctx.font = '700 10.5px ui-monospace, "SF Mono", monospace';
  ctx.fillStyle = '#6E6254';
  ctx.fillText(model.footerLine2, cx, bcY + 66);

  return canvas;
}

/**
 * Renders the thermal receipt to a PNG data URL for in-app preview before download.
 */
export function createReceiptPreviewUrl(data: ReceiptData): { dataUrl: string; filename: string } {
  const model = buildReceiptLines(data);
  const canvas = renderReceiptCanvas(data);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: model.filename,
  };
}

/**
 * Generates and downloads the receipt PNG in browsers. Returns the downloaded filename.
 */
export function downloadReceiptPng(data: ReceiptData): string {
  const model = buildReceiptLines(data);
  const canvas = renderReceiptCanvas(data);
  const triggerDownload = (url: string, revokeAfter: boolean): void => {
    const a = document.createElement('a');
    a.href = url;
    a.download = model.filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revokeAfter) {
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  };

  if (typeof canvas.toBlob === 'function') {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(URL.createObjectURL(blob), true);
      } else {
        triggerDownload(canvas.toDataURL('image/png'), false);
      }
    }, 'image/png');
  } else {
    triggerDownload(canvas.toDataURL('image/png'), false);
  }
  return model.filename;
}
