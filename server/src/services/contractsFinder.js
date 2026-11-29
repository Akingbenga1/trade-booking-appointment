import { PublicContractNotice } from '../models/PublicContractNotice.js';
import { SyncState } from '../models/SyncState.js';

const SEARCH_URL =
  'https://www.contractsfinder.service.gov.uk/api/rest/2/search_notices/json';
const NOTICE_URL = 'https://www.contractsfinder.service.gov.uk/Notice';
const SYNC_KEY = 'contracts-finder';
const SEARCH_SIZE = 1000;

export function isSyncDue(lastSuccessAt, now = new Date()) {
  if (!lastSuccessAt) return true;
  const nowParts = londonParts(now);
  const lastParts = londonParts(new Date(lastSuccessAt));
  if (Number(nowParts.hour) < 6) return false;
  const today = `${nowParts.year}-${nowParts.month}-${nowParts.day}`;
  const lastDay = `${lastParts.year}-${lastParts.month}-${lastParts.day}`;
  if (lastDay < today) return true;
  return Number(lastParts.hour) < 6;
}

export async function maybeSyncPublicContracts(options = {}) {
  const state = await SyncState.findOne({ key: SYNC_KEY });
  if (!isSyncDue(state?.lastSuccessAt, options.now || new Date())) {
    return { skipped: true };
  }
  return syncPublicContracts(options);
}

export async function syncPublicContracts({ fetchImpl = fetch, now = new Date() } = {}) {
  const payload = await fetchOpenNotices(fetchImpl);
  const rows = payload.noticeList || [];
  const complete = Number(payload.hitCount || 0) <= rows.length;
  const seen = [];
  for (const row of rows) {
    const item = row?.item;
    if (!item?.id || !isCleaningNotice(item)) continue;
    seen.push(String(item.id));
    await upsertNotice(item, now);
  }
  if (complete) {
    await PublicContractNotice.updateMany(
      { externalId: { $nin: seen }, status: 'Open' },
      { $set: { status: 'Closed', lastSeenAt: now } }
    );
  }
  await SyncState.findOneAndUpdate(
    { key: SYNC_KEY },
    { $set: { lastSuccessAt: now, lastError: '' } },
    { upsert: true }
  );
  return { fetched: rows.length, kept: seen.length, complete };
}

export async function listOpenPublicContracts(now = new Date()) {
  const [state, notices] = await Promise.all([
    SyncState.findOne({ key: SYNC_KEY }),
    PublicContractNotice.find({
      status: 'Open',
      $or: [{ deadlineAt: null }, { deadlineAt: { $gt: now } }],
    }).sort({ deadlineAt: 1, publishedAt: -1 }),
  ]);
  const syncedAt = state?.lastSuccessAt || null;
  return {
    syncedAt,
    notices: notices.map((notice) => ({
      id: notice.externalId,
      title: notice.title,
      buyer: notice.buyer,
      summary: notice.summary,
      deadlineAt: notice.deadlineAt,
      publishedAt: notice.publishedAt,
      valueLow: notice.valueLow,
      valueHigh: notice.valueHigh,
      postcode: notice.postcode,
      region: notice.region,
      sourceUrl: notice.sourceUrl,
      isNew: Boolean(syncedAt && notice.firstSeenAt?.getTime() === syncedAt.getTime()),
    })),
  };
}

export function isCleaningNotice(item) {
  return cpvList(item?.cpvCodes).some((code) => code.startsWith('909'));
}

function londonParts(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

async function fetchOpenNotices(fetchImpl) {
  const response = await fetchImpl(SEARCH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      searchCriteria: {
        types: ['Contract'],
        statuses: ['Open'],
        keyword: 'cleaning',
      },
      size: SEARCH_SIZE,
    }),
  });
  if (!response.ok) {
    throw new Error(`Contracts Finder search failed (${response.status})`);
  }
  return response.json();
}

async function upsertNotice(item, now) {
  const fields = {
    noticeIdentifier: String(item.noticeIdentifier || ''),
    title: plainText(item.title).slice(0, 200) || 'Untitled notice',
    buyer: plainText(item.organisationName).slice(0, 160),
    summary: plainText(item.description).slice(0, 400),
    cpvCodes: cpvList(item.cpvCodes),
    status: 'Open',
    publishedAt: asDate(item.publishedDate),
    deadlineAt: asDate(item.deadlineDate),
    valueLow: numberOrNull(item.valueLow),
    valueHigh: numberOrNull(item.valueHigh),
    postcode: String(item.postcode || ''),
    region: String(item.regionText || item.region || ''),
    sourceUrl: `${NOTICE_URL}/${item.id}`,
    lastSeenAt: now,
  };
  const existing = await PublicContractNotice.findOne({ externalId: String(item.id) });
  if (!existing) {
    await PublicContractNotice.create({
      ...fields,
      externalId: String(item.id),
      firstSeenAt: now,
    });
    return;
  }
  existing.set(fields);
  await existing.save();
}

function cpvList(value) {
  return String(value || '')
    .split(/\s+/)
    .map((code) => code.trim())
    .filter(Boolean);
}

function asDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function numberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function plainText(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
