import type { Lang, RankGrade } from '../../i18n/types.ts';

export interface ReceiptData {
  lang: Lang;
  mode: string;
  initials: string;
  score: number;
  arches: number;
  rank: RankGrade;
  oneCC: boolean;
  maxCombo: number;
  enemiesListed: number;
  ly: number;
  stageReached: number;
  continuesUsed: number;
  comboHistory: readonly number[];
  date: string;
  difficulty?: string;
  clearTimeMs?: number;
  chassis?: string;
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
  rows: ReceiptRow[];
  totalLabel: string;
  totalValue: string;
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

function modeLabel(mode: string, lang: Lang): string {
  const isZh = lang === 'zh';
  switch (mode) {
    case 'campaign':
      return isZh ? '比邻星远航战役' : 'GRAND TOUR CAMPAIGN';
    case 'endless':
      return isZh ? '无限大冒险 GT' : 'ENDLESS GT';
    case 'boss_rush':
      return isZh ? 'BOSS RUSH 连战' : 'BOSS RUSH';
    case 'caravan':
      return isZh ? '2 分钟 CARAVAN' : '2-MIN CARAVAN';
    case 'daily':
      return isZh ? '每日特快 DAILY GT' : 'DAILY GRAND TOUR';
    case 'practice':
      return isZh ? '专项练习模式' : 'PRACTICE MODE';
    default:
      return mode.toUpperCase();
  }
}

/**
 * Pure data builder for the shareable thermal receipt card (unit-testable without DOM).
 */
export function buildReceiptLines(data: ReceiptData): ReceiptTextModel {
  const isZh = data.lang === 'zh';
  const id = sanitizeReceiptInitials(data.initials);
  const score = Math.max(0, Math.floor(data.score));

  const rows: ReceiptRow[] = [
    { label: isZh ? '机台模式' : 'MODE', value: modeLabel(data.mode, data.lang) },
    { label: isZh ? '驾驶编号' : 'PILOT ID', value: id },
    { label: isZh ? '抵达航段' : 'SECTOR', value: `STAGE 0${Math.max(1, data.stageReached)}` },
    { label: isZh ? '光年里程' : 'DISTANCE', value: `${data.ly.toFixed(2)} LY` },
    {
      label: isZh ? '夺回金拱门' : 'GOLDEN ARCHES',
      value: `${data.arches} ${isZh ? '座' : 'PCS'}`,
      highlight: true,
    },
    { label: isZh ? '最高连击' : 'MAX COMBO', value: `${data.maxCombo} HIT` },
    {
      label: isZh ? '上市清算' : 'LISTED / SERVED',
      value: `${data.enemiesListed}`,
    },
    {
      label: isZh ? '续币次数' : 'CONTINUES',
      value: data.oneCC ? (isZh ? '0 (一币通关!)' : '0 (1CC!)') : String(data.continuesUsed),
      highlight: data.oneCC,
    },
  ];

  if (data.difficulty) {
    rows.push({
      label: isZh ? '难度档位' : 'DIFFICULTY',
      value: data.difficulty.toUpperCase(),
    });
  }

  if (data.chassis) {
    const chLabel =
      data.chassis === 'zero'
        ? isZh
          ? '零度苏打'
          : 'ZERO-SODA'
        : data.chassis === 'lemon'
          ? isZh
            ? '海盐柠檬'
            : 'SEA-SALT LEMON'
          : isZh
            ? '经典焦糖'
            : 'CLASSIC COLA';
    rows.push({
      label: isZh ? '可乐冰底盘' : 'ICE CHASSIS',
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

  return {
    storeTitle: 'UMIUSI GT',
    storeSubtitle: isZh ? '比邻星特快 · 上市结账小票' : 'PROXIMA EXPRESS · ORDER RECEIPT',
    orderMeta: `${data.date}  ·  ${isZh ? '单号' : 'ORD'} #${String(score % 9999).padStart(4, '0')}`,
    rows,
    totalLabel: isZh ? '最终总分' : 'TOTAL SCORE',
    totalValue: score.toLocaleString('en-US'),
    footerLine1: isZh ? '感谢乘坐冰镇可乐冰！' : 'THANK YOU FOR RIDING COLA ICE!',
    footerLine2: 'terranmmg.github.io/UmiusiGT',
    filename: `umiusi-gt-receipt-${id}-${score}.png`,
  };
}

function drawDashedRule(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = '#6E6254';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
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
  const h = 840;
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
  const top = 36;
  const height = h - 72;
  drawSerratedReceiptPaper(ctx, left, top, width, height);

  const cx = w / 2;
  drawSingleArchEmblem(ctx, cx, top + 66, 66);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#130D24';
  ctx.font = '900 36px "Arial Black", "PingFang SC", system-ui, sans-serif';
  ctx.fillText(model.storeTitle, cx, top + 122);

  ctx.font = '800 13.5px ui-monospace, "SF Mono", "PingFang SC", monospace';
  ctx.fillStyle = '#5C4F42';
  ctx.fillText(model.storeSubtitle, cx, top + 150);

  ctx.font = '700 12px ui-monospace, "SF Mono", monospace';
  ctx.fillStyle = '#75685A';
  ctx.fillText(model.orderMeta, cx, top + 172);

  drawDashedRule(ctx, left + 26, left + width - 26, top + 194);

  // Itemized receipt lines
  let ry = top + 222;
  const lineStep = model.rows.length > 8 ? 29 : 32;
  for (const row of model.rows) {
    ctx.textAlign = 'left';
    ctx.font = '800 14px ui-monospace, "SF Mono", "PingFang SC", monospace';
    ctx.fillStyle = '#4B4036';
    ctx.fillText(row.label, left + 28, ry);

    ctx.textAlign = 'right';
    ctx.font = '900 14.5px ui-monospace, "SF Mono", "PingFang SC", monospace';
    ctx.fillStyle = row.highlight ? '#C9242C' : '#130D24';
    ctx.fillText(row.value, left + width - 28, ry);
    ry += lineStep;
  }

  drawDashedRule(ctx, left + 26, left + width - 26, ry + 4);

  // Total Score block
  const totalY = ry + 36;
  ctx.textAlign = 'left';
  ctx.font = '900 16px ui-monospace, "SF Mono", "PingFang SC", monospace';
  ctx.fillStyle = '#130D24';
  ctx.fillText(model.totalLabel, left + 28, totalY);

  ctx.textAlign = 'right';
  ctx.font = '900 30px ui-monospace, "SF Mono", monospace';
  ctx.fillStyle = '#E8353E';
  ctx.fillText(model.totalValue, left + width - 28, totalY);

  // Mini Combo Wave sub-screen
  const waveX = left + 28;
  const waveY = totalY + 34;
  const waveW = width - 56;
  const waveH = 68;
  ctx.fillStyle = '#0B171D';
  ctx.strokeStyle = '#130D24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(waveX, waveY, waveW, waveH, 6);
  ctx.fill();
  ctx.stroke();

  const hist = data.comboHistory.length >= 2 ? data.comboHistory : [1, 1];
  const maxYVal = hist.some((v) => v > 8) ? 16 : 8;
  ctx.beginPath();
  hist.forEach((v, i) => {
    const px = waveX + 8 + (i / (hist.length - 1)) * (waveW - 16);
    const py = waveY + waveH - 10 - (Math.min(maxYVal, Math.max(1, v)) - 1) / (maxYVal - 1) * (waveH - 20);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = maxYVal > 8 ? '#FFC928' : '#32E6B7';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '800 10px ui-monospace, "SF Mono", monospace';
  ctx.fillStyle = '#32E6B7';
  ctx.fillText('COMBO WAVE', waveX + 10, waveY + 13);

  // Angled Rank Rubber Stamp + optional 1CC seal
  ctx.save();
  ctx.translate(left + width - 92, waveY + waveH + 62);
  ctx.rotate(-0.14);
  const stampColor = data.rank === 'SSS' || data.rank === 'S' ? '#E8353E' : '#1F56BA';
  ctx.fillStyle = 'rgba(247, 241, 225, 0.85)';
  ctx.strokeStyle = stampColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-56, -34, 112, 68, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = stampColor;
  ctx.font = '900 10px ui-monospace, "SF Mono", monospace';
  ctx.fillText('RANK', 0, -18);
  ctx.font = '900 34px "Arial Black", system-ui, sans-serif';
  ctx.fillText(data.rank, 0, 11);
  ctx.restore();

  if (data.oneCC) {
    ctx.save();
    ctx.translate(left + 104, waveY + waveH + 62);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#FFC928';
    ctx.strokeStyle = '#130D24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-62, -22, 124, 44, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#130D24';
    ctx.font = '900 15px ui-monospace, "SF Mono", monospace';
    ctx.fillText('★ 1CC SEAL ★', 0, 1);
    ctx.restore();
  }

  // Deterministic retro barcode bars
  const bcY = top + height - 102;
  const bcX = left + 56;
  const bcW = width - 112;
  let seed = Math.abs(data.score * 31 + data.arches * 97 + 1994) || 1994;
  ctx.fillStyle = '#130D24';
  let cursor = bcX;
  while (cursor < bcX + bcW - 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const barW = 2 + (seed % 4);
    const gap = 2 + ((seed >> 4) % 4);
    ctx.fillRect(cursor, bcY, barW, 38);
    cursor += barW + gap;
  }

  ctx.textAlign = 'center';
  ctx.font = '800 12px ui-monospace, "SF Mono", "PingFang SC", monospace';
  ctx.fillStyle = '#130D24';
  ctx.fillText(model.footerLine1, cx, bcY + 56);
  ctx.font = '700 11px ui-monospace, "SF Mono", monospace';
  ctx.fillStyle = '#6E6254';
  ctx.fillText(model.footerLine2, cx, bcY + 74);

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
