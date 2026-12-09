import { Platform } from 'react-native';
import { Trip } from '../types/trip';
import { Expense } from '../types/expense';
import { GroupExpense } from '../types/groupExpense';
import { Itinerary, PackingItem } from '../types/itinerary';
import { TravelNote } from '../types/note';
import { formatCurrency } from '../utils/currency';
import { calculateDurationDays, formatDate, formatDateRange } from '../utils/date';

export interface TripMemoryPdfInput {
  trip: Trip;
  expenses: Expense[];
  groupExpenses?: GroupExpense[];
  itineraries: Itinerary[];
  packingItems: PackingItem[];
  notes: TravelNote[];
  photoDataUris?: string[];
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPrintModule(): any {
  try {
    return require('expo-print');
  } catch {
    return null;
  }
}

function getSharingModule(): any {
  try {
    return require('expo-sharing');
  } catch {
    return null;
  }
}

function getFileSystemModule(): any {
  try {
    return require('expo-file-system/legacy');
  } catch {
    return require('expo-file-system');
  }
}

export async function readImageAsBase64DataUri(uri: string): Promise<string | null> {
  if (!uri) return null;
  if (uri.startsWith('data:image/')) return uri;
  if (Platform.OS === 'web') return uri;

  try {
    const fs = getFileSystemModule();
    if (!fs || typeof fs.readAsStringAsync !== 'function') return null;
    const base64 = await fs.readAsStringAsync(uri, {
      encoding: fs.EncodingType?.Base64 || 'base64',
    });
    const ext = uri.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';
    return `data:image/${ext};base64,${base64}`;
  } catch (err) {
    console.warn('Could not encode photo for PDF:', err);
    return null;
  }
}

export function buildTripMemoryHtml({
  trip,
  expenses,
  groupExpenses = [],
  itineraries,
  packingItems,
  notes,
  photoDataUris = [],
}: TripMemoryPdfInput): string {
  const currency = trip.currency || 'INR';
  const duration = calculateDurationDays(trip.startDate, trip.endDate);
  const dateRange = formatDateRange(trip.startDate, trip.endDate);

  const personalSpent = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const groupSpent = groupExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalSpent = personalSpent + groupSpent;
  const budgetPct =
    trip.budget > 0 ? Math.round((totalSpent / trip.budget) * 100) : 0;

  const packedCount = packingItems.filter((p) => p.packed).length;
  const completedActivities = itineraries.filter((i) => i.completed).length;

  const combinedExpenses = [
    ...expenses.map((e) => ({
      date: e.date,
      title: e.title,
      category: e.category,
      amount: e.amount,
    })),
    ...groupExpenses.map((g) => ({
      date: g.date,
      title: `${g.title} (Group)`,
      category: g.category,
      amount: g.amount,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const photosHtml =
    photoDataUris.length > 0
      ? `
      <div class="section">
        <h2 class="section-title">📸 Photo Memories (${photoDataUris.length})</h2>
        <div class="photo-grid">
          ${photoDataUris
            .map(
              (src) => `
              <div class="photo-card">
                <img src="${src}" alt="Trip Memory" />
              </div>`
            )
            .join('')}
        </div>
      </div>`
      : '';

  const expensesHtml =
    combinedExpenses.length > 0
      ? `
      <div class="section">
        <h2 class="section-title">💳 Expenses Breakdown</h2>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Item</th>
              <th>Category</th>
              <th style="text-align:right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${combinedExpenses
              .map(
                (e) => `
              <tr>
                <td>${escapeHtml(formatDate(e.date))}</td>
                <td>${escapeHtml(e.title)}</td>
                <td><span class="pill">${escapeHtml(e.category)}</span></td>
                <td style="text-align:right;font-weight:700;">${escapeHtml(
                  formatCurrency(e.amount, currency)
                )}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`
      : '';

  const notesHtml =
    notes.length > 0
      ? `
      <div class="section">
        <h2 class="section-title">📝 Travel Notes & Memories</h2>
        ${notes
          .map(
            (n) => `
          <div class="note-card">
            <div class="note-title">${escapeHtml(n.title)}</div>
            <div class="note-body">${escapeHtml(n.content).replace(/\n/g, '<br/>')}</div>
          </div>`
          )
          .join('')}
      </div>`
      : '';

  const itineraryHtml =
    itineraries.length > 0
      ? `
      <div class="section">
        <h2 class="section-title">🗓️ Itinerary Highlights</h2>
        ${itineraries
          .map(
            (it) => `
          <div class="itin-row">
            <span class="day-badge">Day ${it.dayNumber}</span>
            <span class="itin-title">${escapeHtml(it.title)}</span>
            <span class="itin-meta">${escapeHtml(it.location || '')}</span>
          </div>`
          )
          .join('')}
      </div>`
      : '';

  return `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0F172A; margin: 0; padding: 24px; background: #F8FAFC; }
        .cover { background: linear-gradient(135deg, #047857, #10B981); color: #FFFFFF; border-radius: 18px; padding: 26px; margin-bottom: 20px; }
        .brand { font-size: 11px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase; opacity: 0.9; margin-bottom: 8px; }
        .cover h1 { margin: 0 0 6px 0; font-size: 28px; }
        .cover-meta { font-size: 13px; opacity: 0.95; }
        .stats-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 20px; }
        .stat-box { flex: 1; min-width: 120px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; padding: 12px 14px; }
        .stat-label { font-size: 11px; color: #64748B; font-weight: 700; text-transform: uppercase; }
        .stat-val { font-size: 18px; font-weight: 800; color: #047857; margin-top: 4px; }
        .section { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; padding: 18px; margin-bottom: 16px; }
        .section-title { margin: 0 0 12px 0; font-size: 16px; color: #065F46; border-bottom: 1px solid #E2E8F0; padding-bottom: 8px; }
        .photo-grid { display: flex; flex-wrap: wrap; gap: 10px; }
        .photo-card { width: 48%; border-radius: 12px; overflow: hidden; border: 1px solid #E2E8F0; }
        .photo-card img { width: 100%; height: 180px; object-fit: cover; display: block; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { text-align: left; padding: 8px; background: #F1F5F9; color: #475569; font-size: 11px; text-transform: uppercase; }
        td { padding: 8px; border-bottom: 1px solid #F1F5F9; }
        .pill { background: #DCFCE7; color: #065F46; padding: 2px 8px; border-radius: 10px; font-size: 10px; font-weight: 700; }
        .note-card { background: #F8FAFC; border-left: 4px solid #10B981; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; }
        .note-title { font-weight: 800; font-size: 13px; margin-bottom: 4px; }
        .note-body { font-size: 12px; color: #334155; line-height: 1.5; }
        .itin-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #F1F5F9; font-size: 12px; }
        .day-badge { background: #DCFCE7; color: #047857; font-weight: 800; padding: 2px 8px; border-radius: 8px; font-size: 10px; }
        .itin-title { font-weight: 700; flex: 1; }
        .itin-meta { color: #64748B; font-size: 11px; }
        .footer { text-align: center; font-size: 11px; color: #94A3B8; margin-top: 18px; }
      </style>
    </head>
    <body>
      <div class="cover">
        <div class="brand">TripMate · Trip Memory Book</div>
        <h1>${escapeHtml(trip.title)}</h1>
        <div class="cover-meta">📍 ${escapeHtml(trip.destination)} · 🗓️ ${escapeHtml(dateRange)} (${duration} days)</div>
      </div>

      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-label">Total Spent</div>
          <div class="stat-val">${escapeHtml(formatCurrency(totalSpent, currency))}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Budget Used</div>
          <div class="stat-val">${budgetPct}%</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Activities</div>
          <div class="stat-val">${completedActivities}/${itineraries.length}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Packed Items</div>
          <div class="stat-val">${packedCount}/${packingItems.length}</div>
        </div>
      </div>

      ${photosHtml}
      ${expensesHtml}
      ${notesHtml}
      ${itineraryHtml}

      <div class="footer">Generated offline with TripMate · ${escapeHtml(new Date().toLocaleDateString())}</div>
    </body>
  </html>`;
}

export async function exportTripMemoryPdf(
  input: TripMemoryPdfInput,
  photoUris: string[] = []
): Promise<void> {
  const Print = getPrintModule();
  const Sharing = getSharingModule();

  const encodedPhotos = (
    await Promise.all(photoUris.map((u) => readImageAsBase64DataUri(u)))
  ).filter((x): x is string => Boolean(x));

  const html = buildTripMemoryHtml({
    ...input,
    photoDataUris: encodedPhotos,
  });

  if (Platform.OS === 'web') {
    if (Print && typeof Print.printAsync === 'function') {
      await Print.printAsync({ html });
      return;
    }
    throw new Error('Printing is not available on this browser.');
  }

  if (!Print || typeof Print.printToFileAsync !== 'function') {
    throw new Error('expo-print is not available.');
  }

  const { uri } = await Print.printToFileAsync({ html, base64: false });
  if (Sharing && typeof Sharing.isAvailableAsync === 'function' && (await Sharing.isAvailableAsync())) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `${input.trip.title} - Trip Memory PDF`,
      UTI: 'com.adobe.pdf',
    });
  }
}
