export type ArtId =
  | 'title-keyart'
  | 'portrait-umiusi'
  | 'portrait-pigeon'
  | 'portrait-jellyfish'
  | 'portrait-pufferfish'
  | 'portrait-mantis'
  | 'portrait-slug-boss'
  | 'portrait-heron'
  | 'portrait-octopus'
  | 'portrait-p2-slug'
  | 'portrait-tlb-chairman'
  | 'cutin-ipo'
  | 'cutin-tag-ipo'
  | 'card-stage1'
  | 'card-stage2'
  | 'card-stage3'
  | 'card-stage4'
  | 'ending-victory'
  | 'ending-true-return';

const PALETTE = {
  indigo: '#120E24',
  ink: '#130D24',
  cream: '#F4ECD8',
  colaDark: '#D96B27',
  colaGold: '#F5A642',
  iceCyan: '#63F2FF',
  slugCobalt: '#3388FF',
  slugCoral: '#FF66A6',
  slugBerry: '#D6337A',
  slugLemon: '#FFE359',
  jellyLavender: '#C4A1FF',
  jellyCyan: '#7FF6FF',
  pufferCream: '#FFE8A3',
  pufferAmber: '#F59E3B',
  mantisEmerald: '#2ED8A3',
  mantisCoral: '#FF6E54',
  landSlugOlive: '#82A63C',
  landSlugLight: '#A8CC56',
  landSlugDark: '#557322',
  archGold: '#FFC928',
  archHighlight: '#FFF3A8',
  archCrimson: '#E8353E',
  proximaVermilion: '#FF4D3D',
  proximaMagenta: '#C4246A',
  pigeonSlate: '#8E9BBF',
  pigeonLight: '#C5CEE8',
  heronNavy: '#1F2A44',
  heronWhite: '#F4F7FA',
  heronSlate: '#6A7B96',
  octoSapphire: '#4468E0',
  octoCream: '#F5E1B0',
  tealGoggle: '#1E9E94',
} as const;

const INK = `stroke="${PALETTE.ink}" stroke-linecap="round" stroke-linejoin="round"`;

const memoCache = new Map<ArtId, string>();

function wrapSvg(width: number, height: number, defs: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="geometricPrecision"><defs>${defs}</defs>${body}</svg>`;
}

function halftonePattern(
  id: string,
  dotColor: string,
  bgColor: string,
  spacing = 16,
  radius = 3.2,
  opacity = 0.85,
): string {
  const half = spacing / 2;
  const bg = bgColor === 'none' ? '' : `<rect width="${spacing}" height="${spacing}" fill="${bgColor}"/>`;
  return `<pattern id="${id}" width="${spacing}" height="${spacing}" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">${bg}<circle cx="${half * 0.5}" cy="${half * 0.5}" r="${radius}" fill="${dotColor}" opacity="${opacity}"/><circle cx="${half * 1.5}" cy="${half * 1.5}" r="${radius}" fill="${dotColor}" opacity="${opacity}"/></pattern>`;
}

function starburst(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  rays: number,
  colorA: string,
  colorB: string,
): string {
  const parts: string[] = [];
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.5;
    const x1 = (cx + Math.cos(a0) * innerR).toFixed(1);
    const y1 = (cy + Math.sin(a0) * innerR).toFixed(1);
    const x2 = (cx + Math.cos(a0 - step * 0.14) * outerR).toFixed(1);
    const y2 = (cy + Math.sin(a0 - step * 0.14) * outerR).toFixed(1);
    const x3 = (cx + Math.cos(a1) * outerR).toFixed(1);
    const y3 = (cy + Math.sin(a1) * outerR).toFixed(1);
    const x4 = (cx + Math.cos(a1) * innerR).toFixed(1);
    const y4 = (cy + Math.sin(a1) * innerR).toFixed(1);
    const fill = i % 2 === 0 ? colorA : colorB;
    parts.push(`<polygon points="${x1},${y1} ${x2},${y2} ${x3},${y3} ${x4},${y4}" fill="${fill}"/>`);
  }
  return parts.join('');
}

function starSpark(cx: number, cy: number, r: number, fill: string, strokeWidth = 3): string {
  const ir = r * 0.28;
  return `<path d="M${cx},${cy - r} Q${cx + ir},${cy - ir} ${cx + r},${cy} Q${cx + ir},${cy + ir} ${cx},${cy + r} Q${cx - ir},${cy + ir} ${cx - r},${cy} Q${cx - ir},${cy - ir} ${cx},${cy - r} Z" fill="${fill}" ${INK} stroke-width="${strokeWidth}"/>`;
}

function bubble(cx: number, cy: number, r: number, tint: string = PALETTE.iceCyan, strokeWidth = 3.5): string {
  return `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${tint}" fill-opacity="0.34" ${INK} stroke-width="${strokeWidth}"/><ellipse cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" rx="${(r * 0.28).toFixed(1)}" ry="${(r * 0.16).toFixed(1)}" transform="rotate(-35 ${cx - r * 0.3} ${cy - r * 0.3})" fill="#FFFFFF" opacity="0.9"/><circle cx="${cx + r * 0.32}" cy="${cy + r * 0.35}" r="${(r * 0.1).toFixed(1)}" fill="#FFFFFF" opacity="0.7"/></g>`;
}

/**
 * Copyright-safe SINGLE parabolic golden arch (#FFC928) on crimson base (#E8353E)
 * with a completely blank cream sign plate (#F4ECD8). Never draws a double-arch M.
 */
function singleArchSign(x: number, y: number, scale = 1, rotDeg = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <path d="M-28,36 C-28,-38 28,-38 28,36 L14,36 C14,-14 -14,-14 -14,36 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="5"/>
    <path d="M-21,26 C-20,-22 0,-26 5,-22 C-8,-18 -14,2 -15,28 Z" fill="${PALETTE.archHighlight}" opacity="0.9"/>
    <polygon points="-36,30 36,30 42,50 -42,50" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5"/>
    <rect x="-24" y="34" width="48" height="12" rx="3" fill="${PALETTE.cream}" ${INK} stroke-width="3.5"/>
  </g>`;
}

function colaIceChunk(x: number, y: number, scale = 1, rotDeg = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <polygon points="-58,28 -44,-36 8,-62 56,-22 48,42 -10,60" fill="${PALETTE.colaDark}" ${INK} stroke-width="5.5"/>
    <polygon points="-44,-36 8,-62 24,-10 -22,6" fill="${PALETTE.colaGold}" ${INK} stroke-width="4"/>
    <polygon points="8,-62 56,-22 24,-10" fill="${PALETTE.slugLemon}" ${INK} stroke-width="4"/>
    <polygon points="24,-10 56,-22 48,42 -6,34" fill="#B84B14" ${INK} stroke-width="4"/>
    <polygon points="-22,6 24,-10 -6,34 -42,24" fill="${PALETTE.colaGold}" opacity="0.85" ${INK} stroke-width="3.5"/>
    <path d="M-36,-24 L4,-46 L14,-34 L-26,-12 Z" fill="#FFFFFF" opacity="0.6"/>
    <path d="M-46,16 C-34,42 10,56 40,36" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="5" stroke-linecap="round"/>
  </g>`;
}

function retroSaucerWithSlug(x: number, y: number, scale = 1, withArch = true): string {
  const cableAndArch = withArch
    ? `<line x1="0" y1="22" x2="0" y2="54" stroke="${PALETTE.iceCyan}" stroke-width="3" stroke-dasharray="5 4"/>
       ${singleArchSign(0, 74, 0.56, 0)}`
    : '';
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${cableAndArch}
    <ellipse cx="0" cy="10" rx="52" ry="16" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5"/>
    <ellipse cx="0" cy="4" rx="46" ry="11" fill="${PALETTE.archGold}" ${INK} stroke-width="4"/>
    <path d="M-26,2 C-24,-26 24,-26 26,2 Z" fill="${PALETTE.iceCyan}" fill-opacity="0.45" ${INK} stroke-width="4"/>
    <path d="M-14,4 C-14,-10 14,-10 14,4 Z" fill="${PALETTE.landSlugOlive}" ${INK} stroke-width="3.5"/>
    <line x1="-6" y1="-6" x2="-10" y2="-16" ${INK} stroke-width="3.5"/>
    <line x1="6" y1="-6" x2="10" y2="-16" ${INK} stroke-width="3.5"/>
    <circle cx="-10" cy="-16" r="3.5" fill="${PALETTE.slugLemon}" ${INK} stroke-width="2.5"/>
    <circle cx="10" cy="-16" r="3.5" fill="${PALETTE.slugLemon}" ${INK} stroke-width="2.5"/>
    <circle cx="-26" cy="9" r="3.5" fill="${PALETTE.iceCyan}"/>
    <circle cx="0" cy="12" r="3.5" fill="${PALETTE.iceCyan}"/>
    <circle cx="26" cy="9" r="3.5" fill="${PALETTE.iceCyan}"/>
  </g>`;
}

/** Real gliding Chromodoris sea slug (strictly non-humanoid, zero arms/hands) */
function drawChromodorisSlug(
  x: number,
  y: number,
  scale = 1,
  rotDeg = 0,
  eyewear: 'goggles' | 'sunglasses' = 'goggles',
  options?: { variant?: 'blue' | 'coral'; flipX?: boolean },
): string {
  const isCoral = options?.variant === 'coral';
  const bodyColor = isCoral ? PALETTE.slugCoral : PALETTE.slugCobalt;
  const skirtColor = isCoral ? PALETTE.mantisEmerald : PALETTE.slugCobalt;
  const skirtColorOuter = isCoral ? PALETTE.mantisEmerald : PALETTE.slugCoral;
  const highlightColor = isCoral ? '#FFB8D8' : '#85C2FF';
  const rhinoBase = isCoral ? PALETTE.iceCyan : PALETTE.slugCobalt;
  const rhinoTip = isCoral ? PALETTE.mantisEmerald : PALETTE.slugCoral;
  const gillColor = isCoral ? PALETTE.iceCyan : PALETTE.slugCoral;
  const goggleFrame = isCoral ? PALETTE.tealGoggle : PALETTE.colaGold;
  const goggleLens = isCoral ? PALETTE.archHighlight : PALETTE.iceCyan;
  const scaleX = options?.flipX ? -scale : scale;
  const berryBand = isCoral
    ? `<path d="M-98,42 C-70,56 -24,44 12,34 C48,26 84,32 94,16 C82,36 42,40 8,48 C-28,58 -72,68 -98,52 Z" fill="${PALETTE.slugBerry}" opacity="0.72"/>`
    : '';
  void skirtColor;

  const headWear =
    eyewear === 'goggles'
      ? `<g transform="translate(20 -46) rotate(-14)">
           <path d="M-36,4 Q0,-10 36,4" fill="none" ${INK} stroke-width="6"/>
           <rect x="-34" y="-12" width="30" height="24" rx="10" fill="${goggleFrame}" ${INK} stroke-width="5"/>
           <rect x="4" y="-12" width="30" height="24" rx="10" fill="${goggleFrame}" ${INK} stroke-width="5"/>
           <rect x="-28" y="-7" width="18" height="14" rx="6" fill="${goggleLens}" ${INK} stroke-width="3"/>
           <rect x="10" y="-7" width="18" height="14" rx="6" fill="${goggleLens}" ${INK} stroke-width="3"/>
           <path d="M-24,-4 L-16,-4 L-22,4 Z" fill="#FFFFFF" opacity="0.85"/>
           <path d="M14,-4 L22,-4 L16,4 Z" fill="#FFFFFF" opacity="0.85"/>
         </g>`
      : `<g transform="translate(46 -12) rotate(6)">
           <path d="M-40,-10 L40,-10 L34,14 Q16,22 6,4 L-6,4 Q-16,22 -34,14 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="5"/>
           <path d="M-34,-6 L-8,-6 L-12,11 Q-24,15 -30,9 Z" fill="${PALETTE.ink}"/>
           <path d="M8,-6 L34,-6 L30,9 Q24,15 12,11 Z" fill="${PALETTE.ink}"/>
           <polygon points="-28,-4 -18,-4 -26,10 -31,6" fill="${PALETTE.archHighlight}"/>
           <polygon points="14,-4 24,-4 16,10 11,6" fill="${PALETTE.archHighlight}"/>
           ${starSpark(36, -12, 14, '#FFFFFF', 2.5)}
         </g>`;

  const eyes =
    eyewear === 'goggles'
      ? `<circle cx="52" cy="-16" r="10" fill="${PALETTE.ink}"/>
         <circle cx="55" cy="-19" r="4" fill="#FFFFFF"/>
         <circle cx="48" cy="-13" r="2" fill="#FFFFFF"/>
         <circle cx="80" cy="-10" r="9" fill="${PALETTE.ink}"/>
         <circle cx="82" cy="-13" r="3.6" fill="#FFFFFF"/>
         <path d="M62,2 Q68,8 75,3" fill="none" ${INK} stroke-width="4"/>`
      : `<path d="M58,8 Q66,15 76,8" fill="none" ${INK} stroke-width="4.5"/>`;

  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scaleX} ${scale})">
    <!-- Feathered gill rosette at tail -->
    <g transform="translate(-108 18)">
      <path d="M0,0 C-26,-26 -42,-16 -24,6 C-48,-4 -50,18 -22,18 C-40,34 -18,44 -6,22 C-2,44 20,38 14,16 C36,24 38,0 14,-2 C24,-24 4,-32 0,0 Z" fill="${gillColor}" ${INK} stroke-width="4.5"/>
      <circle cx="-6" cy="6" r="8" fill="${PALETTE.slugLemon}" ${INK} stroke-width="3.5"/>
    </g>
    <!-- Ruffled mantle skirt -->
    <path d="M-126,56 C-138,34 -116,14 -92,18 C-76,0 -48,-24 -12,-34 C24,-44 70,-42 98,-18 C118,0 120,24 98,38 C76,52 44,44 18,54 C-10,64 -44,80 -80,76 C-108,74 -120,68 -126,56 Z" fill="${skirtColorOuter}" ${INK} stroke-width="5.5"/>
    <!-- Gliding body -->
    <path d="M-112,48 C-98,22 -64,-12 -22,-26 C18,-38 66,-34 92,-8 C108,8 104,26 84,32 C54,42 20,34 -12,46 C-42,56 -78,68 -102,58 Z" fill="${bodyColor}" ${INK} stroke-width="5"/>
    ${berryBand}
    <!-- Cel highlight along back -->
    <path d="M-64,6 C-34,-18 14,-28 54,-18" fill="none" stroke="${highlightColor}" stroke-width="9" stroke-linecap="round" opacity="0.85"/>
    <!-- Lemon polka dots -->
    <circle cx="-54" cy="24" r="10" fill="${PALETTE.slugLemon}" ${INK} stroke-width="3.5"/>
    <circle cx="-18" cy="2" r="12" fill="${PALETTE.slugLemon}" ${INK} stroke-width="3.5"/>
    <circle cx="24" cy="-6" r="11" fill="${PALETTE.slugLemon}" ${INK} stroke-width="3.5"/>
    <circle cx="-82" cy="40" r="8" fill="${PALETTE.slugLemon}" ${INK} stroke-width="3"/>
    <circle cx="10" cy="22" r="8.5" fill="${PALETTE.slugLemon}" ${INK} stroke-width="3"/>
    <!-- Twin tipped rhinophores -->
    <path d="M34,-28 C26,-62 12,-76 4,-72 C-2,-68 8,-44 18,-26 Z" fill="${rhinoBase}" ${INK} stroke-width="4.5"/>
    <path d="M16,-56 C10,-70 4,-74 2,-70 C0,-64 6,-52 12,-46 Z" fill="${rhinoTip}" ${INK} stroke-width="3.5"/>
    <path d="M62,-22 C66,-58 76,-76 84,-70 C90,-64 80,-40 74,-18 Z" fill="${rhinoBase}" ${INK} stroke-width="4.5"/>
    <path d="M74,-52 C80,-68 84,-72 86,-66 C88,-58 82,-46 76,-40 Z" fill="${rhinoTip}" ${INK} stroke-width="3.5"/>
    ${eyes}
    ${headWear}
  </g>`;
}

/** Cute plump rock dove with iridescent neck shimmer, headset & striped scarf */
function drawPigeon(x: number, y: number, scale = 1, rotDeg = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <!-- Tail feathers -->
    <path d="M-46,38 L-108,68 L-96,86 L-36,56 Z" fill="#5A668A" ${INK} stroke-width="5"/>
    <!-- Plump body -->
    <ellipse cx="-6" cy="24" rx="68" ry="54" fill="${PALETTE.pigeonSlate}" ${INK} stroke-width="5.5"/>
    <path d="M-36,46 C-12,72 34,70 54,40 C26,48 -10,50 -36,46 Z" fill="${PALETTE.pigeonLight}"/>
    <!-- Head -->
    <circle cx="38" cy="-36" r="36" fill="${PALETTE.pigeonSlate}" ${INK} stroke-width="5.5"/>
    <!-- Iridescent neck shimmer -->
    <path d="M8,-16 C24,-22 52,-18 64,-4 C58,10 28,12 10,4 Z" fill="${PALETTE.mantisEmerald}" ${INK} stroke-width="4"/>
    <path d="M16,-4 C32,-8 54,-4 60,8 C48,18 24,18 14,10 Z" fill="${PALETTE.proximaMagenta}" opacity="0.78"/>
    <!-- Folded wing -->
    <path d="M-64,12 C-52,-14 -6,-16 14,10 C22,30 -2,58 -44,54 C-64,52 -72,32 -64,12 Z" fill="${PALETTE.pigeonLight}" ${INK} stroke-width="5"/>
    <path d="M-48,26 Q-22,22 -2,32" fill="none" ${INK} stroke-width="5"/>
    <path d="M-42,40 Q-18,36 0,44" fill="none" ${INK} stroke-width="5"/>
    <!-- Beak & cere -->
    <polygon points="68,-40 94,-32 68,-22" fill="${PALETTE.ink}" ${INK} stroke-width="4"/>
    <ellipse cx="70" cy="-37" rx="6" ry="4" fill="${PALETTE.cream}" ${INK} stroke-width="3"/>
    <!-- Eye -->
    <circle cx="48" cy="-42" r="10.5" fill="${PALETTE.pufferAmber}" ${INK} stroke-width="3.5"/>
    <circle cx="49" cy="-42" r="6" fill="${PALETTE.ink}"/>
    <circle cx="51" cy="-45" r="2.8" fill="#FFFFFF"/>
    <!-- Retro headset -->
    <path d="M10,-52 C14,-82 54,-82 56,-56" fill="none" stroke="${PALETTE.archCrimson}" stroke-width="8" stroke-linecap="round"/>
    <path d="M10,-52 C14,-82 54,-82 56,-56" fill="none" ${INK} stroke-width="3"/>
    <circle cx="18" cy="-38" r="15" fill="${PALETTE.archCrimson}" ${INK} stroke-width="4.5"/>
    <circle cx="18" cy="-38" r="8" fill="${PALETTE.archGold}" ${INK} stroke-width="3"/>
    <path d="M26,-28 Q48,-16 68,-24" fill="none" ${INK} stroke-width="4"/>
    <circle cx="68" cy="-24" r="4" fill="${PALETTE.iceCyan}" ${INK} stroke-width="2.5"/>
    <!-- Striped scarf -->
    <path d="M6,-2 C28,8 56,4 66,-6 L68,12 C48,22 22,22 4,14 Z" fill="${PALETTE.archCrimson}" ${INK} stroke-width="4.5"/>
    <path d="M8,6 L-28,36 L-12,48 L22,16 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="4.5"/>
    <line x1="-14" y1="24" x2="-4" y2="36" stroke="${PALETTE.archCrimson}" stroke-width="6"/>
    <!-- Tiny pigeon feet -->
    <path d="M-8,76 L-12,92 M-12,92 L-22,94 M-12,92 L-4,96" fill="none" stroke="${PALETTE.slugCoral}" stroke-width="5" stroke-linecap="round"/>
    <path d="M16,74 L14,90 M14,90 L6,94 M14,90 L24,94" fill="none" stroke="${PALETTE.slugCoral}" stroke-width="5" stroke-linecap="round"/>
  </g>`;
}

/** Real Aurelia aurita translucent moon jellyfish with 4 clover gonads */
function drawMoonJellyfish(x: number, y: number, scale = 1, rotDeg = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <!-- Lacy oral arms & wavy marginal tentacles -->
    <path d="M-46,16 C-62,48 -32,74 -48,108" fill="none" stroke="${PALETTE.jellyLavender}" stroke-width="8" stroke-linecap="round"/>
    <path d="M-46,16 C-62,48 -32,74 -48,108" fill="none" ${INK} stroke-width="3"/>
    <path d="M46,16 C62,48 32,74 48,108" fill="none" stroke="${PALETTE.jellyLavender}" stroke-width="8" stroke-linecap="round"/>
    <path d="M46,16 C62,48 32,74 48,108" fill="none" ${INK} stroke-width="3"/>
    <path d="M-20,18 C-34,54 -4,82 -22,124" fill="none" stroke="${PALETTE.jellyCyan}" stroke-width="11" stroke-linecap="round"/>
    <path d="M-20,18 C-34,54 -4,82 -22,124" fill="none" ${INK} stroke-width="3.5"/>
    <path d="M20,18 C34,54 4,82 22,124" fill="none" stroke="${PALETTE.jellyCyan}" stroke-width="11" stroke-linecap="round"/>
    <path d="M20,18 C34,54 4,82 22,124" fill="none" ${INK} stroke-width="3.5"/>
    <path d="M0,20 C-14,58 14,88 0,132" fill="none" stroke="${PALETTE.slugCoral}" stroke-width="9" stroke-linecap="round" opacity="0.85"/>
    <!-- Translucent umbrella bell -->
    <path d="M-86,12 C-88,-54 -44,-86 0,-86 C44,-86 88,-54 86,12 C68,26 46,16 28,24 C10,30 -10,30 -28,24 C-46,16 -68,26 -86,12 Z" fill="${PALETTE.jellyLavender}" fill-opacity="0.78" ${INK} stroke-width="5.5"/>
    <path d="M-74,4 C-72,-44 -36,-72 0,-72 C36,-72 72,-44 74,4 C54,14 -54,14 -74,4 Z" fill="${PALETTE.jellyCyan}" fill-opacity="0.48"/>
    <!-- Iconic 4 clover gonads inside bell -->
    <g fill="none" stroke="#FF7AD9" stroke-width="7" stroke-linecap="round">
      <path d="M-12,-40 C-26,-56 -40,-38 -20,-28"/>
      <path d="M12,-40 C26,-56 40,-38 20,-28"/>
      <path d="M-14,-20 C-32,-12 -24,6 -8,-8"/>
      <path d="M14,-20 C32,-12 24,6 8,-8"/>
    </g>
    <g fill="none" ${INK} stroke-width="2.5">
      <circle cx="-22" cy="-38" r="10"/>
      <circle cx="22" cy="-38" r="10"/>
      <circle cx="-18" cy="-14" r="10"/>
      <circle cx="18" cy="-14" r="10"/>
    </g>
    <!-- Glossy bell cel highlight -->
    <path d="M-56,-34 C-44,-58 -20,-70 6,-70" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.85"/>
    <!-- Cute sparkling eyes & tiny smile on bell rim -->
    <circle cx="-26" cy="4" r="8.5" fill="${PALETTE.ink}"/>
    <circle cx="-23" cy="1" r="3.4" fill="#FFFFFF"/>
    <circle cx="26" cy="4" r="8.5" fill="${PALETTE.ink}"/>
    <circle cx="29" cy="1" r="3.4" fill="#FFFFFF"/>
    <path d="M-8,8 Q0,16 8,8" fill="none" ${INK} stroke-width="3.8"/>
    <ellipse cx="-42" cy="10" rx="8" ry="4.5" fill="${PALETTE.slugCoral}" opacity="0.7"/>
    <ellipse cx="42" cy="10" rx="8" ry="4.5" fill="${PALETTE.slugCoral}" opacity="0.7"/>
  </g>`;
}

/** Real plump round spiky Diodon porcupine pufferfish */
function drawPufferfish(x: number, y: number, scale = 1, rotDeg = 0): string {
  const spines: string[] = [];
  const spineAngles = [-160, -135, -108, -80, -52, -25, 10, 42, 74, 106, 138, 168];
  for (const deg of spineAngles) {
    const rad = (deg * Math.PI) / 180;
    const bx1 = (Math.cos(rad - 0.14) * 70).toFixed(1);
    const by1 = (Math.sin(rad - 0.14) * 66).toFixed(1);
    const tipX = (Math.cos(rad) * 98).toFixed(1);
    const tipY = (Math.sin(rad) * 92).toFixed(1);
    const bx2 = (Math.cos(rad + 0.14) * 70).toFixed(1);
    const by2 = (Math.sin(rad + 0.14) * 66).toFixed(1);
    spines.push(`<polygon points="${bx1},${by1} ${tipX},${tipY} ${bx2},${by2}" fill="${PALETTE.cream}" ${INK} stroke-width="4.2"/>`);
  }

  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <!-- Small tail & dorsal fins -->
    <polygon points="-68,-6 -104,-24 -96,12" fill="${PALETTE.pufferAmber}" ${INK} stroke-width="4.5"/>
    <path d="M-24,-66 C-18,-92 4,-92 10,-68 Z" fill="${PALETTE.pufferAmber}" ${INK} stroke-width="4"/>
    ${spines.join('')}
    <!-- Spherical plump body -->
    <ellipse cx="0" cy="0" rx="76" ry="70" fill="${PALETTE.pufferAmber}" ${INK} stroke-width="5.5"/>
    <path d="M-64,12 C-42,64 42,64 64,12 C34,26 -34,26 -64,12 Z" fill="${PALETTE.pufferCream}" ${INK} stroke-width="3.5"/>
    <!-- Dappled spots -->
    <circle cx="-30" cy="-36" r="9" fill="#D4761C" opacity="0.55"/>
    <circle cx="8" cy="-46" r="11" fill="#D4761C" opacity="0.55"/>
    <circle cx="-48" cy="-12" r="7.5" fill="#D4761C" opacity="0.55"/>
    <!-- Tiny fluttering side fins -->
    <ellipse cx="-38" cy="14" rx="18" ry="11" transform="rotate(-18 -38 14)" fill="${PALETTE.pufferCream}" ${INK} stroke-width="4"/>
    <ellipse cx="52" cy="18" rx="15" ry="10" transform="rotate(20 52 18)" fill="${PALETTE.pufferCream}" ${INK} stroke-width="4"/>
    <!-- Huge adorable round eyes & tiny o mouth -->
    <circle cx="-2" cy="-10" r="17" fill="#FFFFFF" ${INK} stroke-width="4.5"/>
    <circle cx="2" cy="-10" r="10.5" fill="${PALETTE.ink}"/>
    <circle cx="5" cy="-14" r="4.2" fill="#FFFFFF"/>
    <circle cx="44" cy="-8" r="15.5" fill="#FFFFFF" ${INK} stroke-width="4.5"/>
    <circle cx="47" cy="-8" r="9.5" fill="${PALETTE.ink}"/>
    <circle cx="50" cy="-12" r="3.8" fill="#FFFFFF"/>
    <ellipse cx="26" cy="14" rx="6" ry="7.5" fill="${PALETTE.slugCoral}" ${INK} stroke-width="3.5"/>
    <!-- Inner body spines -->
    <polygon points="-24,-18 -34,-34 -14,-24" fill="${PALETTE.cream}" ${INK} stroke-width="3.5"/>
    <polygon points="-14,34 -24,52 -4,40" fill="${PALETTE.cream}" ${INK} stroke-width="3.5"/>
  </g>`;
}

/** Real peacock mantis shrimp Odontodactylus scyllarus (zero human torso/arms/abs!) */
function drawMantisShrimp(x: number, y: number, scale = 1, rotDeg = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <!-- Fanned colorful uropod tail -->
    <g transform="translate(-88 44) rotate(25)">
      <ellipse cx="-26" cy="-14" rx="28" ry="12" transform="rotate(-24 -26 -14)" fill="${PALETTE.slugCobalt}" ${INK} stroke-width="4.5"/>
      <ellipse cx="-30" cy="4" rx="30" ry="12" fill="${PALETTE.mantisCoral}" ${INK} stroke-width="4.5"/>
      <ellipse cx="-24" cy="20" rx="28" ry="12" transform="rotate(24 -24 20)" fill="${PALETTE.mantisEmerald}" ${INK} stroke-width="4.5"/>
      <circle cx="-30" cy="4" r="6" fill="${PALETTE.slugLemon}"/>
    </g>
    <!-- Segmented pleon / abdominal shell arching cleanly -->
    <path d="M-90,34 C-96,4 -74,-22 -48,-16 C-34,-12 -28,14 -38,38 Z" fill="${PALETTE.mantisEmerald}" ${INK} stroke-width="5"/>
    <path d="M-66,26 C-70,-8 -42,-36 -14,-28 C4,-24 8,6 -8,32 Z" fill="${PALETTE.mantisCoral}" ${INK} stroke-width="5"/>
    <path d="M-36,20 C-38,-18 -8,-46 24,-38 C42,-32 42,2 24,26 Z" fill="${PALETTE.mantisEmerald}" ${INK} stroke-width="5"/>
    <path d="M-4,16 C-2,-24 32,-48 64,-34 C82,-24 76,12 52,26 Z" fill="${PALETTE.mantisCoral}" ${INK} stroke-width="5"/>
    <!-- Leopard spots on anterior carapace -->
    <circle cx="24" cy="-22" r="5" fill="${PALETTE.ink}"/>
    <circle cx="40" cy="-16" r="4.5" fill="${PALETTE.ink}"/>
    <circle cx="32" cy="-6" r="4" fill="${PALETTE.ink}"/>
    <!-- Small crustacean pleopods / swimmerets underneath -->
    <path d="M-54,32 L-64,52 M-32,28 L-40,50 M-10,24 L-16,46" fill="none" stroke="${PALETTE.mantisCoral}" stroke-width="6" stroke-linecap="round"/>
    <!-- Tucked raptorial smashing clubs beneath cephalothorax (crustacean appendages, NO human arms!) -->
    <g transform="translate(46 28)">
      <path d="M-24,-10 C-4,-24 28,-16 32,6 C34,24 6,34 -16,22 C-28,16 -32,0 -24,-10 Z" fill="${PALETTE.cream}" ${INK} stroke-width="5"/>
      <path d="M-12,4 C4,-6 24,0 24,14 C16,24 -4,24 -12,14 Z" fill="${PALETTE.mantisCoral}" ${INK} stroke-width="4"/>
      <path d="M-34,-4 C-14,-22 14,-24 26,-10" fill="none" stroke="${PALETTE.mantisEmerald}" stroke-width="8" stroke-linecap="round"/>
      <path d="M-34,-4 C-14,-22 14,-24 26,-10" fill="none" ${INK} stroke-width="3.5"/>
    </g>
    <!-- Sweeping antennules -->
    <path d="M70,-18 Q106,-28 128,-10" fill="none" stroke="${PALETTE.mantisCoral}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M72,-10 Q112,-10 132,12" fill="none" stroke="${PALETTE.mantisEmerald}" stroke-width="4.5" stroke-linecap="round"/>
    <!-- Elevated stalked compound eyes -->
    <line x1="48" y1="-34" x2="42" y2="-62" ${INK} stroke-width="6"/>
    <line x1="64" y1="-28" x2="72" y2="-56" ${INK} stroke-width="6"/>
    <ellipse cx="40" cy="-68" rx="14" ry="12" fill="${PALETTE.iceCyan}" ${INK} stroke-width="4.5"/>
    <ellipse cx="74" cy="-62" rx="14" ry="12" fill="${PALETTE.iceCyan}" ${INK} stroke-width="4.5"/>
    <line x1="30" y1="-68" x2="50" y2="-68" stroke="${PALETTE.proximaMagenta}" stroke-width="3.5"/>
    <line x1="64" y1="-62" x2="84" y2="-62" stroke="${PALETTE.proximaMagenta}" stroke-width="3.5"/>
    <circle cx="44" cy="-72" r="3" fill="#FFFFFF"/>
    <circle cx="78" cy="-66" r="3" fill="#FFFFFF"/>
  </g>`;
}

/** Real chubby armless olive-green land slug overlord */
function drawLandSlugBoss(x: number, y: number, scale = 1, chairman = false): string {
  const chairmanCrest = chairman
    ? `<path d="M-24,-34 L-12,-66 L0,-50 L12,-66 L24,-34 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="4"/>
       <circle cx="0" cy="-62" r="8" fill="${PALETTE.iceCyan}" ${INK} stroke-width="3.5"/>
       <circle cx="0" cy="-25" r="7" fill="${PALETTE.archCrimson}" ${INK} stroke-width="3"/>`
    : '';
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <!-- Dramatic high-collar cape billowing behind armless body -->
    <path d="M-98,-48 L-134,88 L134,88 L98,-48 Q0,-10 -98,-48 Z" fill="${PALETTE.indigo}" ${INK} stroke-width="5.5"/>
    <path d="M-94,-46 L-54,-86 L0,-44 L54,-86 L94,-46 L68,26 L-68,26 Z" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5.5"/>
    <!-- Chubby armless olive-green land slug body -->
    <path d="M-84,82 C-92,38 -72,-28 -28,-42 C18,-54 70,-28 82,22 C92,60 88,82 72,88 L-72,88 Z" fill="${PALETTE.landSlugOlive}" ${INK} stroke-width="5.5"/>
    <path d="M-56,28 C-42,-14 -12,-34 24,-28" fill="none" stroke="${PALETTE.landSlugLight}" stroke-width="10" stroke-linecap="round"/>
    <path d="M-74,78 Q0,92 74,78" fill="none" stroke="${PALETTE.landSlugDark}" stroke-width="10" stroke-linecap="round"/>
    <!-- Tall crooked eyestalks -->
    <path d="M-24,-38 C-34,-76 -48,-94 -40,-108" fill="none" stroke="${PALETTE.landSlugOlive}" stroke-width="14" stroke-linecap="round"/>
    <path d="M-24,-38 C-34,-76 -48,-94 -40,-108" fill="none" ${INK} stroke-width="5"/>
    <path d="M24,-38 C36,-78 52,-94 42,-110" fill="none" stroke="${PALETTE.landSlugOlive}" stroke-width="14" stroke-linecap="round"/>
    <path d="M24,-38 C36,-78 52,-94 42,-110" fill="none" ${INK} stroke-width="5"/>
    <!-- Cheeky half-lidded eyes -->
    <circle cx="-40" cy="-110" r="16" fill="${PALETTE.slugLemon}" ${INK} stroke-width="4.5"/>
    <circle cx="-38" cy="-108" r="6.5" fill="${PALETTE.ink}"/>
    <path d="M-56,-112 L-24,-116 L-28,-124 Q-42,-128 -54,-118 Z" fill="${PALETTE.landSlugDark}" ${INK} stroke-width="3.5"/>
    <circle cx="42" cy="-112" r="16" fill="${PALETTE.slugLemon}" ${INK} stroke-width="4.5"/>
    <circle cx="40" cy="-110" r="6.5" fill="${PALETTE.ink}"/>
    <path d="M26,-116 L58,-112 L54,-120 Q40,-128 28,-124 Z" fill="${PALETTE.landSlugDark}" ${INK} stroke-width="3.5"/>
    <!-- Oversized crimson-and-gold retro space-overlord dome helmet -->
    <path d="M-64,-34 C-62,-88 62,-88 64,-34 Z" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5.5"/>
    <path d="M-74,-34 L74,-34 L68,-16 L-68,-16 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="5"/>
    <polygon points="0,-96 -14,-66 14,-66" fill="${PALETTE.archGold}" ${INK} stroke-width="4.5"/>
    ${chairmanCrest}
    <ellipse cx="-24" cy="-54" rx="16" ry="7" transform="rotate(-24 -24 -54)" fill="#FFFFFF" opacity="0.45"/>
    <!-- Smug grinning mouth -->
    <path d="M-34,12 Q0,36 38,6 Q18,16 -34,12 Z" fill="${PALETTE.ink}"/>
    <path d="M-24,14 Q0,28 26,12" fill="none" stroke="${PALETTE.cream}" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

/** Cute non-humanoid hunched Black-crowned Night Heron with amber monocle & crescent ribbon */
function drawNightHeron(x: number, y: number, scale = 1, rotDeg = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <!-- Yellow legs & feet -->
    <path d="M-16,66 L-20,96 M-20,96 L-34,100 M-20,96 L-10,102" fill="none" stroke="${PALETTE.archGold}" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M-16,66 L-20,96 M-20,96 L-34,100 M-20,96 L-10,102" fill="none" ${INK} stroke-width="2.5"/>
    <path d="M18,64 L16,96 M16,96 L4,100 M16,96 L28,102" fill="none" stroke="${PALETTE.archGold}" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M18,64 L16,96 M16,96 L4,100 M16,96 L28,102" fill="none" ${INK} stroke-width="2.5"/>
    <!-- Trailing white head plumes curving from nape -->
    <path d="M-10,-52 C-58,-62 -98,-36 -116,-8 C-86,-22 -52,-34 -12,-34 Z" fill="${PALETTE.heronWhite}" ${INK} stroke-width="4.5"/>
    <path d="M-14,-40 C-56,-42 -88,-16 -102,12 C-76,-4 -48,-18 -14,-22 Z" fill="${PALETTE.heronWhite}" ${INK} stroke-width="4"/>
    <!-- Hunched plump heron body & white belly -->
    <ellipse cx="-4" cy="20" rx="68" ry="56" fill="${PALETTE.heronWhite}" ${INK} stroke-width="5.5"/>
    <!-- Dark crown and hunched back -->
    <path d="M-66,26 C-70,-38 -22,-74 28,-66 C58,-60 66,-34 52,-14 C24,-10 -12,6 -38,34 Z" fill="${PALETTE.heronNavy}" ${INK} stroke-width="5"/>
    <!-- Slate folded wing -->
    <path d="M-66,18 C-62,-14 -18,-22 10,2 C26,18 14,54 -34,56 C-58,56 -70,38 -66,18 Z" fill="${PALETTE.heronSlate}" ${INK} stroke-width="5"/>
    <path d="M-48,22 Q-20,16 2,26 M-42,38 Q-18,34 0,40" fill="none" ${INK} stroke-width="4"/>
    <!-- White cheek & breast -->
    <path d="M4,-38 C28,-46 58,-34 58,-12 C56,8 28,12 4,4 C-6,-8 -6,-28 4,-38 Z" fill="${PALETTE.heronWhite}" ${INK} stroke-width="4.5"/>
    <!-- Crown cap -->
    <path d="M-16,-48 C2,-72 52,-68 58,-38 C38,-44 10,-42 -10,-30 Z" fill="${PALETTE.heronNavy}" ${INK} stroke-width="4.5"/>
    <!-- Sturdy yellow beak -->
    <polygon points="54,-34 104,-22 52,-10" fill="${PALETTE.archGold}" ${INK} stroke-width="4.5"/>
    <path d="M54,-34 L98,-24 L54,-22 Z" fill="${PALETTE.pufferAmber}" opacity="0.65"/>
    <!-- Ruby eyes -->
    <circle cx="38" cy="-28" r="10.5" fill="${PALETTE.archCrimson}" ${INK} stroke-width="3.5"/>
    <circle cx="39" cy="-28" r="5" fill="${PALETTE.ink}"/>
    <circle cx="41" cy="-31" r="2.8" fill="#FFFFFF"/>
    <!-- Tiny amber night-vision monocle clip -->
    <g transform="translate(38 -28)">
      <circle cx="0" cy="0" r="15.5" fill="${PALETTE.pufferAmber}" fill-opacity="0.48" stroke="${PALETTE.archGold}" stroke-width="4"/>
      <circle cx="0" cy="0" r="15.5" fill="none" ${INK} stroke-width="2.5"/>
      <rect x="-20" y="-6" width="8" height="10" rx="2" fill="${PALETTE.heronNavy}" ${INK} stroke-width="2.5"/>
      <path d="M-8,-8 L-2,-10 L-7,-1 Z" fill="#FFFFFF" opacity="0.85"/>
    </g>
    <!-- Crescent neck ribbon -->
    <path d="M4,0 C24,10 48,8 58,-2 L60,12 C42,22 20,22 2,12 Z" fill="${PALETTE.archCrimson}" ${INK} stroke-width="4"/>
    <path d="M36,12 A9,9 0 1,0 44,24 A7,7 0 1,1 36,12 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="2.5"/>
  </g>`;
}

/** Cute non-humanoid blue-ringed octopus with operator headset and bow clip */
function drawBlueRingedOctopus(x: number, y: number, scale = 1, rotDeg = 0): string {
  const blueRing = (cx: number, cy: number, r: number): string =>
    `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${PALETTE.ink}" stroke-width="${(r * 0.48).toFixed(1)}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${PALETTE.slugCobalt}" stroke-width="${(r * 0.34).toFixed(1)}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="${(r * 0.16).toFixed(1)}"/></g>`;

  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <!-- Rear curled tentacles (4) -->
    <path d="M-54,32 C-92,38 -114,14 -102,-10 C-94,-24 -78,-16 -84,-4" fill="none" stroke="${PALETTE.octoSapphire}" stroke-width="20" stroke-linecap="round"/>
    <path d="M-54,32 C-92,38 -114,14 -102,-10 C-94,-24 -78,-16 -84,-4" fill="none" ${INK} stroke-width="5"/>
    <path d="M54,32 C92,38 114,14 102,-10 C94,-24 78,-16 84,-4" fill="none" stroke="${PALETTE.octoSapphire}" stroke-width="20" stroke-linecap="round"/>
    <path d="M54,32 C92,38 114,14 102,-10 C94,-24 78,-16 84,-4" fill="none" ${INK} stroke-width="5"/>
    <path d="M-38,44 C-78,68 -106,60 -104,40 C-102,28 -86,30 -86,40" fill="none" stroke="${PALETTE.octoCream}" stroke-width="18" stroke-linecap="round"/>
    <path d="M-38,44 C-78,68 -106,60 -104,40 C-102,28 -86,30 -86,40" fill="none" ${INK} stroke-width="4.5"/>
    <path d="M38,44 C78,68 106,60 104,40 C102,28 86,30 86,40" fill="none" stroke="${PALETTE.octoCream}" stroke-width="18" stroke-linecap="round"/>
    <path d="M38,44 C78,68 106,60 104,40 C102,28 86,30 86,40" fill="none" ${INK} stroke-width="4.5"/>
    <!-- Bulbous cephalopod mantle -->
    <path d="M-66,26 C-76,-34 -42,-78 0,-78 C42,-78 76,-34 66,26 C56,50 -56,50 -66,26 Z" fill="${PALETTE.octoSapphire}" ${INK} stroke-width="5.5"/>
    <!-- Pale cream-ochre lower mantle underside -->
    <path d="M-56,12 C-40,36 40,36 56,12 C56,38 30,48 0,48 C-30,48 -56,38 -56,12 Z" fill="${PALETTE.octoCream}" ${INK} stroke-width="4"/>
    <!-- Glossy mantle highlight -->
    <path d="M-38,-44 C-22,-62 12,-64 32,-48" fill="none" stroke="#85AAFF" stroke-width="9" stroke-linecap="round" opacity="0.8"/>
    <!-- Glowing blue rings -->
    ${blueRing(-34, -30, 12)}
    ${blueRing(28, -36, 11)}
    ${blueRing(0, -52, 10)}
    ${blueRing(-46, 0, 9)}
    ${blueRing(46, -2, 9)}
    <!-- Front curled tentacles (4) -->
    <path d="M-46,36 C-72,72 -58,104 -34,94 C-20,88 -26,70 -38,74" fill="none" stroke="${PALETTE.octoSapphire}" stroke-width="20" stroke-linecap="round"/>
    <path d="M-46,36 C-72,72 -58,104 -34,94 C-20,88 -26,70 -38,74" fill="none" ${INK} stroke-width="5"/>
    <path d="M46,36 C72,72 58,104 34,94 C20,88 26,70 38,74" fill="none" stroke="${PALETTE.octoSapphire}" stroke-width="20" stroke-linecap="round"/>
    <path d="M46,36 C72,72 58,104 34,94 C20,88 26,70 38,74" fill="none" ${INK} stroke-width="5"/>
    <path d="M-18,44 C-26,84 -10,112 6,100 C16,92 8,78 -2,84" fill="none" stroke="${PALETTE.octoSapphire}" stroke-width="19" stroke-linecap="round"/>
    <path d="M-18,44 C-26,84 -10,112 6,100 C16,92 8,78 -2,84" fill="none" ${INK} stroke-width="5"/>
    <path d="M18,44 C30,84 18,110 2,98" fill="none" stroke="${PALETTE.octoSapphire}" stroke-width="19" stroke-linecap="round"/>
    <path d="M18,44 C30,84 18,110 2,98" fill="none" ${INK} stroke-width="5"/>
    ${blueRing(-56, 62, 7.5)}
    ${blueRing(56, 62, 7.5)}
    <!-- Cute octopus eyes & tiny smile -->
    <circle cx="-24" cy="12" r="10.5" fill="${PALETTE.ink}"/>
    <circle cx="-21" cy="9" r="3.8" fill="#FFFFFF"/>
    <circle cx="-27" cy="15" r="2" fill="#FFFFFF"/>
    <circle cx="24" cy="12" r="10.5" fill="${PALETTE.ink}"/>
    <circle cx="27" cy="9" r="3.8" fill="#FFFFFF"/>
    <circle cx="21" cy="15" r="2" fill="#FFFFFF"/>
    <path d="M-8,24 Q-4,30 0,24 Q4,30 8,24" fill="none" ${INK} stroke-width="3.8"/>
    <!-- Small crimson-gold bow clip -->
    <g transform="translate(46 -44) rotate(24)">
      <polygon points="0,0 -20,-12 -16,12" fill="${PALETTE.archCrimson}" ${INK} stroke-width="4"/>
      <polygon points="0,0 20,-12 16,12" fill="${PALETTE.archCrimson}" ${INK} stroke-width="4"/>
      <circle cx="0" cy="0" r="6.5" fill="${PALETTE.archGold}" ${INK} stroke-width="3.5"/>
    </g>
    <!-- Tiny boom-mic operator headset -->
    <path d="M-66,-2 C-74,-52 -36,-86 6,-82" fill="none" stroke="${PALETTE.archCrimson}" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M-66,-2 C-74,-52 -36,-86 6,-82" fill="none" ${INK} stroke-width="2.8"/>
    <circle cx="-64" cy="4" r="14" fill="${PALETTE.archCrimson}" ${INK} stroke-width="4.5"/>
    <circle cx="-64" cy="4" r="7" fill="${PALETTE.iceCyan}" ${INK} stroke-width="2.8"/>
    <path d="M-56,14 Q-32,32 -10,28" fill="none" ${INK} stroke-width="4"/>
    <circle cx="-10" cy="28" r="4.5" fill="${PALETTE.iceCyan}" ${INK} stroke-width="2.5"/>
  </g>`;
}

function buildPortraitUmiusi(): string {
  const defs = halftonePattern('ht-umi', PALETTE.iceCyan, 'none', 18, 3.6, 0.32);
  const bg = `
    <rect width="512" height="512" fill="${PALETTE.indigo}"/>
    ${starburst(256, 256, 40, 400, 20, '#1B2D5E', '#131838')}
    <circle cx="256" cy="256" r="236" fill="url(#ht-umi)"/>
    <circle cx="256" cy="256" r="196" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="5" stroke-dasharray="18 14" opacity="0.65"/>
  `;
  const hero = drawChromodorisSlug(264, 276, 1.48, -10, 'goggles');
  const bubbles = [
    bubble(92, 114, 24),
    bubble(426, 108, 18, PALETTE.colaGold),
    bubble(418, 396, 28),
    bubble(94, 416, 19, PALETTE.slugCoral),
    starSpark(120, 184, 16, PALETTE.slugLemon),
    starSpark(404, 190, 14, PALETTE.iceCyan),
  ].join('');
  return wrapSvg(512, 512, defs, bg + hero + bubbles);
}

function buildPortraitPigeon(): string {
  const defs = halftonePattern('ht-pig', PALETTE.mantisEmerald, 'none', 18, 3.6, 0.3);
  const bg = `
    <rect width="512" height="512" fill="#10212E"/>
    ${starburst(256, 256, 36, 400, 20, '#184A52', '#102A38')}
    <circle cx="256" cy="256" r="230" fill="url(#ht-pig)"/>
  `;
  const hero = drawPigeon(242, 276, 1.65, -4);
  const accents = [
    starSpark(102, 116, 18, PALETTE.archGold),
    starSpark(414, 134, 14, PALETTE.iceCyan),
    bubble(410, 390, 20, PALETTE.iceCyan),
    bubble(96, 386, 15, PALETTE.archGold),
  ].join('');
  return wrapSvg(512, 512, defs, bg + hero + accents);
}

function buildPortraitJellyfish(): string {
  const defs = halftonePattern('ht-jel', PALETTE.jellyLavender, 'none', 17, 3.5, 0.34);
  const bg = `
    <rect width="512" height="512" fill="${PALETTE.indigo}"/>
    ${starburst(256, 230, 36, 400, 22, '#2B1B54', '#172E4D')}
    <circle cx="256" cy="256" r="232" fill="url(#ht-jel)"/>
  `;
  const hero = drawMoonJellyfish(256, 222, 1.65, 4);
  const accents = [
    starSpark(98, 128, 17, PALETTE.jellyCyan),
    starSpark(422, 168, 15, PALETTE.slugLemon),
    starSpark(112, 394, 13, PALETTE.jellyLavender),
    bubble(402, 370, 22, PALETTE.jellyCyan),
    bubble(124, 240, 14, PALETTE.jellyLavender),
  ].join('');
  return wrapSvg(512, 512, defs, bg + hero + accents);
}

function buildPortraitPufferfish(): string {
  const defs = halftonePattern('ht-puf', PALETTE.pufferAmber, 'none', 18, 3.5, 0.32);
  const bg = `
    <rect width="512" height="512" fill="#172430"/>
    ${starburst(256, 256, 36, 400, 20, '#224C4A', '#472E33')}
    <circle cx="256" cy="256" r="232" fill="url(#ht-puf)"/>
  `;
  const hero = drawPufferfish(254, 260, 1.62, -6);
  const accents = [
    bubble(88, 122, 24, PALETTE.iceCyan),
    bubble(420, 120, 20, PALETTE.iceCyan),
    bubble(416, 392, 26, PALETTE.iceCyan),
    bubble(98, 398, 16, PALETTE.pufferCream),
    starSpark(140, 94, 14, PALETTE.slugLemon),
  ].join('');
  return wrapSvg(512, 512, defs, bg + hero + accents);
}

function buildPortraitMantis(): string {
  const defs = halftonePattern('ht-man', PALETTE.colaGold, 'none', 18, 3.6, 0.34);
  const bg = `
    <rect width="512" height="512" fill="#1F1224"/>
    ${starburst(256, 256, 38, 400, 20, '#592818', '#33172B')}
    <circle cx="256" cy="256" r="234" fill="url(#ht-man)"/>
  `;
  const hero = drawMantisShrimp(240, 286, 1.62, -6);
  const sparks = `
    <polygon points="344,344 374,316 364,348 398,342 366,368 386,396 350,374 334,400 338,368 308,364" fill="${PALETTE.iceCyan}" ${INK} stroke-width="4"/>
    ${starSpark(354, 356, 16, PALETTE.slugLemon)}
    ${starSpark(104, 122, 16, PALETTE.iceCyan)}
    ${starSpark(414, 134, 14, PALETTE.mantisEmerald)}
  `;
  return wrapSvg(512, 512, defs, bg + hero + sparks);
}

function buildPortraitSlugBoss(): string {
  const defs = halftonePattern('ht-boss', PALETTE.archCrimson, 'none', 18, 3.8, 0.36);
  const bg = `
    <rect width="512" height="512" fill="${PALETTE.indigo}"/>
    ${starburst(256, 250, 38, 400, 22, '#691532', '#360F28')}
    <circle cx="256" cy="256" r="236" fill="url(#ht-boss)"/>
  `;
  const boss = drawLandSlugBoss(256, 274, 1.24);
  const trophy = `
    <g transform="translate(256 410) scale(1.22)">
      ${singleArchSign(0, 0, 1, 0)}
    </g>
    ${starSpark(118, 124, 16, PALETTE.archGold)}
    ${starSpark(396, 118, 18, PALETTE.archGold)}
  `;
  return wrapSvg(512, 512, defs, bg + boss + trophy);
}

function buildPortraitHeron(): string {
  const defs = halftonePattern('ht-her', PALETTE.iceCyan, 'none', 18, 3.5, 0.28);
  const bg = `
    <rect width="512" height="512" fill="${PALETTE.indigo}"/>
    ${starburst(256, 256, 38, 400, 20, '#163D5C', '#115866')}
    <circle cx="256" cy="256" r="236" fill="url(#ht-her)"/>
    <circle cx="256" cy="256" r="196" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="4.5" stroke-dasharray="16 14" opacity="0.55"/>
  `;
  const hero = drawNightHeron(246, 268, 1.62, -4);
  const accents = `
    <path d="M96,104 A26,26 0 1,0 132,138 A21,21 0 1,1 96,104 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="3.5"/>
    ${starSpark(408, 122, 16, PALETTE.iceCyan)}
    ${starSpark(104, 396, 14, PALETTE.archGold)}
    ${bubble(414, 388, 18, PALETTE.iceCyan)}
  `;
  return wrapSvg(512, 512, defs, bg + hero + accents);
}

function buildPortraitOctopus(): string {
  const defs = halftonePattern('ht-oct', PALETTE.iceCyan, 'none', 17, 3.6, 0.32);
  const bg = `
    <rect width="512" height="512" fill="#0F1942"/>
    ${starburst(256, 256, 38, 400, 22, '#1A3B8F', '#14587A')}
    <circle cx="256" cy="256" r="234" fill="url(#ht-oct)"/>
  `;
  const hero = drawBlueRingedOctopus(256, 268, 1.56, 0);
  const electricSparks = `
    <polygon points="74,116 106,96 96,128 130,118 98,148 112,174 82,150 64,174 72,144 46,138" fill="${PALETTE.iceCyan}" ${INK} stroke-width="3.5"/>
    <polygon points="416,120 446,98 434,132 468,128 434,154 446,184 416,158 394,178 404,148 378,138" fill="${PALETTE.slugLemon}" ${INK} stroke-width="3.5"/>
    ${starSpark(106, 394, 17, PALETTE.iceCyan)}
    ${starSpark(414, 388, 16, PALETTE.slugLemon)}
  `;
  return wrapSvg(512, 512, defs, bg + hero + electricSparks);
}

function buildPortraitP2Slug(): string {
  const defs = halftonePattern('ht-p2s', PALETTE.archGold, 'none', 17, 3.6, 0.32);
  const bg = `
    <rect width="512" height="512" fill="#2A0F36"/>
    ${starburst(256, 256, 38, 400, 20, '#6B1854', '#7A3A14')}
    <circle cx="256" cy="256" r="236" fill="url(#ht-p2s)"/>
    <circle cx="256" cy="256" r="196" fill="none" stroke="${PALETTE.mantisEmerald}" stroke-width="5" stroke-dasharray="18 14" opacity="0.65"/>
  `;
  const hero = drawChromodorisSlug(264, 276, 1.48, -10, 'goggles', { variant: 'coral' });
  const accents = [
    bubble(90, 114, 24, PALETTE.iceCyan),
    bubble(424, 112, 18, PALETTE.slugLemon),
    bubble(418, 396, 26, PALETTE.mantisEmerald),
    bubble(96, 414, 19, PALETTE.slugCoral),
    starSpark(118, 184, 16, PALETTE.slugLemon),
    starSpark(404, 190, 14, PALETTE.iceCyan),
  ].join('');
  return wrapSvg(512, 512, defs, bg + hero + accents);
}

function buildPortraitTlbChairman(): string {
  const defs = halftonePattern('ht-tlb', PALETTE.archCrimson, 'none', 16, 3.8, 0.36);
  const bg = `
    <rect width="512" height="512" fill="${PALETTE.indigo}"/>
    ${starburst(256, 256, 36, 400, 22, '#691532', '#34114A')}
    <circle cx="256" cy="256" r="238" fill="url(#ht-tlb)"/>
  `;
  const lightning = `
    <polygon points="56,54 114,148 82,154 122,256 48,168 82,162" fill="${PALETTE.archGold}" ${INK} stroke-width="4"/>
    <polygon points="456,54 398,148 430,154 390,256 464,168 430,162" fill="${PALETTE.iceCyan}" ${INK} stroke-width="4"/>
  `;
  const giantSingleArch = `
    <path d="M96,400 C96,-44 416,-44 416,400 L366,400 C366,38 146,38 146,400 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="6"/>
    <path d="M116,374 C118,52 204,16 252,22 C190,34 134,110 132,374 Z" fill="${PALETTE.archHighlight}" opacity="0.88"/>
  `;
  const chairman = drawLandSlugBoss(256, 294, 1.08, true);
  const archBase = `
    <polygon points="74,394 438,394 454,462 58,462" fill="${PALETTE.archCrimson}" ${INK} stroke-width="6"/>
    <rect x="128" y="408" width="256" height="40" rx="8" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
    ${starSpark(88, 326, 15, PALETTE.archGold)}
    ${starSpark(424, 326, 15, PALETTE.archGold)}
  `;
  return wrapSvg(512, 512, defs, bg + lightning + giantSingleArch + chairman + archBase);
}

function buildTitleKeyart(): string {
  const defs = `
    ${halftonePattern('ht-key-red', PALETTE.proximaVermilion, 'none', 16, 3.4, 0.4)}
    ${halftonePattern('ht-key-cyan', PALETTE.iceCyan, 'none', 20, 3.0, 0.22)}
  `;
  // TOP 22% (y = 0 to ~176) open starry deep-indigo sky!
  const sky = `
    <rect width="600" height="800" fill="${PALETTE.indigo}"/>
    <rect y="180" width="600" height="620" fill="url(#ht-key-cyan)"/>
    ${starSpark(74, 62, 10, PALETTE.cream, 2)}
    ${starSpark(524, 48, 12, PALETTE.iceCyan, 2)}
    ${starSpark(168, 118, 7, PALETTE.slugLemon, 1.8)}
    ${starSpark(440, 112, 9, PALETTE.cream, 2)}
    <circle cx="116" cy="36" r="2.5" fill="${PALETTE.cream}"/>
    <circle cx="288" cy="28" r="2" fill="${PALETTE.iceCyan}"/>
    <circle cx="372" cy="78" r="2.5" fill="${PALETTE.cream}"/>
    <circle cx="562" cy="126" r="2.5" fill="${PALETTE.slugLemon}"/>
    <circle cx="36" cy="134" r="2.5" fill="${PALETTE.cream}"/>
  `;
  const proximaAndSaucers = `
    <circle cx="468" cy="276" r="96" fill="${PALETTE.proximaMagenta}" opacity="0.5"/>
    <circle cx="468" cy="276" r="72" fill="${PALETTE.proximaVermilion}" ${INK} stroke-width="5"/>
    <circle cx="468" cy="276" r="72" fill="url(#ht-key-red)"/>
    <circle cx="468" cy="276" r="38" fill="${PALETTE.slugLemon}" opacity="0.85"/>
    ${retroSaucerWithSlug(138, 250, 0.9, true)}
    ${retroSaucerWithSlug(328, 224, 0.72, true)}
  `;
  const earthAndHighway = `
    <!-- Curved blue Earth at bottom -->
    <ellipse cx="300" cy="836" rx="430" ry="170" fill="${PALETTE.slugCobalt}" ${INK} stroke-width="6"/>
    <ellipse cx="300" cy="836" rx="430" ry="170" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="8" opacity="0.8"/>
    <!-- Fluffy comic clouds -->
    <path d="M24,734 C38,708 78,708 92,728 C114,712 144,724 146,746 L16,746 Z" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
    <path d="M440,740 C456,712 496,714 510,732 C530,718 564,730 568,750 L432,750 Z" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
    <!-- Neon-cyan dashed space highway curving cleanly across mid-left to Proxima -->
    <path d="M142,802 C110,635 190,465 446,320" fill="none" stroke="${PALETTE.ink}" stroke-width="34" stroke-linecap="round" opacity="0.65"/>
    <path d="M142,802 C110,635 190,465 446,320" fill="none" stroke="#1E3C6E" stroke-width="26" stroke-linecap="round" opacity="0.72"/>
    <path d="M142,802 C110,635 190,465 446,320" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="5" stroke-dasharray="16 14" stroke-linecap="round" opacity="0.8"/>
  `;
  const heroSquad = `
    <!-- Fizz & speed wake behind cola ice -->
    <path d="M170,694 L276,554 M222,718 L322,576 M142,664 L244,536" stroke="${PALETTE.iceCyan}" stroke-width="6" stroke-linecap="round" opacity="0.85"/>
    ${colaIceChunk(300, 536, 1.85, -18)}
    ${drawChromodorisSlug(292, 470, 0.92, -16, 'goggles')}
    ${drawPigeon(406, 466, 0.68, -8)}
    ${drawMoonJellyfish(140, 444, 0.6, -12)}
    ${drawPufferfish(466, 586, 0.56, 10)}
    ${bubble(192, 608, 18, PALETTE.iceCyan)}
    ${bubble(386, 622, 22, PALETTE.colaGold)}
    ${bubble(248, 660, 14, PALETTE.iceCyan)}
    ${starSpark(186, 396, 16, PALETTE.slugLemon)}
  `;
  return wrapSvg(600, 800, defs, sky + proximaAndSaucers + earthAndHighway + heroSquad);
}

function buildCutinIpo(): string {
  const defs = halftonePattern('ht-ipo', PALETTE.archGold, 'none', 16, 3.6, 0.34);
  const bg = `
    <rect width="800" height="450" fill="${PALETTE.indigo}"/>
    ${starburst(260, 225, 36, 620, 28, '#2D1442', '#17284F')}
    <rect width="800" height="450" fill="url(#ht-ipo)"/>
    <!-- Horizontal manga speed lines -->
    <line x1="20" y1="54" x2="780" y2="54" stroke="${PALETTE.iceCyan}" stroke-width="5" opacity="0.55"/>
    <line x1="80" y1="108" x2="740" y2="108" stroke="${PALETTE.slugLemon}" stroke-width="4" opacity="0.55"/>
    <line x1="40" y1="364" x2="760" y2="364" stroke="${PALETTE.iceCyan}" stroke-width="5" opacity="0.55"/>
    <line x1="120" y1="408" x2="780" y2="408" stroke="${PALETTE.proximaVermilion}" stroke-width="4" opacity="0.65"/>
  `;
  const marketBell = `
    <!-- Geometric shockwave rings around ringing golden bell -->
    <circle cx="220" cy="225" r="154" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="6" stroke-dasharray="22 14"/>
    <circle cx="220" cy="225" r="118" fill="none" stroke="${PALETTE.slugLemon}" stroke-width="7"/>
    <path d="M84,174 Q64,224 84,274 M356,174 Q376,224 356,274" fill="none" stroke="${PALETTE.archGold}" stroke-width="7" stroke-linecap="round"/>
    <!-- Bold stylized golden ringing market bell -->
    <g transform="translate(220 222) rotate(-14)">
      <path d="M-24,-78 C-24,-100 24,-100 24,-78" fill="none" stroke="${PALETTE.archGold}" stroke-width="10" stroke-linecap="round"/>
      <path d="M-64,48 C-56,-30 -44,-74 0,-74 C44,-74 56,-30 64,48 L78,66 L-78,66 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="6"/>
      <path d="M-40,34 C-34,-24 -24,-54 -8,-58" fill="none" stroke="${PALETTE.archHighlight}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="14" cy="76" r="16" fill="${PALETTE.colaDark}" ${INK} stroke-width="5"/>
    </g>
    <!-- Fizzy cola splashes & bubbles -->
    <path d="M98,118 Q62,84 44,116 Q80,124 98,118 Z" fill="${PALETTE.colaGold}" ${INK} stroke-width="4"/>
    <path d="M324,332 Q364,370 382,336 Q344,328 324,332 Z" fill="${PALETTE.colaDark}" ${INK} stroke-width="4"/>
    ${bubble(108, 326, 20, PALETTE.colaGold)}
    ${bubble(340, 126, 18, PALETTE.iceCyan)}
  `;
  const coolSlug = `
    ${drawChromodorisSlug(578, 240, 1.38, -8, 'sunglasses')}
    ${starSpark(694, 152, 22, PALETTE.archHighlight)}
    ${starSpark(462, 118, 16, PALETTE.iceCyan)}
  `;
  return wrapSvg(800, 450, defs, bg + marketBell + coolSlug);
}

function buildCardStage1(): string {
  const defs = halftonePattern('ht-s1', PALETTE.iceCyan, 'none', 18, 3.0, 0.25);
  const bg = `
    <rect width="800" height="450" fill="${PALETTE.indigo}"/>
    <rect width="800" height="450" fill="url(#ht-s1)"/>
    ${starSpark(110, 74, 12, PALETTE.cream, 2.5)}
    ${starSpark(692, 68, 14, PALETTE.slugLemon, 2.5)}
    ${starSpark(422, 54, 9, PALETTE.iceCyan, 2)}
  `;
  const earth = `
    <ellipse cx="260" cy="480" rx="440" ry="180" fill="${PALETTE.slugCobalt}" ${INK} stroke-width="6"/>
    <ellipse cx="260" cy="480" rx="440" ry="180" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="8" opacity="0.8"/>
    <path d="M58,368 C74,338 118,338 134,360 C158,342 192,356 196,380 L48,380 Z" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
    <path d="M294,398 C310,372 346,374 358,392 C378,380 404,392 406,412 L286,412 Z" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
  `;
  const highway = `
    <path d="M120,450 C250,330 480,234 800,192" fill="none" stroke="${PALETTE.ink}" stroke-width="48" stroke-linecap="round"/>
    <path d="M120,450 C250,330 480,234 800,192" fill="none" stroke="#1F3B6D" stroke-width="36" stroke-linecap="round"/>
    <path d="M120,450 C250,330 480,234 800,192" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="6" stroke-dasharray="22 16" stroke-linecap="round"/>
    <!-- Crimson-and-gold retro streetlamps -->
    <g transform="translate(248 336)">
      <path d="M0,24 L0,-36 Q0,-54 22,-54" fill="none" stroke="${PALETTE.archCrimson}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="24" cy="-54" r="9" fill="${PALETTE.archGold}" ${INK} stroke-width="3.5"/>
    </g>
    <g transform="translate(462 246) scale(0.84)">
      <path d="M0,24 L0,-36 Q0,-54 22,-54" fill="none" stroke="${PALETTE.archCrimson}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="24" cy="-54" r="9" fill="${PALETTE.archGold}" ${INK} stroke-width="3.5"/>
    </g>
  `;
  const saucersAndComet = `
    ${retroSaucerWithSlug(580, 108, 0.92, true)}
    ${retroSaucerWithSlug(714, 152, 0.72, true)}
    <!-- Zooming faceted cola-ice comet -->
    <path d="M40,260 L214,220 M64,296 L236,248" stroke="${PALETTE.colaGold}" stroke-width="8" stroke-linecap="round"/>
    ${colaIceChunk(256, 224, 0.95, 16)}
    ${bubble(158, 250, 14, PALETTE.iceCyan)}
    ${bubble(112, 272, 10, PALETTE.colaGold)}
  `;
  return wrapSvg(800, 450, defs, bg + earth + highway + saucersAndComet);
}

function buildCardStage2(): string {
  const defs = `
    ${halftonePattern('ht-s2-m', PALETTE.proximaMagenta, 'none', 16, 3.8, 0.42)}
    ${halftonePattern('ht-s2-a', PALETTE.colaGold, 'none', 20, 3.2, 0.3)}
  `;
  const bg = `
    <rect width="800" height="450" fill="${PALETTE.indigo}"/>
    <path d="M-40,120 C160,20 340,220 560,110 C680,50 760,110 840,70 L840,450 L-40,450 Z" fill="#3B1240"/>
    <path d="M-40,120 C160,20 340,220 560,110 C680,50 760,110 840,70 L840,340 L-40,340 Z" fill="url(#ht-s2-m)"/>
    <circle cx="400" cy="210" r="220" fill="url(#ht-s2-a)"/>
    <!-- Red star horizon peeking at right -->
    <circle cx="770" cy="360" r="140" fill="${PALETTE.proximaVermilion}" ${INK} stroke-width="5"/>
    <circle cx="770" cy="360" r="90" fill="${PALETTE.colaGold}" opacity="0.65"/>
  `;
  const fryAsteroids = `
    <!-- Golden crinkle fry asteroids -->
    <g transform="translate(154 148) rotate(-24)">
      <rect x="-64" y="-16" width="128" height="32" rx="6" fill="${PALETTE.archGold}" ${INK} stroke-width="5"/>
      <rect x="-56" y="-10" width="112" height="10" fill="${PALETTE.archHighlight}" opacity="0.75"/>
    </g>
    <g transform="translate(274 282) rotate(18)">
      <rect x="-48" y="-14" width="96" height="28" rx="5" fill="${PALETTE.pufferAmber}" ${INK} stroke-width="5"/>
      <rect x="-40" y="-8" width="80" height="8" fill="${PALETTE.archGold}" opacity="0.8"/>
    </g>
    <g transform="translate(566 132) rotate(-38)">
      <rect x="-54" y="-15" width="108" height="30" rx="5" fill="${PALETTE.archGold}" ${INK} stroke-width="5"/>
    </g>
    <!-- Burger-box satellites (no text!) -->
    <g transform="translate(432 238) rotate(-10)">
      <rect x="-78" y="-14" width="38" height="28" rx="3" fill="${PALETTE.slugCobalt}" ${INK} stroke-width="4"/>
      <rect x="40" y="-14" width="38" height="28" rx="3" fill="${PALETTE.slugCobalt}" ${INK} stroke-width="4"/>
      <polygon points="-38,4 38,4 32,24 -32,24" fill="${PALETTE.archCrimson}" ${INK} stroke-width="4.5"/>
      <polygon points="-42,-20 42,-20 38,4 -38,4" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
      <rect x="-34" y="-4" width="68" height="10" fill="${PALETTE.archGold}" ${INK} stroke-width="3"/>
      <line x1="0" y1="-20" x2="0" y2="-40" ${INK} stroke-width="4"/>
      <circle cx="0" cy="-42" r="6" fill="${PALETTE.iceCyan}" ${INK} stroke-width="3"/>
    </g>
    ${starSpark(114, 336, 16, PALETTE.iceCyan)}
    ${starSpark(638, 260, 14, PALETTE.slugLemon)}
  `;
  return wrapSvg(800, 450, defs, bg + fryAsteroids);
}

function buildCardStage3(): string {
  const defs = halftonePattern('ht-s3', PALETTE.proximaMagenta, 'none', 15, 3.8, 0.42);
  const star = `
    <rect width="800" height="450" fill="${PALETTE.indigo}"/>
    <!-- Colossal incandescent red dwarf star -->
    <circle cx="400" cy="240" r="245" fill="${PALETTE.proximaMagenta}" opacity="0.45"/>
    <circle cx="400" cy="240" r="196" fill="${PALETTE.proximaVermilion}" ${INK} stroke-width="6"/>
    <circle cx="400" cy="240" r="196" fill="url(#ht-s3)"/>
    <circle cx="400" cy="220" r="118" fill="${PALETTE.colaGold}" opacity="0.78"/>
    <circle cx="400" cy="214" r="68" fill="${PALETTE.slugLemon}" opacity="0.88"/>
    <!-- Curling comic solar-flare ribbons -->
    <path d="M210,206 C152,144 190,62 256,88 C216,104 206,144 234,166 Z" fill="${PALETTE.proximaVermilion}" ${INK} stroke-width="4.5"/>
    <path d="M590,206 C648,144 610,62 544,88 C584,104 594,144 566,166 Z" fill="${PALETTE.proximaVermilion}" ${INK} stroke-width="4.5"/>
  `;
  const fortress = `
    <!-- Grand silhouetted retro space fortress assembled from stacked SINGLE golden arch towers & radar dishes -->
    <g transform="translate(400 286)">
      ${singleArchSign(-128, 12, 1.05, 0)}
      ${singleArchSign(128, 12, 1.05, 0)}
      ${singleArchSign(-64, -36, 1.15, 0)}
      ${singleArchSign(64, -36, 1.15, 0)}
      ${singleArchSign(0, -96, 1.38, 0)}
      <!-- Radar dishes -->
      <path d="M-158,-34 C-140,-58 -114,-58 -100,-34 Z" fill="${PALETTE.iceCyan}" ${INK} stroke-width="4"/>
      <line x1="-129" y1="-48" x2="-129" y2="-70" ${INK} stroke-width="4"/>
      <path d="M100,-34 C114,-58 140,-58 158,-34 Z" fill="${PALETTE.iceCyan}" ${INK} stroke-width="4"/>
      <line x1="129" y1="-48" x2="129" y2="-70" ${INK} stroke-width="4"/>
      <!-- Fortress base platform -->
      <polygon points="-210,58 210,58 178,94 -178,94" fill="${PALETTE.indigo}" ${INK} stroke-width="5.5"/>
      <rect x="-152" y="66" width="304" height="12" rx="4" fill="${PALETTE.archCrimson}"/>
    </g>
    <!-- Cyan highway leading straight into fortress gate -->
    <polygon points="220,450 580,450 448,376 352,376" fill="#17325E" ${INK} stroke-width="5"/>
    <line x1="400" y1="450" x2="400" y2="378" stroke="${PALETTE.iceCyan}" stroke-width="7" stroke-dasharray="14 10" stroke-linecap="round"/>
    <line x1="234" y1="450" x2="354" y2="378" stroke="${PALETTE.iceCyan}" stroke-width="5"/>
    <line x1="566" y1="450" x2="446" y2="378" stroke="${PALETTE.iceCyan}" stroke-width="5"/>
  `;
  return wrapSvg(800, 450, defs, star + fortress);
}

function drawOrderBuoy(x: number, y: number, scale = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <line x1="0" y1="-42" x2="0" y2="-64" ${INK} stroke-width="4.5"/>
    <circle cx="0" cy="-68" r="7" fill="${PALETTE.iceCyan}" ${INK} stroke-width="3"/>
    <ellipse cx="0" cy="36" rx="34" ry="10" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="4.5" opacity="0.85"/>
    <rect x="-26" y="-42" width="52" height="70" rx="14" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5"/>
    <rect x="-18" y="-32" width="36" height="24" rx="5" fill="${PALETTE.cream}" ${INK} stroke-width="3.5"/>
    <circle cx="0" cy="10" r="10" fill="${PALETTE.archGold}" ${INK} stroke-width="3.5"/>
    <circle cx="0" cy="10" r="4" fill="${PALETTE.iceCyan}"/>
  </g>`;
}

function drawSaucerVan(x: number, y: number, scale = 1, rotDeg = 0): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <path d="M-84,8 L-126,18 M-78,-4 L-116,2" stroke="${PALETTE.iceCyan}" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="0" cy="12" rx="68" ry="20" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5"/>
    <ellipse cx="0" cy="4" rx="60" ry="14" fill="${PALETTE.cream}" ${INK} stroke-width="4"/>
    <rect x="-34" y="-22" width="56" height="26" rx="10" fill="${PALETTE.archGold}" ${INK} stroke-width="4.5"/>
    <path d="M6,-20 L34,-20 C42,-20 46,-8 46,2 L6,2 Z" fill="${PALETTE.iceCyan}" fill-opacity="0.7" ${INK} stroke-width="4"/>
    <circle cx="-38" cy="12" r="4.5" fill="${PALETTE.iceCyan}"/>
    <circle cx="0" cy="16" r="4.5" fill="${PALETTE.iceCyan}"/>
    <circle cx="38" cy="12" r="4.5" fill="${PALETTE.iceCyan}"/>
  </g>`;
}

function buildCardStage4(): string {
  const defs = halftonePattern('ht-s4', PALETTE.iceCyan, 'none', 18, 3.2, 0.24);
  const sky = `
    <rect width="1024" height="576" fill="${PALETTE.indigo}"/>
    <rect width="1024" height="576" fill="url(#ht-s4)"/>
    ${starSpark(118, 86, 13, PALETTE.cream, 2.5)}
    ${starSpark(894, 92, 14, PALETTE.slugLemon, 2.5)}
    ${starSpark(540, 62, 10, PALETTE.iceCyan, 2)}
    ${starSpark(742, 142, 11, PALETTE.cream, 2)}
    <circle cx="288" cy="64" r="3" fill="${PALETTE.cream}"/>
    <circle cx="964" cy="176" r="3" fill="${PALETTE.iceCyan}"/>
  `;
  const blueEarth = `
    <circle cx="210" cy="240" r="148" fill="${PALETTE.slugCobalt}" ${INK} stroke-width="6"/>
    <circle cx="210" cy="240" r="148" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="9" opacity="0.8"/>
    <path d="M108,186 C132,158 178,162 194,186 C216,172 246,184 248,208 L100,208 Z" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
    <path d="M188,286 C214,256 268,260 284,284 C306,272 330,284 332,306 L180,306 Z" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
  `;
  const threeLaneHighway = `
    <!-- Outer roadbed curving from foreground toward blue Earth -->
    <path d="M620,606 C580,450 470,350 280,288" fill="none" stroke="${PALETTE.ink}" stroke-width="290" stroke-linecap="round"/>
    <path d="M620,606 C580,450 470,350 280,288" fill="none" stroke="#182F5E" stroke-width="264" stroke-linecap="round"/>
    <!-- 3 glowing cyan lanes (left, center, right) -->
    <path d="M498,606 C472,468 386,368 258,302" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="10" stroke-linecap="round" opacity="0.9"/>
    <path d="M620,606 C580,450 470,350 280,288" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="10" stroke-linecap="round" opacity="0.95"/>
    <path d="M742,606 C688,432 554,332 302,274" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="10" stroke-linecap="round" opacity="0.9"/>
    <!-- Center dashed stripes inside each of the 3 lanes -->
    <path d="M558,606 C526,458 428,358 269,295" fill="none" stroke="#99F7FF" stroke-width="5" stroke-dasharray="18 16" stroke-linecap="round"/>
    <path d="M680,606 C634,440 512,340 291,281" fill="none" stroke="#99F7FF" stroke-width="5" stroke-dasharray="18 16" stroke-linecap="round"/>
  `;
  const dinerGantry = `
    <g transform="translate(514 294) rotate(-18)">
      <!-- Gantry support pillars -->
      <rect x="-176" y="-12" width="22" height="176" rx="4" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5"/>
      <rect x="154" y="-12" width="22" height="176" rx="4" fill="${PALETTE.archCrimson}" ${INK} stroke-width="5"/>
      <!-- Overhead gantry beam -->
      <rect x="-192" y="-38" width="384" height="38" rx="8" fill="${PALETTE.indigo}" ${INK} stroke-width="5.5"/>
      <rect x="-178" y="-28" width="356" height="18" rx="5" fill="${PALETTE.archCrimson}" ${INK} stroke-width="3.5"/>
      <line x1="-172" y1="-19" x2="172" y2="-19" stroke="${PALETTE.iceCyan}" stroke-width="5" stroke-dasharray="22 14" stroke-linecap="round"/>
      <!-- Topped with a SINGLE golden arch -->
      <g transform="translate(0 -104) scale(1.38)">
        ${singleArchSign(0, 0, 1, 0)}
      </g>
    </g>
  `;
  const buoysAndVans = `
    ${drawOrderBuoy(276, 464, 1.08)}
    ${drawOrderBuoy(846, 398, 1.15)}
    ${drawSaucerVan(634, 496, 1.12, -16)}
    ${drawSaucerVan(436, 366, 0.8, -22)}
    ${retroSaucerWithSlug(834, 178, 0.88, true)}
  `;
  return wrapSvg(1024, 576, defs, sky + blueEarth + threeLaneHighway + dinerGantry + buoysAndVans);
}

function buildCutinTagIpo(): string {
  const defs = halftonePattern('ht-tag-ipo', PALETTE.archGold, 'none', 16, 3.6, 0.3);
  const bg = `
    <rect width="1024" height="576" fill="${PALETTE.indigo}"/>
    ${starburst(512, 288, 36, 760, 28, '#3B1248', '#152B5C')}
    <rect width="1024" height="576" fill="url(#ht-tag-ipo)"/>
    <!-- Cyan / gold / magenta speedlines -->
    <line x1="20" y1="68" x2="1004" y2="68" stroke="${PALETTE.iceCyan}" stroke-width="6" opacity="0.7"/>
    <line x1="64" y1="126" x2="960" y2="126" stroke="${PALETTE.slugCoral}" stroke-width="5" opacity="0.7"/>
    <line x1="40" y1="196" x2="984" y2="196" stroke="${PALETTE.archGold}" stroke-width="4" opacity="0.6"/>
    <line x1="40" y1="396" x2="984" y2="396" stroke="${PALETTE.archGold}" stroke-width="5" opacity="0.65"/>
    <line x1="72" y1="454" x2="952" y2="454" stroke="${PALETTE.slugCoral}" stroke-width="6" opacity="0.7"/>
    <line x1="24" y1="512" x2="1000" y2="512" stroke="${PALETTE.iceCyan}" stroke-width="6" opacity="0.7"/>
  `;
  const clashingBells = `
    <!-- Golden shockwaves -->
    <circle cx="512" cy="288" r="196" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="6" stroke-dasharray="26 16"/>
    <circle cx="512" cy="288" r="144" fill="none" stroke="${PALETTE.archGold}" stroke-width="8"/>
    <polygon points="512,92 544,194 646,160 584,248 688,288 584,328 646,416 544,382 512,484 480,382 378,416 440,328 336,288 440,248 378,160 480,194" fill="${PALETTE.slugLemon}" fill-opacity="0.32" stroke="${PALETTE.archGold}" stroke-width="5"/>
    <!-- Left gleaming brass bell -->
    <g transform="translate(454 274) rotate(22) scale(0.95)">
      <path d="M-22,-74 C-22,-94 22,-94 22,-74" fill="none" stroke="${PALETTE.archGold}" stroke-width="10" stroke-linecap="round"/>
      <path d="M-60,44 C-52,-28 -40,-70 0,-70 C40,-70 52,-28 60,44 L74,62 L-74,62 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="6"/>
      <path d="M-36,30 C-30,-22 -20,-50 -6,-54" fill="none" stroke="${PALETTE.archHighlight}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="14" cy="72" r="15" fill="${PALETTE.colaDark}" ${INK} stroke-width="5"/>
    </g>
    <!-- Right gleaming brass bell -->
    <g transform="translate(570 274) rotate(-22) scale(0.95)">
      <path d="M-22,-74 C-22,-94 22,-94 22,-74" fill="none" stroke="${PALETTE.archGold}" stroke-width="10" stroke-linecap="round"/>
      <path d="M-60,44 C-52,-28 -40,-70 0,-70 C40,-70 52,-28 60,44 L74,62 L-74,62 Z" fill="${PALETTE.archGold}" ${INK} stroke-width="6"/>
      <path d="M36,30 C30,-22 20,-50 6,-54" fill="none" stroke="${PALETTE.archHighlight}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="-14" cy="72" r="15" fill="${PALETTE.colaDark}" ${INK} stroke-width="5"/>
    </g>
    <!-- Impact star & fizzy cola splashes -->
    ${starSpark(512, 294, 34, '#FFFFFF', 4)}
    <path d="M404,132 Q370,84 342,122 Q382,136 404,132 Z" fill="${PALETTE.colaGold}" ${INK} stroke-width="4.5"/>
    <path d="M620,132 Q654,84 682,122 Q642,136 620,132 Z" fill="${PALETTE.colaGold}" ${INK} stroke-width="4.5"/>
    <path d="M412,438 Q372,486 346,448 Q386,434 412,438 Z" fill="${PALETTE.colaDark}" ${INK} stroke-width="4.5"/>
    <path d="M612,438 Q652,486 678,448 Q638,434 612,438 Z" fill="${PALETTE.colaDark}" ${INK} stroke-width="4.5"/>
    ${bubble(418, 404, 18, PALETTE.colaGold)}
    ${bubble(606, 404, 18, PALETTE.iceCyan)}
    ${bubble(432, 168, 16, PALETTE.iceCyan)}
    ${bubble(592, 168, 16, PALETTE.colaGold)}
  `;
  const chargingSlugs = `
    ${drawChromodorisSlug(206, 308, 1.38, -8, 'goggles', { variant: 'blue' })}
    ${drawChromodorisSlug(818, 308, 1.38, 8, 'goggles', { variant: 'coral', flipX: true })}
    ${starSpark(112, 136, 18, PALETTE.iceCyan)}
    ${starSpark(912, 136, 18, PALETTE.slugCoral)}
  `;
  return wrapSvg(1024, 576, defs, bg + clashingBells + chargingSlugs);
}

function parachuteArch(x: number, y: number, scale: number, rotDeg: number): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <line x1="-24" y1="-22" x2="-12" y2="12" stroke="${PALETTE.cream}" stroke-width="2.5"/>
    <line x1="24" y1="-22" x2="12" y2="12" stroke="${PALETTE.cream}" stroke-width="2.5"/>
    <line x1="0" y1="-16" x2="0" y2="12" stroke="${PALETTE.cream}" stroke-width="2"/>
    <circle cx="0" cy="-38" r="28" fill="${PALETTE.iceCyan}" fill-opacity="0.38" ${INK} stroke-width="3.5"/>
    <ellipse cx="-10" cy="-48" rx="8" ry="4" transform="rotate(-30 -10 -48)" fill="#FFFFFF" opacity="0.85"/>
    ${singleArchSign(0, 22, 0.56, 0)}
  </g>`;
}

function buildEndingVictory(): string {
  const defs = `
    <linearGradient id="citypop-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FF66A6"/>
      <stop offset="55%" stop-color="#FFC928"/>
      <stop offset="100%" stop-color="#7FF6FF"/>
    </linearGradient>
    ${halftonePattern('ht-end', PALETTE.slugCoral, 'none', 16, 3.0, 0.25)}
  `;
  const skyAndSea = `
    <rect width="800" height="250" fill="url(#citypop-sky)"/>
    <rect width="800" height="140" fill="url(#ht-end)"/>
    <!-- Setting City-Pop sun disc -->
    <circle cx="400" cy="218" r="88" fill="#FFF3A8" ${INK} stroke-width="4"/>
    <rect x="300" y="182" width="200" height="6" fill="#FF9278"/>
    <rect x="300" y="200" width="200" height="8" fill="#FF9278"/>
    <!-- Turquoise-cobalt ocean horizon -->
    <rect y="220" width="800" height="96" fill="#2094C4" ${INK} stroke-width="4"/>
    <line x1="280" y1="240" x2="520" y2="240" stroke="#FFF3A8" stroke-width="4" stroke-linecap="round"/>
    <line x1="330" y1="258" x2="470" y2="258" stroke="#FFF3A8" stroke-width="4" stroke-linecap="round"/>
    <line x1="90" y1="274" x2="210" y2="274" stroke="${PALETTE.iceCyan}" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="590" y1="268" x2="720" y2="268" stroke="${PALETTE.iceCyan}" stroke-width="3.5" stroke-linecap="round"/>
    <!-- Golden sandy beach -->
    <path d="M0,308 Q400,282 800,308 L800,450 L0,450 Z" fill="${PALETTE.pufferCream}" ${INK} stroke-width="5"/>
    <path d="M0,318 Q400,294 800,318" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>
  `;
  const parachutes = [
    parachuteArch(88, 72, 0.9, -8),
    parachuteArch(212, 114, 0.72, 6),
    parachuteArch(328, 66, 0.65, -4),
    parachuteArch(486, 78, 0.74, 8),
    parachuteArch(612, 122, 0.86, -6),
    parachuteArch(724, 70, 0.78, 5),
    parachuteArch(142, 178, 0.56, 4),
    parachuteArch(672, 186, 0.58, -7),
  ].join('');
  const beachParty = `
    <!-- Tiny sparkling souvenir cola ice chunk in center -->
    ${colaIceChunk(400, 388, 0.68, -6)}
    ${starSpark(400, 344, 13, '#FFFFFF', 2.5)}
    <!-- All 5 cute non-humanoid real creatures celebrating on the shore -->
    ${drawMoonJellyfish(264, 294, 0.55, -8)}
    ${drawChromodorisSlug(264, 386, 0.78, 4, 'goggles')}
    ${drawPigeon(128, 378, 0.68, 4)}
    ${drawPufferfish(534, 380, 0.64, -6)}
    ${drawMantisShrimp(676, 378, 0.74, -4)}
  `;
  return wrapSvg(800, 450, defs, skyAndSea + parachutes + beachParty);
}

function drawStripedSodaCup(
  x: number,
  y: number,
  scale = 1,
  rotDeg = 0,
  stripeColor: string = PALETTE.archCrimson,
): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotDeg}) scale(${scale})">
    <path d="M4,-22 L12,-50 L32,-56" fill="none" stroke="${PALETTE.iceCyan}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4,-22 L12,-50 L32,-56" fill="none" ${INK} stroke-width="2.5"/>
    <polygon points="-24,-18 24,-18 17,34 -17,34" fill="${PALETTE.cream}" ${INK} stroke-width="4.5"/>
    <polygon points="-14,-18 -4,-18 -6,34 -12,34" fill="${stripeColor}"/>
    <polygon points="6,-18 16,-18 12,34 4,34" fill="${stripeColor}"/>
    <rect x="-27" y="-26" width="54" height="10" rx="4" fill="${PALETTE.iceCyan}" ${INK} stroke-width="4"/>
  </g>`;
}

function drawPalmSilhouette(x: number, y: number, scale = 1, flipX = false): string {
  const sx = flipX ? -scale : scale;
  return `<g transform="translate(${x} ${y}) scale(${sx} ${scale})" fill="#191130" ${INK} stroke-width="4">
    <path d="M-12,180 C-26,90 -6,20 34,-64 L50,-58 C18,22 2,90 14,180 Z"/>
    <path d="M40,-62 C-12,-96 -62,-76 -92,-38 C-48,-54 -8,-52 34,-50 Z"/>
    <path d="M42,-64 C2,-120 -50,-124 -86,-102 C-38,-104 4,-86 36,-58 Z"/>
    <path d="M44,-64 C48,-126 102,-130 138,-100 C94,-104 60,-84 48,-58 Z"/>
    <path d="M46,-60 C96,-88 142,-62 164,-24 C122,-46 82,-48 44,-50 Z"/>
    <path d="M42,-58 C64,-28 84,8 84,44 C64,12 50,-22 38,-50 Z"/>
  </g>`;
}

function buildEndingTrueReturn(): string {
  const defs = `
    <linearGradient id="dawn-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FF7BA9"/>
      <stop offset="48%" stop-color="#FFB647"/>
      <stop offset="100%" stop-color="#FFF099"/>
    </linearGradient>
    ${halftonePattern('ht-true-end', PALETTE.colaGold, 'none', 18, 3.0, 0.24)}
  `;
  const skyAndSea = `
    <rect width="1024" height="310" fill="url(#dawn-sky)"/>
    <rect width="1024" height="170" fill="url(#ht-true-end)"/>
    <!-- Golden dawn sun -->
    <circle cx="512" cy="264" r="110" fill="#FFF7BD" ${INK} stroke-width="4.5"/>
    <rect x="380" y="222" width="264" height="7" fill="#FF9E6D"/>
    <rect x="380" y="244" width="264" height="9" fill="#FF9E6D"/>
    <!-- Calm dawn ocean -->
    <rect y="266" width="1024" height="112" fill="#239CC9" ${INK} stroke-width="4"/>
    <line x1="364" y1="292" x2="660" y2="292" stroke="#FFF7BD" stroke-width="5" stroke-linecap="round"/>
    <line x1="422" y1="314" x2="602" y2="314" stroke="#FFF7BD" stroke-width="4.5" stroke-linecap="round"/>
    <line x1="128" y1="334" x2="278" y2="334" stroke="${PALETTE.iceCyan}" stroke-width="4" stroke-linecap="round"/>
    <line x1="744" y1="328" x2="904" y2="328" stroke="${PALETTE.iceCyan}" stroke-width="4" stroke-linecap="round"/>
    <!-- Golden sandy beach -->
    <path d="M0,372 Q512,336 1024,372 L1024,576 L0,576 Z" fill="${PALETTE.pufferCream}" ${INK} stroke-width="5.5"/>
    <path d="M0,384 Q512,348 1024,384" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/>
    <!-- Tidepool in sand -->
    <ellipse cx="512" cy="484" rx="196" ry="52" fill="#2BB3E0" ${INK} stroke-width="5"/>
    <ellipse cx="512" cy="480" rx="164" ry="38" fill="${PALETTE.iceCyan}" fill-opacity="0.45"/>
    <path d="M402,482 Q472,468 552,480" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
    <path d="M518,500 Q590,492 644,498" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/>
  `;
  const palmsAndParachutes = `
    ${parachuteArch(166, 94, 0.96, -8)}
    ${parachuteArch(342, 134, 0.78, 7)}
    ${parachuteArch(476, 78, 0.7, -4)}
    ${parachuteArch(676, 96, 0.82, 8)}
    ${parachuteArch(850, 128, 0.92, -7)}
    ${drawPalmSilhouette(56, 232, 1.32, false)}
    ${drawPalmSilhouette(968, 232, 1.32, true)}
  `;
  const relaxingFriends = `
    <!-- Striped soda cups & souvenir cola ice by the tidepool -->
    ${drawStripedSodaCup(302, 504, 1.05, -6, PALETTE.archCrimson)}
    ${drawStripedSodaCup(716, 502, 1.05, 8, PALETTE.slugCoral)}
    ${colaIceChunk(512, 466, 0.56, -8)}
    ${starSpark(512, 424, 12, '#FFFFFF', 2.5)}
    <!-- Blue + coral sea slugs & friends relaxing near tidepool -->
    ${drawMoonJellyfish(434, 376, 0.54, -8)}
    ${drawPigeon(164, 464, 0.76, 4)}
    ${drawChromodorisSlug(344, 424, 0.82, 4, 'goggles', { variant: 'blue' })}
    ${drawChromodorisSlug(682, 424, 0.82, -4, 'goggles', { variant: 'coral', flipX: true })}
    ${drawNightHeron(216, 390, 0.62, 4)}
    ${drawBlueRingedOctopus(596, 388, 0.54, -4)}
    ${drawPufferfish(812, 404, 0.62, -6)}
    ${drawMantisShrimp(864, 492, 0.76, -6)}
  `;
  return wrapSvg(1024, 576, defs, skyAndSea + palmsAndParachutes + relaxingFriends);
}

const ART_BUILDERS: Record<ArtId, () => string> = {
  'title-keyart': buildTitleKeyart,
  'portrait-umiusi': buildPortraitUmiusi,
  'portrait-pigeon': buildPortraitPigeon,
  'portrait-jellyfish': buildPortraitJellyfish,
  'portrait-pufferfish': buildPortraitPufferfish,
  'portrait-mantis': buildPortraitMantis,
  'portrait-slug-boss': buildPortraitSlugBoss,
  'portrait-heron': buildPortraitHeron,
  'portrait-octopus': buildPortraitOctopus,
  'portrait-p2-slug': buildPortraitP2Slug,
  'portrait-tlb-chairman': buildPortraitTlbChairman,
  'cutin-ipo': buildCutinIpo,
  'cutin-tag-ipo': buildCutinTagIpo,
  'card-stage1': buildCardStage1,
  'card-stage2': buildCardStage2,
  'card-stage3': buildCardStage3,
  'card-stage4': buildCardStage4,
  'ending-victory': buildEndingVictory,
  'ending-true-return': buildEndingTrueReturn,
};

/**
 * Returns a memoized, URL-encoded SVG data URI for any UMIUSI GT artwork ID.
 */
export function getFallbackArtDataUri(id: ArtId): string {
  const cached = memoCache.get(id);
  if (cached !== undefined) {
    return cached;
  }
  const svg = ART_BUILDERS[id]();
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  memoCache.set(id, dataUri);
  return dataUri;
}
