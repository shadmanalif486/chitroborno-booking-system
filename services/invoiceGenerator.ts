import { saveAs } from 'file-saver';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Media } from '@capacitor-community/media';
import { BookingData } from '../types';

export interface InvoiceDownloadResult {
  fileName: string;
  method: 'capacitor' | 'web';
}

const FONT_STACK = "'Hind Siliguri', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
const MONO_STACK = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string; label: string }> = {
  confirmed: { bg: '#dcfce7', text: '#15803d', border: '#86efac', label: 'CONFIRMED' },
  completed: { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd', label: 'COMPLETED' },
  cancelled: { bg: '#fee2e2', text: '#b91c1c', border: '#fca5a5', label: 'CANCELLED' },
  pending: { bg: '#fef9c3', text: '#a16207', border: '#fde047', label: 'PENDING' },
};

const EVENT_TYPE_LABELS: Record<string, string> = {
  wedding: 'Wedding',
  corporate: 'Corporate Event',
  portrait: 'Portrait Shoot',
  birthday: 'Birthday / Rice Ceremony',
  engagement: 'Engagement',
  others: 'Special Event',
};

export function getInvoiceCode(bookingId: string | number | undefined): string {
  const raw = String(bookingId || '00000000').replace(/[^a-zA-Z0-9]/g, '');
  return `INV-${(raw.slice(0, 8) || '00000000').toUpperCase()}`;
}

export function formatInvoiceDate(dateStr?: string | null, fallbackStr?: string | null): string {
  const candidate = dateStr || fallbackStr;
  if (!candidate) return 'N/A';
  const d = new Date(candidate);
  if (Number.isNaN(d.getTime())) {
    return String(candidate);
  }
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function getInvoiceFileName(booking: BookingData): string {
  const code = getInvoiceCode(booking.id);
  const safeName = String(booking.clientName || 'Client')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 32);
  return safeName ? `Chitroborno-${code}-${safeName}.jpg` : `Chitroborno-${code}.jpg`;
}

function formatMoney(amount?: number | string): string {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  return `৳ ${safe.toLocaleString('en-US')}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const normalized = String(text || '').trim();
  if (!normalized) return [];
  const paragraphs = normalized.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

async function waitForFonts(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    }
  } catch {
    // Ignore font readiness issues
  }
}

async function loadLogoImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 2000);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img.naturalWidth > 0 ? img : null);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = `${window.location.origin}/logo.png`;
    } catch {
      resolve(null);
    }
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (canvas.toBlob) {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Could not generate invoice image'));
        },
        mimeType,
        quality
      );
    } else {
      try {
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const parts = dataUrl.split(',');
        const byteString = atob(parts[1]);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }
        resolve(new Blob([ab], { type: mimeType }));
      } catch (err) {
        reject(err);
      }
    }
  });
}

interface ScheduleChip {
  label: string;
  date: string;
  bg: string;
  border: string;
  labelColor: string;
}

interface ServiceRow {
  label: string;
  value: string;
  highlight?: 'blue' | 'purple' | 'emerald';
}

export async function generateInvoiceCanvas(booking: BookingData): Promise<HTMLCanvasElement> {
  await waitForFonts();
  const logoImg = await loadLogoImage();

  const W = 1000;
  const PAD = 56;
  const INNER_W = W - PAD * 2;
  const SCALE = 2;

  const totalPrice = Number(booking.totalPrice) || 0;
  const advancePayment = Number(booking.advancePayment) || 0;
  const paidAmount = Number(booking.paidAmount) || 0;
  const dueAmount = Math.max(0, totalPrice - advancePayment - paidAmount);
  const effectiveDue =
    Number.isFinite(Number(booking.dueAmount)) && paidAmount === 0 && advancePayment === 0 && totalPrice === 0
      ? Number(booking.dueAmount)
      : dueAmount;

  const invoiceCode = getInvoiceCode(booking.id);
  const issueDate = formatInvoiceDate(booking.submissionDate, booking.bookingDate);
  const statusKey = String(booking.status || 'pending').toLowerCase();
  const statusStyle = STATUS_STYLES[statusKey] || STATUS_STYLES.pending;
  const eventTypeLabel =
    EVENT_TYPE_LABELS[String(booking.eventType || 'wedding').toLowerCase()] ||
    String(booking.eventType || 'Wedding');

  // Build schedule chips
  const scheduleChips: ScheduleChip[] = [];
  if (booking.holudDate) {
    scheduleChips.push({ label: 'HOLUD', date: booking.holudDate, bg: '#fff7ed', border: '#fed7aa', labelColor: '#c2410c' });
  }
  if (booking.weddingDate) {
    scheduleChips.push({ label: 'WEDDING', date: booking.weddingDate, bg: '#fef2f2', border: '#fecaca', labelColor: '#b91c1c' });
  }
  if (booking.receptionDate) {
    scheduleChips.push({ label: 'RECEPTION', date: booking.receptionDate, bg: '#faf5ff', border: '#e9d5ff', labelColor: '#7e22ce' });
  }
  if (booking.otherEventDate) {
    scheduleChips.push({ label: 'OTHER EVENT', date: booking.otherEventDate, bg: '#f8fafc', border: '#cbd5e1', labelColor: '#475569' });
  }
  if (Array.isArray(booking.extraDates)) {
    booking.extraDates.forEach((ed) => {
      if (ed && ed.date) {
        scheduleChips.push({
          label: (ed.title || 'EVENT').toUpperCase(),
          date: ed.date,
          bg: '#f0f9ff',
          border: '#bae6fd',
          labelColor: '#0369a1',
        });
      }
    });
  }

  // Build service rows
  const serviceRows: ServiceRow[] = [];
  if (Number(booking.photographerCount) > 0) {
    serviceRows.push({ label: 'Senior Photographers', value: `${booking.photographerCount}` });
  }
  if (Number(booking.cinematographerCount) > 0) {
    serviceRows.push({ label: 'Cinematographers', value: `${booking.cinematographerCount}` });
  }
  if (booking.droneDuration) {
    serviceRows.push({ label: 'Drone Coverage', value: String(booking.droneDuration) });
  }
  if (booking.needsAlbum) {
    serviceRows.push({ label: 'Premium Printed Album', value: 'Included', highlight: 'blue' });
  }
  if (booking.needsPendrive) {
    serviceRows.push({ label: 'Pendrive Delivery', value: 'Included', highlight: 'purple' });
  }
  if (booking.instantPhotoDelivery) {
    serviceRows.push({ label: 'Instant Photo Delivery', value: 'Included', highlight: 'emerald' });
  }
  if (serviceRows.length === 0) {
    serviceRows.push({
      label: booking.packageName ? `Package: ${booking.packageName}` : `${eventTypeLabel} Coverage`,
      value: 'Booked',
    });
  }

  // Build event detail KV pairs
  const eventPairs: { k: string; v: string }[] = [];
  if (booking.eventLocation) eventPairs.push({ k: 'Location', v: booking.eventLocation });
  eventPairs.push({ k: 'Main Date', v: booking.bookingDate || formatInvoiceDate(booking.submissionDate) });
  if (booking.brideName) eventPairs.push({ k: 'Bride', v: booking.brideName });
  if (booking.groomName) eventPairs.push({ k: 'Groom', v: booking.groomName });
  if (booking.companyName) eventPairs.push({ k: 'Company', v: booking.companyName });
  if (booking.personName) eventPairs.push({ k: 'Person', v: booking.personName });
  if (booking.birthdayAge) eventPairs.push({ k: 'Age', v: String(booking.birthdayAge) });
  if (booking.shootType) eventPairs.push({ k: 'Shoot Type', v: booking.shootType });

  // Measure pass using scratch canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Canvas 2D context is not supported');

  const COL_GAP = 40;
  const COL_W = (INNER_W - COL_GAP) / 2;

  mctx.font = `400 15px ${FONT_STACK}`;
  const addressLines = booking.address ? wrapText(mctx, booking.address, COL_W - 22) : [];

  mctx.font = `600 15px ${FONT_STACK}`;
  const measuredEventPairs = eventPairs.map((pair) => {
    const valLines = wrapText(mctx, pair.v, COL_W - 120);
    return { ...pair, valLines: valLines.length ? valLines : ['-'] };
  });

  const leftColH =
    26 + // heading
    30 + // client name
    (booking.clientPhone ? 24 : 0) +
    (booking.clientEmail ? 22 : 0) +
    addressLines.length * 22;

  const rightColH =
    26 +
    measuredEventPairs.reduce((acc, p) => acc + Math.max(1, p.valLines.length) * 22 + 6, 0);

  const billingSectionH = Math.max(leftColH, rightColH, 100);

  // Measure schedule chips rows
  const CHIP_GAP = 12;
  const CHIP_PAD_X = 16;
  const CHIP_H = 54;
  const chipLayouts: { chip: ScheduleChip; x: number; y: number; w: number }[] = [];
  let chipCursorX = 0;
  let chipCursorY = 0;
  let scheduleH = 0;

  if (scheduleChips.length > 0) {
    for (const chip of scheduleChips) {
      mctx.font = `700 11px ${FONT_STACK}`;
      const lw = mctx.measureText(chip.label).width;
      mctx.font = `600 14px ${FONT_STACK}`;
      const dw = mctx.measureText(chip.date).width;
      const cw = Math.max(140, Math.ceil(Math.max(lw, dw) + CHIP_PAD_X * 2));
      if (chipCursorX > 0 && chipCursorX + cw > INNER_W) {
        chipCursorX = 0;
        chipCursorY += CHIP_H + CHIP_GAP;
      }
      chipLayouts.push({ chip, x: chipCursorX, y: chipCursorY, w: cw });
      chipCursorX += cw + CHIP_GAP;
    }
    scheduleH = 38 + chipCursorY + CHIP_H;
  }

  // Service rows height
  const ROW_H = 50;
  const TABLE_HEAD_H = 46;
  const tableH = TABLE_HEAD_H + serviceRows.length * ROW_H;

  // Financial section height (left side + right dark card)
  const paymentHistoryEntries = Array.isArray(booking.paymentHistory)
    ? booking.paymentHistory.filter((p) => Number(p?.amount) > 0)
    : [];
  const hasOtherPaid = paidAmount > 0;
  const finCardH = hasOtherPaid ? 226 : 190;
  const payMethodH = booking.paymentMethodNumber ? 94 : 0;
  const payHistoryBoxH = paymentHistoryEntries.length > 0 ? 48 + paymentHistoryEntries.length * 26 + 14 : 0;
  const noteH = 52;
  const finLeftTotalH = 8 + payMethodH + (payHistoryBoxH > 0 ? payHistoryBoxH + 16 : 0) + noteH;
  const finSectionH = Math.max(finCardH, finLeftTotalH);

  // Total height
  const HEADER_H = 196;
  const META_H = 88;
  const FOOTER_H = 136;

  let totalH = HEADER_H + 36 + META_H + 36 + billingSectionH + 36;
  if (scheduleH > 0) totalH += scheduleH + 36;
  totalH += tableH + 36 + finSectionH + 44 + FOOTER_H;

  // Create final HiDPI canvas
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = Math.ceil(totalH) * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not supported');

  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'top';

  // Solid white background (JPEG has no alpha)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, totalH);

  // 1. HEADER BAND
  const headerGrad = ctx.createLinearGradient(0, 0, W, HEADER_H);
  headerGrad.addColorStop(0, '#0f172a');
  headerGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, W, HEADER_H);

  // Top gold bar
  const stripeGrad = ctx.createLinearGradient(0, 0, W, 0);
  stripeGrad.addColorStop(0, '#eab308');
  stripeGrad.addColorStop(0.5, '#facc15');
  stripeGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = stripeGrad;
  ctx.fillRect(0, 0, W, 6);

  // Subtle decorative glow in header
  const glow = ctx.createRadialGradient(W - 140, 40, 10, W - 140, 40, 240);
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.14)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 6, W, HEADER_H - 6);

  // Left brand block
  let brandTextX = PAD;
  if (logoImg) {
    const logoSize = 68;
    const lx = PAD;
    const ly = 56;
    ctx.save();
    drawRoundedRect(ctx, lx, ly, logoSize, logoSize, 14);
    ctx.clip();
    ctx.fillStyle = '#000000';
    ctx.fillRect(lx, ly, logoSize, logoSize);
    ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, lx, ly, logoSize, logoSize, 14);
    ctx.stroke();

    brandTextX = PAD + logoSize + 20;
  }

  ctx.fillStyle = '#facc15';
  ctx.font = `700 44px ${FONT_STACK}`;
  ctx.fillText('চিত্রবর্ণ', brandTextX, 42);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.fillText('CHITROBORNO', brandTextX + 2, 98);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `400 13px ${FONT_STACK}`;
  ctx.fillText('Premium Candid Wedding Photography & Cinematic Videography', brandTextX + 2, 122);

  // Right invoice badge
  const badgeW = 240;
  const badgeH = 92;
  const badgeX = W - PAD - badgeW;
  const badgeY = 52;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 28px ${FONT_STACK}`;
  ctx.fillText('INVOICE', badgeX + badgeW - 22, badgeY + 18);

  ctx.fillStyle = '#facc15';
  ctx.font = `600 15px ${MONO_STACK}`;
  ctx.fillText(`#${invoiceCode}`, badgeX + badgeW - 22, badgeY + 56);
  ctx.textAlign = 'left';

  let y = HEADER_H + 36;

  // 2. META INFORMATION BAR
  ctx.fillStyle = '#f8fafc';
  drawRoundedRect(ctx, PAD, y, INNER_W, META_H, 12);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.stroke();

  const metaCols = [
    { label: 'DATE OF ISSUE', value: issueDate, x: PAD + 24 },
    { label: 'STATUS', value: statusStyle.label, x: PAD + 280, isBadge: true },
    { label: 'EVENT TYPE', value: eventTypeLabel, x: PAD + 480 },
    { label: 'PACKAGE SELECTED', value: booking.packageName || 'Custom Package', x: PAD + 680 },
  ];

  for (const col of metaCols) {
    ctx.fillStyle = '#64748b';
    ctx.font = `700 11px ${FONT_STACK}`;
    ctx.fillText(col.label, col.x, y + 20);

    if (col.isBadge) {
      ctx.font = `700 12px ${FONT_STACK}`;
      const bw = ctx.measureText(col.value).width + 26;
      ctx.fillStyle = statusStyle.bg;
      drawRoundedRect(ctx, col.x, y + 41, bw, 28, 14);
      ctx.fill();
      ctx.strokeStyle = statusStyle.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = statusStyle.text;
      ctx.fillText(col.value, col.x + 13, y + 49);
    } else {
      ctx.fillStyle = col.label === 'PACKAGE SELECTED' ? '#1d4ed8' : '#0f172a';
      ctx.font = `600 15px ${FONT_STACK}`;
      const maxW = col.label === 'PACKAGE SELECTED' ? PAD + INNER_W - col.x - 16 : 190;
      const truncated = wrapText(ctx, col.value, maxW)[0] || col.value;
      ctx.fillText(truncated, col.x, y + 46);
    }
  }

  y += META_H + 36;

  // 3. TWO-COLUMN BILLING & EVENT DETAILS
  // Left Column (Billed To)
  ctx.fillStyle = '#facc15';
  drawRoundedRect(ctx, PAD, y, 5, leftColH, 3);
  ctx.fill();

  const lx = PAD + 22;
  let ly = y;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 12px ${FONT_STACK}`;
  ctx.fillText('BILLED TO', lx, ly);
  ly += 24;

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 22px ${FONT_STACK}`;
  ctx.fillText(String(booking.clientName || 'Valued Client'), lx, ly);
  ly += 30;

  if (booking.clientPhone) {
    ctx.fillStyle = '#334155';
    ctx.font = `600 15px ${FONT_STACK}`;
    ctx.fillText(String(booking.clientPhone), lx, ly);
    ly += 24;
  }

  if (booking.clientEmail) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 14px ${FONT_STACK}`;
    ctx.fillText(String(booking.clientEmail), lx, ly);
    ly += 22;
  }

  ctx.fillStyle = '#64748b';
  ctx.font = `400 15px ${FONT_STACK}`;
  for (const line of addressLines) {
    ctx.fillText(line, lx, ly);
    ly += 22;
  }

  // Right Column (Event Details)
  const rx = PAD + COL_W + COL_GAP;
  ctx.fillStyle = '#3b82f6';
  drawRoundedRect(ctx, rx, y, 5, rightColH, 3);
  ctx.fill();

  const rtx = rx + 22;
  let ry = y;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 12px ${FONT_STACK}`;
  ctx.fillText('EVENT DETAILS', rtx, ry);
  ry += 24;

  for (const pair of measuredEventPairs) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 14px ${FONT_STACK}`;
    ctx.fillText(`${pair.k}:`, rtx, ry);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = `600 15px ${FONT_STACK}`;
    for (let i = 0; i < pair.valLines.length; i++) {
      ctx.fillText(pair.valLines[i], PAD + INNER_W, ry + i * 22);
    }
    ctx.textAlign = 'left';
    ry += Math.max(1, pair.valLines.length) * 22 + 6;
  }

  y += billingSectionH + 36;

  // 4. EVENT SCHEDULE CHIPS
  if (scheduleChips.length > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 12px ${FONT_STACK}`;
    ctx.fillText('EVENT SCHEDULE', PAD, y);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD, y + 22);
    ctx.lineTo(PAD + INNER_W, y + 22);
    ctx.stroke();

    const chipsStartY = y + 34;
    for (const item of chipLayouts) {
      const cx = PAD + item.x;
      const cy = chipsStartY + item.y;
      ctx.fillStyle = item.chip.bg;
      drawRoundedRect(ctx, cx, cy, item.w, CHIP_H, 10);
      ctx.fill();
      ctx.strokeStyle = item.chip.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = item.chip.labelColor;
      ctx.font = `700 11px ${FONT_STACK}`;
      ctx.fillText(item.chip.label, cx + CHIP_PAD_X, cy + 11);

      ctx.fillStyle = '#1e293b';
      ctx.font = `600 14px ${FONT_STACK}`;
      ctx.fillText(item.chip.date, cx + CHIP_PAD_X, cy + 28);
    }

    y += scheduleH + 36;
  }

  // 5. SERVICES TABLE
  ctx.save();
  drawRoundedRect(ctx, PAD, y, INNER_W, tableH, 12);
  ctx.clip();

  // Header row
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(PAD, y, INNER_W, TABLE_HEAD_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillText('SERVICE DESCRIPTION', PAD + 22, y + 16);
  ctx.textAlign = 'right';
  ctx.fillText('QTY / DETAILS', PAD + INNER_W - 22, y + 16);
  ctx.textAlign = 'left';

  // Body rows
  serviceRows.forEach((row, idx) => {
    const ryRow = y + TABLE_HEAD_H + idx * ROW_H;
    if (row.highlight === 'blue') {
      ctx.fillStyle = '#eff6ff';
    } else if (row.highlight === 'purple') {
      ctx.fillStyle = '#faf5ff';
    } else if (row.highlight === 'emerald') {
      ctx.fillStyle = '#ecfdf5';
    } else {
      ctx.fillStyle = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
    }
    ctx.fillRect(PAD, ryRow, INNER_W, ROW_H);

    if (idx < serviceRows.length - 1) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD, ryRow + ROW_H);
      ctx.lineTo(PAD + INNER_W, ryRow + ROW_H);
      ctx.stroke();
    }

    const labelColor =
      row.highlight === 'blue'
        ? '#1e3a8a'
        : row.highlight === 'purple'
        ? '#581c87'
        : row.highlight === 'emerald'
        ? '#065f46'
        : '#1e293b';
    const valColor =
      row.highlight === 'blue'
        ? '#1d4ed8'
        : row.highlight === 'purple'
        ? '#7e22ce'
        : row.highlight === 'emerald'
        ? '#047857'
        : '#0f172a';

    ctx.fillStyle = labelColor;
    ctx.font = `${row.highlight ? '700' : '500'} 15px ${FONT_STACK}`;
    const prefix = row.highlight ? '✓  ' : '';
    ctx.fillText(`${prefix}${row.label}`, PAD + 22, ryRow + 16);

    ctx.textAlign = 'right';
    ctx.fillStyle = valColor;
    ctx.font = `700 15px ${FONT_STACK}`;
    ctx.fillText(row.value, PAD + INNER_W - 22, ryRow + 16);
    ctx.textAlign = 'left';
  });

  ctx.restore();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, PAD, y, INNER_W, tableH, 12);
  ctx.stroke();

  y += tableH + 36;

  // 6. FINANCIALS SUMMARY
  // Top divider
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, y - 16);
  ctx.lineTo(PAD + INNER_W, y - 16);
  ctx.stroke();

  // Left side: Payment method + payment history + note
  const finLeftW = 420;
  let flY = y + 8;
  if (booking.paymentMethodNumber) {
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, PAD, flY, finLeftW, 74, 12);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = `700 11px ${FONT_STACK}`;
    ctx.fillText('PAYMENT METHOD / NUMBER', PAD + 20, flY + 16);

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 17px ${FONT_STACK}`;
    ctx.fillText(String(booking.paymentMethodNumber), PAD + 20, flY + 38);
    flY += 94;
  }

  if (paymentHistoryEntries.length > 0) {
    const hBoxH = 48 + paymentHistoryEntries.length * 26 + 14;
    ctx.fillStyle = '#eff6ff';
    drawRoundedRect(ctx, PAD, flY, finLeftW, hBoxH, 12);
    ctx.fill();
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#1e40af';
    ctx.font = `700 11px ${FONT_STACK}`;
    ctx.fillText('PAYMENT HISTORY / PAID DATES', PAD + 20, flY + 16);

    let hy = flY + 42;
    paymentHistoryEntries.forEach((entry) => {
      const dateLabel = formatInvoiceDate(entry.date);
      const leftText = entry.note ? `${dateLabel} (${entry.note})` : dateLabel;
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `500 13px ${FONT_STACK}`;
      ctx.fillText(leftText, PAD + 20, hy);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#1d4ed8';
      ctx.font = `700 14px ${FONT_STACK}`;
      ctx.fillText(formatMoney(Number(entry.amount) || 0), PAD + finLeftW - 20, hy - 1);
      ctx.textAlign = 'left';
      hy += 26;
    });

    flY += hBoxH + 16;
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = `400 13px ${FONT_STACK}`;
  const noteLines = wrapText(
    ctx,
    'This is an official digital invoice issued by Chitroborno (চিত্রবর্ণ). Please keep this receipt for your records and future communication.',
    finLeftW
  );
  noteLines.forEach((line, i) => {
    ctx.fillText(line, PAD, flY + i * 20);
  });

  // Right side: Dark financial summary card
  const finCardW = 410;
  const finCardX = PAD + INNER_W - finCardW;
  ctx.fillStyle = '#0f172a';
  drawRoundedRect(ctx, finCardX, y, finCardW, finCardH, 16);
  ctx.fill();

  let fy = y + 26;
  const fLabelX = finCardX + 26;
  const fValX = finCardX + finCardW - 26;

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 15px ${FONT_STACK}`;
  ctx.fillText('Total Amount', fLabelX, fy);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillText(formatMoney(totalPrice), fValX, fy - 2);
  ctx.textAlign = 'left';
  fy += 36;

  ctx.fillStyle = '#4ade80';
  ctx.font = `500 15px ${FONT_STACK}`;
  ctx.fillText('Advance Paid', fLabelX, fy);
  ctx.textAlign = 'right';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillText(`- ${formatMoney(advancePayment)}`, fValX, fy - 2);
  ctx.textAlign = 'left';
  fy += 36;

  if (hasOtherPaid) {
    ctx.fillStyle = '#60a5fa';
    ctx.font = `500 15px ${FONT_STACK}`;
    ctx.fillText('Paid Amount', fLabelX, fy);
    ctx.textAlign = 'right';
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.fillText(`- ${formatMoney(paidAmount)}`, fValX, fy - 2);
    ctx.textAlign = 'left';
    fy += 36;
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fLabelX, fy + 4);
  ctx.lineTo(fValX, fy + 4);
  ctx.stroke();
  fy += 24;

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.fillText('DUE AMOUNT', fLabelX, fy + 8);

  ctx.textAlign = 'right';
  if (totalPrice > 0 && effectiveDue <= 0) {
    ctx.fillStyle = '#4ade80';
    ctx.font = `800 22px ${FONT_STACK}`;
    ctx.fillText('PAID IN FULL', fValX, fy + 2);
  } else {
    const dueLabel = formatMoney(effectiveDue);
    const maxDueWidth = finCardW - 52 - ctx.measureText('DUE AMOUNT').width - 16;
    let dueFontSize = 26;
    ctx.font = `800 ${dueFontSize}px ${FONT_STACK}`;
    while (dueFontSize > 18 && ctx.measureText(dueLabel).width > maxDueWidth) {
      dueFontSize -= 2;
      ctx.font = `800 ${dueFontSize}px ${FONT_STACK}`;
    }
    ctx.fillStyle = '#facc15';
    ctx.fillText(dueLabel, fValX, fy + Math.round((28 - dueFontSize) / 2));
  }
  ctx.textAlign = 'left';

  y += finSectionH + 44;

  // 7. FOOTER
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, y, W, FOOTER_H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(W, y);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillText('Thank you for choosing Chitroborno!', W / 2, y + 28);

  ctx.fillStyle = '#64748b';
  ctx.font = `400 14px ${FONT_STACK}`;
  ctx.fillText('We look forward to capturing your beautiful moments.', W / 2, y + 58);

  ctx.fillStyle = '#475569';
  ctx.font = `600 13px ${FONT_STACK}`;
  ctx.fillText('01779491166   •   fb.com/chitroborno   •   www.chitroborno.online', W / 2, y + 92);
  ctx.textAlign = 'left';

  return canvas;
}

export async function downloadInvoiceJpg(booking: BookingData): Promise<InvoiceDownloadResult> {
  const fileName = getInvoiceFileName(booking);
  const canvas = await generateInvoiceCanvas(booking);

  if (Capacitor.isNativePlatform()) {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    const base64Data = dataUrl.split(',')[1];
    const publicPath = `Pictures/Chitroborno/${fileName}`;

    try {
      await Filesystem.writeFile({
        path: publicPath,
        data: base64Data,
        directory: Directory.ExternalStorage,
        recursive: true,
      });
      try {
        await Media.savePhoto({ path: publicPath });
      } catch {
        // Media scan optional
      }
      return { fileName, method: 'capacitor' };
    } catch {
      await Media.savePhoto({ path: dataUrl });
      return { fileName, method: 'capacitor' };
    }
  }

  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
  try {
    saveAs(blob, fileName);
  } catch {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { fileName, method: 'web' };
}
