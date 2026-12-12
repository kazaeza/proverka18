import * as maxBridge from '../bridge/maxBridge.ts';
import type { VerdictStamp } from '../data/verdicts.ts';

const CARD_W = 1080;
const CARD_H = 1920;

type Canvas2DContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function drawRoundedRect(
  ctx: Canvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(ctx: Canvas2DContext, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function createSurface(width: number, height: number): {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  ctx: Canvas2DContext;
} {
  if (
    typeof OffscreenCanvas !== 'undefined' &&
    typeof OffscreenCanvas.prototype.convertToBlob === 'function'
  ) {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable');
  }
  return { canvas, ctx };
}

async function surfaceToBlob(canvas: OffscreenCanvas | HTMLCanvasElement): Promise<Blob> {
  if ('convertToBlob' in canvas && typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: 'image/png' });
  }
  return new Promise<Blob>((resolve, reject) => {
    (canvas as HTMLCanvasElement).toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG export failed'));
    }, 'image/png');
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('DataURL conversion failed'));
    };
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function drawDistressedStamp(
  targetCtx: Canvas2DContext,
  stampLabel: string,
  color: string,
  cx: number,
  cy: number,
): void {
  const sw = 720;
  const sh = 240;
  const { canvas: stampCanvas, ctx } = createSurface(sw, sh);

  ctx.save();
  ctx.translate(sw / 2, sh / 2);
  ctx.rotate((-5 * Math.PI) / 180);

  // Outer frame
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, -310, -82, 620, 164, 20);
  ctx.stroke();

  // Inner frame
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, -296, -68, 592, 136, 12);
  ctx.stroke();

  // Stamp text
  ctx.fillStyle = color;
  ctx.font = '800 50px "Golos Text", system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textWidth = ctx.measureText(stampLabel).width;
  if (textWidth > 540) {
    const scale = 540 / textWidth;
    ctx.scale(scale, scale);
  }
  ctx.fillText(stampLabel, 0, 2);
  ctx.restore();

  // Subtle deterministic rubber ink speckles (destination-out)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  let seed = 18018;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const rx = rand() * sw;
    const ry = rand() * sh;
    const rad = 0.8 + rand() * 2.2;
    ctx.fillStyle = `rgba(0,0,0,${(0.15 + rand() * 0.35).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  targetCtx.drawImage(stampCanvas, cx - sw / 2, cy - sh / 2);
}

export async function generateAndDownloadVerdictCard(payload: {
  verdict: VerdictStamp;
  totalScore: number;
  firstName: string | null;
  ticketsTotal: number;
}): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, 300)),
    ]);
  }

  const { canvas, ctx } = createSurface(CARD_W, CARD_H);
  const { verdict, firstName, ticketsTotal } = payload;

  // Stone editorial backdrop (#EBE8E0)
  ctx.fillStyle = '#EBE8E0';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle top label
  ctx.fillStyle = '#64625C';
  ctx.font = '700 30px "Golos Text", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ПРОВЕРКА НА 18+', CARD_W / 2, 162);

  if (firstName) {
    ctx.fillStyle = '#181A1F';
    ctx.font = '600 32px "Golos Text", system-ui, sans-serif';
    ctx.fillText(`Вердикт для: ${firstName}`, CARD_W / 2, 224);
  }

  // Main collectible white card
  const cardX = 76;
  const cardY = 286;
  const cardW = CARD_W - 152;
  const cardH = 1230;

  // Soft shadow
  ctx.save();
  ctx.fillStyle = 'rgba(24, 26, 31, 0.08)';
  drawRoundedRect(ctx, cardX, cardY + 14, cardW, cardH, 46);
  ctx.fill();
  ctx.restore();

  // Card surface + crisp ink border
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 46);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#181A1F';
  ctx.stroke();

  // Rubber stamp
  drawDistressedStamp(ctx, verdict.stampLabel, verdict.stampColor, CARD_W / 2, cardY + 210);

  // Headline Top
  ctx.fillStyle = '#181A1F';
  ctx.font = '800 54px "Golos Text", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const topLines = wrapText(ctx, verdict.headlineTop, cardW - 110);
  let textY = cardY + 412;
  for (const line of topLines) {
    ctx.fillText(line, CARD_W / 2, textY);
    textY += 66;
  }

  // Headline Bottom (vermilion punch)
  ctx.fillStyle = '#E53935';
  ctx.font = '800 56px "Golos Text", system-ui, sans-serif';
  const bottomLines = wrapText(ctx, verdict.headlineBottom, cardW - 110);
  textY += 10;
  for (const line of bottomLines) {
    ctx.fillText(line, CARD_W / 2, textY);
    textY += 68;
  }

  // Subtitle
  ctx.fillStyle = '#4B4A45';
  ctx.font = '500 33px "Golos Text", system-ui, sans-serif';
  const subLines = wrapText(ctx, verdict.subtitle, cardW - 140);
  textY += 28;
  for (const line of subLines) {
    ctx.fillText(line, CARD_W / 2, textY);
    textY += 46;
  }

  // Summary badge pill
  const pillText = verdict.badgeSummary;
  ctx.font = '600 32px "Golos Text", system-ui, sans-serif';
  const pillW = Math.min(cardW - 140, ctx.measureText(pillText).width + 88);
  const pillY = cardY + 820;
  ctx.fillStyle = '#F2EFE8';
  drawRoundedRect(ctx, (CARD_W - pillW) / 2, pillY, pillW, 68, 22);
  ctx.fill();
  ctx.fillStyle = '#4B4A45';
  ctx.fillText(pillText, CARD_W / 2, pillY + 35);

  // Thin horizontal divider
  ctx.strokeStyle = '#E6E2D8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cardX + 72, cardY + 936);
  ctx.lineTo(cardX + cardW - 72, cardY + 936);
  ctx.stroke();

  // Digital ID MAX bridge
  ctx.fillStyle = '#181A1F';
  ctx.font = '600 33px "Golos Text", system-ui, sans-serif';
  ctx.fillText('Цифровой ID всегда в MAX', CARD_W / 2, cardY + 1004);

  ctx.fillStyle = '#64625C';
  ctx.font = '500 25px "Golos Text", system-ui, sans-serif';
  ctx.fillText(
    'В тесте хватит пакета с пакетами · на кассе выручит Цифровой ID',
    CARD_W / 2,
    cardY + 1054,
  );

  // Ticket pill
  const ticketLabel =
    ticketsTotal > 1 ? `+1 БИЛЕТ В РОЗЫГРЫШ · ВСЕГО ${ticketsTotal}` : '+1 БИЛЕТ В РОЗЫГРЫШ';
  ctx.font = '700 28px "Golos Text", system-ui, sans-serif';
  const ticketW = Math.min(cardW - 120, ctx.measureText(ticketLabel).width + 76);
  const ticketY = cardY + 1110;
  ctx.fillStyle = '#DCFCE7';
  drawRoundedRect(ctx, (CARD_W - ticketW) / 2, ticketY, ticketW, 64, 20);
  ctx.fill();
  ctx.fillStyle = '#15803D';
  ctx.fillText(ticketLabel, CARD_W / 2, ticketY + 33);

  // Bottom footer caption
  ctx.fillStyle = '#64625C';
  ctx.font = '600 28px "Golos Text", system-ui, sans-serif';
  ctx.fillText('А тебя пропустят? Проверь себя в MAX', CARD_W / 2, 1660);

  const blob = await surfaceToBlob(canvas);
  const dataUrl = await blobToDataUrl(blob);
  const ok = await maxBridge.downloadFile(dataUrl, blob, 'max-proverka-18.png');
  if (ok) {
    maxBridge.emitToast('Открытка 9:16 сохранена!');
  } else {
    maxBridge.emitToast('Не удалось сохранить открытку');
  }
}
