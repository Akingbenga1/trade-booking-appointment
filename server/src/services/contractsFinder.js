import { PublicContractNotice } from '../models/PublicContractNotice.js';
import { SyncState } from '../models/SyncState.js';
import { CleaningAgency } from '../models/CleaningAgency.js';
import { distanceKm } from './geo.js';

const SEARCH_URL =
  'https://www.contractsfinder.service.gov.uk/api/rest/2/search_notices/json';
const NOTICE_URL = 'https://www.contractsfinder.service.gov.uk/Notice';
const POSTCODES_URL = 'https://api.postcodes.io/postcodes';
const SYNC_KEY = 'contracts-finder';
const SEARCH_SIZE = 1000;
const MILES_PER_KM = 0.621371;
export const RADIUS_MILES = 20;
const POSTCODE_LOOKUP_LIMIT = 4;

const UK_POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i;

let openContractCache = null;
let cacheWrite = 0;
let cacheLoading = null;
const postcodeJobs = new Map();
const postcodeQueue = [];
let postcodeActive = 0;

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
  await fillMissingNoticePoints(
    await PublicContractNotice.find({
      status: 'Open',
      postcode: { $nin: ['', null] },
      $or: [{ latitude: null }, { longitude: null }, { latitude: 0, longitude: 0 }],
    }),
    fetchImpl
  );
  await SyncState.findOneAndUpdate(
    { key: SYNC_KEY },
    { $set: { lastSuccessAt: now, lastError: '' } },
    { upsert: true }
  );
  await replaceOpenContractCache();
  return { fetched: rows.length, kept: seen.length, complete };
}

export function extractUkPostcode(address) {
  const match = String(address || '').toUpperCase().match(UK_POSTCODE);
  if (!match) return '';
  const compact = match[1].replace(/\s+/g, '');
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
}

export async function ensureAgencyPostcode(agency, fetchImpl = fetch) {
  if (!agency) return '';
  if (agency.postcode) return agency.postcode;
  const fromAddress = extractUkPostcode(agency.address);
  const postcode =
    fromAddress || (await reverseGeocodePostcode(agency.latitude, agency.longitude, fetchImpl));
  if (postcode && agency._id) {
    await CleaningAgency.updateOne({ _id: agency._id }, { $set: { postcode } });
    agency.postcode = postcode;
  }
  return postcode || '';
}

/** Place used to filter the saved list. A missing postcode is looked up later, without holding the list. */
export async function agencyPlaceForList(agency, fetchImpl = fetch) {
  if (!agency) return null;
  let postcode = agency.postcode || '';
  if (!postcode) {
    const fromAddress = extractUkPostcode(agency.address);
    if (fromAddress) {
      postcode = fromAddress;
      agency.postcode = fromAddress;
      if (agency._id) {
        await CleaningAgency.updateOne(
          { _id: agency._id, postcode: { $in: ['', null] } },
          { $set: { postcode: fromAddress } }
        );
      }
    } else {
      rememberAgencyPostcode(agency, fetchImpl);
    }
  }
  return {
    latitude: agency.latitude,
    longitude: agency.longitude,
    postcode,
  };
}

export function clearPublicContractCache() {
  openContractCache = null;
  cacheWrite += 1;
}

export async function publicContractRevision() {
  const snapshot = await getOpenContractCache();
  return { syncedAt: snapshot?.syncedAt || null };
}

export async function listOpenPublicContracts(now = new Date(), place = null) {
  const snapshot = await getOpenContractCache();
  const syncedAt = snapshot?.syncedAt || null;
  const visible = (snapshot?.notices || []).filter((notice) => {
    if (!noticeStillOpen(notice, now)) return false;
    return place ? noticeIsVisible(notice, place) : true;
  });
  return {
    syncedAt,
    radiusMiles: RADIUS_MILES,
    agencyPostcode: place?.postcode || '',
    notices: visible.map((notice) => {
      const distanceMiles = place ? milesFromAgency(place, notice) : null;
      const firstSeenAt = notice.firstSeenAt ? new Date(notice.firstSeenAt) : null;
      return {
        id: notice.externalId,
        title: notice.title,
        buyer: notice.buyer,
        deadlineAt: notice.deadlineAt,
        publishedAt: notice.publishedAt,
        valueLow: notice.valueLow,
        valueHigh: notice.valueHigh,
        postcode: notice.postcode,
        region: notice.region,
        sourceUrl: notice.sourceUrl,
        distanceMiles,
        isNew: Boolean(syncedAt && firstSeenAt && firstSeenAt.getTime() === syncedAt.getTime()),
      };
    }),
  };
}

export function parseCoordinates(value) {
  const match = String(value || '')
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (!hasMapPoint(latitude, longitude)) return null;
  return { latitude, longitude };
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
    latitude: parseCoordinates(item.coordinates)?.latitude ?? null,
    longitude: parseCoordinates(item.coordinates)?.longitude ?? null,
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

function noticeStillOpen(notice, now) {
  if (!notice.deadlineAt) return true;
  return new Date(notice.deadlineAt).getTime() > now.getTime();
}

async function replaceOpenContractCache() {
  const write = ++cacheWrite;
  const [state, notices] = await Promise.all([
    SyncState.findOne({ key: SYNC_KEY }).lean(),
    PublicContractNotice.find({ status: 'Open' }).sort({ deadlineAt: 1, publishedAt: -1 }).lean(),
  ]);
  if (write !== cacheWrite) return openContractCache;
  openContractCache = {
    syncedAt: state?.lastSuccessAt ? new Date(state.lastSuccessAt) : null,
    notices,
  };
  return openContractCache;
}

async function getOpenContractCache() {
  if (openContractCache) return openContractCache;
  if (!cacheLoading) {
    cacheLoading = replaceOpenContractCache().finally(() => {
      cacheLoading = null;
    });
  }
  return cacheLoading;
}

function rememberAgencyPostcode(agency, fetchImpl) {
  const id = String(agency?._id || '');
  if (!id || agency.postcode || postcodeJobs.has(id)) return;
  const job = enqueuePostcodeLookup(async () => {
    try {
      const current = await CleaningAgency.findById(id);
      if (!current || current.postcode) return;
      const postcode =
        extractUkPostcode(current.address) ||
        (await reverseGeocodePostcode(current.latitude, current.longitude, fetchImpl));
      if (!postcode) return;
      await CleaningAgency.updateOne(
        { _id: id, postcode: { $in: ['', null] } },
        { $set: { postcode } }
      );
    } catch {
      // The home already has the list. The next open can try the lookup again.
    }
  }).finally(() => {
    postcodeJobs.delete(id);
  });
  postcodeJobs.set(id, job);
}

function enqueuePostcodeLookup(task) {
  return new Promise((resolve, reject) => {
    postcodeQueue.push({ task, resolve, reject });
    drainPostcodeLookups();
  });
}

function drainPostcodeLookups() {
  while (postcodeActive < POSTCODE_LOOKUP_LIMIT && postcodeQueue.length) {
    const item = postcodeQueue.shift();
    postcodeActive += 1;
    Promise.resolve()
      .then(item.task)
      .then(item.resolve, item.reject)
      .finally(() => {
        postcodeActive -= 1;
        drainPostcodeLookups();
      });
  }
}

function hasMapPoint(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    !(latitude === 0 && longitude === 0)
  );
}

function milesFromAgency(place, notice) {
  if (!hasMapPoint(place?.latitude, place?.longitude)) return null;
  if (!hasMapPoint(notice.latitude, notice.longitude)) return null;
  const miles = (distanceKm(place.latitude, place.longitude, notice.latitude, notice.longitude) * MILES_PER_KM);
  return Math.round(miles * 10) / 10;
}

function noticeIsVisible(notice, place) {
  if (!hasMapPoint(place?.latitude, place?.longitude)) return true;
  if (!hasMapPoint(notice.latitude, notice.longitude)) return true;
  return milesFromAgency(place, notice) <= RADIUS_MILES;
}

async function reverseGeocodePostcode(latitude, longitude, fetchImpl) {
  if (!hasMapPoint(latitude, longitude)) return '';
  try {
    const response = await fetchImpl(
      `${POSTCODES_URL}?lon=${encodeURIComponent(longitude)}&lat=${encodeURIComponent(latitude)}`
    );
    if (!response.ok) return '';
    const data = await response.json();
    return data?.result?.[0]?.postcode || '';
  } catch {
    return '';
  }
}

async function fillMissingNoticePoints(notices, fetchImpl) {
  const missing = notices.filter(
    (notice) => notice.postcode && !hasMapPoint(notice.latitude, notice.longitude)
  );
  if (!missing.length) return;
  let located = new Map();
  try {
    const response = await fetchImpl(POSTCODES_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postcodes: missing.map((notice) => notice.postcode) }),
    });
    if (response.ok) {
      const data = await response.json();
      located = new Map(
        (data.result || [])
          .filter((row) => row?.result && hasMapPoint(row.result.latitude, row.result.longitude))
          .map((row) => [
            String(row.query || '').toUpperCase().replace(/\s+/g, ''),
            { latitude: row.result.latitude, longitude: row.result.longitude },
          ])
      );
    }
  } catch {
    return;
  }
  await Promise.all(
    missing.map(async (notice) => {
      const point = located.get(String(notice.postcode).toUpperCase().replace(/\s+/g, ''));
      if (!point) return;
      notice.latitude = point.latitude;
      notice.longitude = point.longitude;
      await PublicContractNotice.updateOne(
        { _id: notice._id },
        { $set: { latitude: point.latitude, longitude: point.longitude } }
      );
    })
  );
}

function plainText(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
