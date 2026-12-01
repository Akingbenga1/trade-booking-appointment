import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { connectDb, disconnectDb } from '../src/db.js';
import { config } from '../src/config.js';
import mongoose from 'mongoose';
import { PublicContractNotice } from '../src/models/PublicContractNotice.js';
import { SyncState } from '../src/models/SyncState.js';
import { CleaningAgency } from '../src/models/CleaningAgency.js';
import {
  agencyPlaceForList,
  clearPublicContractCache,
  ensureAgencyPostcode,
  extractUkPostcode,
  isCleaningNotice,
  isSyncDue,
  listOpenPublicContracts,
  publicContractRevision,
  syncPublicContracts,
} from '../src/services/contractsFinder.js';
import { runSyncTick, startPublicContractSync } from '../src/services/publicContractSync.js';

function notice(id, title, cpv, extra = {}) {
  return {
    item: {
      id,
      noticeIdentifier: id,
      title,
      description: '<p>Daily &amp; office cleaning</p>',
      organisationName: 'Example Council',
      cpvCodes: cpv,
      publishedDate: '2026-11-18T10:00:00Z',
      deadlineDate: '2026-12-20T10:00:00Z',
      valueLow: 1000,
      valueHigh: 5000,
      postcode: 'B1 1AA',
      regionText: 'West Midlands',
      noticeStatus: 'Open',
      ...extra,
    },
  };
}

function fakeFetch(payload, calls) {
  return async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) });
    return {
      ok: true,
      status: 200,
      json: async () => payload,
    };
  };
}

describe('public cleaning contracts', () => {
  before(async () => {
    process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/trade_booking_test_public_contracts';
    delete process.env.MEMORY_MONGO;
    config.mongoUri = process.env.MONGO_URI;
    await connectDb();
    await Promise.all([PublicContractNotice.deleteMany({}), SyncState.deleteMany({})]);
  });

  after(async () => {
    await disconnectDb();
  });

  it('is due once each morning in UK time, and immediately when nothing has run', () => {
    assert.equal(isSyncDue(null, new Date('2026-01-15T08:00:00Z')), true);
    assert.equal(
      isSyncDue(new Date('2026-01-14T08:00:00Z'), new Date('2026-01-15T05:30:00Z')),
      false
    );
    assert.equal(
      isSyncDue(new Date('2026-01-14T08:00:00Z'), new Date('2026-01-15T06:00:00Z')),
      true
    );
    assert.equal(
      isSyncDue(new Date('2026-01-15T06:05:00Z'), new Date('2026-01-15T18:00:00Z')),
      false
    );
    assert.equal(
      isSyncDue(new Date('2026-07-14T07:00:00Z'), new Date('2026-07-15T04:30:00Z')),
      false
    );
    assert.equal(
      isSyncDue(new Date('2026-07-14T07:00:00Z'), new Date('2026-07-15T05:00:00Z')),
      true
    );
  });

  it('keeps cleaning notices, drops other trades, and closes notices that leave the open list', async () => {
    assert.equal(isCleaningNotice({ cpvCodes: '90911200' }), true);
    assert.equal(isCleaningNotice({ cpvCodes: '34928500' }), false);

    const firstRun = new Date('2026-11-28T06:00:00Z');
    const calls = [];
    const first = await syncPublicContracts({
      now: firstRun,
      fetchImpl: fakeFetch(
        {
          hitCount: 2,
          noticeList: [
            notice('clean-1', 'Office cleaning contract', '90911200'),
            notice('roads-1', 'Street Light Repair Project', '34928500'),
          ],
        },
        calls
      ),
    });
    assert.equal(first.kept, 1);
    assert.equal(calls[0].body.searchCriteria.keyword, 'cleaning');
    assert.equal(calls[0].body.searchCriteria.statuses[0], 'Open');
    const saved = await PublicContractNotice.findOne({ externalId: 'clean-1' });
    assert.equal(saved.title, 'Office cleaning contract');
    assert.equal(saved.summary, 'Daily & office cleaning');
    assert.equal(saved.sourceUrl, 'https://www.contractsfinder.service.gov.uk/Notice/clean-1');
    const listed = await listOpenPublicContracts(new Date('2026-11-28T12:00:00Z'));
    assert.equal(listed.notices.length, 1);
    assert.equal(listed.notices[0].isNew, true);
    assert.equal(listed.notices[0].buyer, 'Example Council');

    const secondRun = new Date('2026-11-29T06:00:00Z');
    await syncPublicContracts({
      now: secondRun,
      fetchImpl: fakeFetch(
        {
          hitCount: 1,
          noticeList: [notice('clean-2', 'School cleaning', '90919300')],
        },
        calls
      ),
    });
    const closed = await PublicContractNotice.findOne({ externalId: 'clean-1' });
    assert.equal(closed.status, 'Closed');
    const again = await listOpenPublicContracts(new Date('2026-11-29T12:00:00Z'));
    assert.deepEqual(
      again.notices.map((row) => row.id),
      ['clean-2']
    );
    assert.equal(again.notices[0].isNew, true);

    await PublicContractNotice.updateOne(
      { externalId: 'clean-2' },
      { $set: { deadlineAt: new Date('2026-11-01T00:00:00Z') } }
    );
    clearPublicContractCache();
    const hidden = await listOpenPublicContracts(new Date('2026-11-29T12:00:00Z'));
    assert.equal(hidden.notices.length, 0);
  });

  it('leaves the saved list alone when Contracts Finder cannot be reached', async () => {
    const before = await SyncState.findOne({ key: 'contracts-finder' });
    await assert.rejects(
      () =>
        syncPublicContracts({
          fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
        }),
      /503/
    );
    const after = await SyncState.findOne({ key: 'contracts-finder' });
    assert.equal(after.lastSuccessAt.getTime(), before.lastSuccessAt.getTime());
    assert.equal(await PublicContractNotice.countDocuments({ externalId: 'clean-2' }), 1);
  });

  it('reads a UK postcode from an address, or looks one up from the pin', async () => {
    assert.equal(extractUkPostcode('10 Agency Road, London SW1A 1AA'), 'SW1A 1AA');
    const ownerId = new mongoose.Types.ObjectId();
    const fromAddress = await CleaningAgency.create({
      name: 'Address Agency',
      phone: '07000000001',
      address: '1 High Street, Birmingham B4 7PS',
      latitude: 52.48,
      longitude: -1.89,
      createdBy: ownerId,
    });
    assert.equal(await ensureAgencyPostcode(fromAddress, async () => {
      throw new Error('should not call the network');
    }), 'B4 7PS');

    const fromPin = await CleaningAgency.create({
      name: 'Pin Agency',
      phone: '07000000002',
      address: 'Pinned place with no postcode',
      latitude: 51.51,
      longitude: -0.12,
      createdBy: ownerId,
    });
    const postcode = await ensureAgencyPostcode(fromPin, async () => ({
      ok: true,
      json: async () => ({ result: [{ postcode: 'EC1A 1BB' }] }),
    }));
    assert.equal(postcode, 'EC1A 1BB');
    const saved = await CleaningAgency.findById(fromPin._id);
    assert.equal(saved.postcode, 'EC1A 1BB');
  });

  it('keeps notices within 20 miles, and notices that have no site', async () => {
    await PublicContractNotice.deleteMany({});
    const seenAt = new Date('2026-11-01T00:00:00Z');
    await PublicContractNotice.create([
      {
        externalId: 'near',
        title: 'Near clean',
        status: 'Open',
        postcode: 'B4 7PS',
        latitude: 52.5,
        longitude: -1.9,
        deadlineAt: new Date('2026-12-20T10:00:00Z'),
        firstSeenAt: seenAt,
        lastSeenAt: seenAt,
        sourceUrl: 'https://www.contractsfinder.service.gov.uk/Notice/near',
      },
      {
        externalId: 'far',
        title: 'Far clean',
        status: 'Open',
        postcode: 'M33 5BP',
        latitude: 53.42,
        longitude: -2.32,
        deadlineAt: new Date('2026-12-20T10:00:00Z'),
        firstSeenAt: seenAt,
        lastSeenAt: seenAt,
        sourceUrl: 'https://www.contractsfinder.service.gov.uk/Notice/far',
      },
      {
        externalId: 'none',
        title: 'No site',
        status: 'Open',
        region: 'Any region',
        deadlineAt: new Date('2026-12-20T10:00:00Z'),
        firstSeenAt: seenAt,
        lastSeenAt: seenAt,
        sourceUrl: 'https://www.contractsfinder.service.gov.uk/Notice/none',
      },
    ]);
    clearPublicContractCache();
    const pack = await listOpenPublicContracts(new Date('2026-11-29T12:00:00Z'), {
      latitude: 52.48,
      longitude: -1.89,
      postcode: 'B4 7PS',
    });
    const ids = pack.notices.map((row) => row.id).sort();
    assert.deepEqual(ids, ['near', 'none']);
    const near = pack.notices.find((row) => row.id === 'near');
    assert.ok(near.distanceMiles <= 20);
    assert.equal(pack.notices.find((row) => row.id === 'none').distanceMiles, null);
    assert.equal(pack.notices.find((row) => row.id === 'near').summary, undefined);
  });

  it('runs the morning search once, skips a second pass, and records a failure', async () => {
    const calls = [];
    let pending = null;
    const hanging = new Promise((resolve) => {
      pending = resolve;
    });
    const scheduled = [];
    startPublicContractSync({
      scheduleTimeout: (fn, ms) => {
        scheduled.push(['timeout', ms, fn]);
        return 1;
      },
      scheduleInterval: (fn, ms) => {
        scheduled.push(['interval', ms, fn]);
        return 2;
      },
    });
    assert.deepEqual(
      scheduled.map(([kind, ms]) => [kind, ms]),
      [['timeout', 15_000], ['interval', 15 * 60 * 1000]]
    );

    await SyncState.deleteMany({});
    const morning = new Date('2026-01-15T07:00:00Z');
    const first = await runSyncTick({
      now: morning,
      fetchImpl: async (url, options) => {
        calls.push(JSON.parse(options.body));
        return {
          ok: true,
          json: async () => ({
            hitCount: 1,
            noticeList: [notice('cron-1', 'Cron clean', '90911200', { coordinates: '52.48,-1.89' })],
          }),
        };
      },
    });
    assert.equal(first.skipped, undefined);
    assert.equal(first.kept, 1);
    assert.equal(calls[0].searchCriteria.postcode, undefined);
    const stored = await PublicContractNotice.findOne({ externalId: 'cron-1' });
    assert.equal(stored.latitude, 52.48);
    assert.equal(stored.longitude, -1.89);

    const second = await runSyncTick({
      now: new Date('2026-01-15T09:00:00Z'),
      fetchImpl: async () => {
        throw new Error('second pass must not search');
      },
    });
    assert.equal(second.skipped, true);

    await SyncState.deleteMany({});
    const failed = await runSyncTick({
      now: morning,
      fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    });
    assert.equal(failed.failed, true);
    const state = await SyncState.findOne({ key: 'contracts-finder' });
    assert.equal(state.lastSuccessAt ?? null, null);
    assert.match(state.lastError, /503/);

    const slow = runSyncTick({
      now: morning,
      fetchImpl: () => hanging,
    });
    await new Promise((resolve) => setImmediate(resolve));
    const busy = await runSyncTick({ now: morning, fetchImpl: async () => ({ ok: true, json: async () => ({}) }) });
    assert.deepEqual(busy, { skipped: true, reason: 'busy' });
    pending({ ok: true, json: async () => ({ hitCount: 0, noticeList: [] }) });
    await slow;
    assert.equal(calls.length, 1);
  });

  it('fills missing map points during the morning search and serves later reads from memory', async () => {
    const calls = [];
    await syncPublicContracts({
      now: new Date('2026-11-30T07:00:00Z'),
      fetchImpl: async (url) => {
        calls.push(String(url));
        if (String(url).includes('postcodes.io')) {
          return {
            ok: true,
            json: async () => ({
              result: [{ query: 'B1 1AA', result: { latitude: 52.48, longitude: -1.89 } }],
            }),
          };
        }
        return {
          ok: true,
          json: async () => ({
            hitCount: 1,
            noticeList: [notice('geo-1', 'Geocode clean', '90911200', { coordinates: '', postcode: 'B1 1AA' })],
          }),
        };
      },
    });
    assert.equal(calls.filter((url) => url.includes('postcodes.io')).length, 1);
    const saved = await PublicContractNotice.findOne({ externalId: 'geo-1' });
    assert.equal(saved.latitude, 52.48);
    const revision = await publicContractRevision();
    assert.equal(new Date(revision.syncedAt).toISOString(), '2026-11-30T07:00:00.000Z');

    await PublicContractNotice.deleteMany({ externalId: 'geo-1' });
    const fromMemory = await listOpenPublicContracts(new Date('2026-11-30T12:00:00Z'), {
      latitude: 52.48,
      longitude: -1.89,
      postcode: 'B1 1AA',
    });
    assert.equal(fromMemory.notices.some((row) => row.id === 'geo-1'), true);

    clearPublicContractCache();
    const fromDb = await listOpenPublicContracts(new Date('2026-11-30T12:00:00Z'), {
      latitude: 52.48,
      longitude: -1.89,
      postcode: 'B1 1AA',
    });
    assert.equal(fromDb.notices.some((row) => row.id === 'geo-1'), false);
  });

  it('returns the list place before a slow postcode lookup, and limits how many lookups run at once', async () => {
    const ownerId = new mongoose.Types.ObjectId();
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const slowAgency = await CleaningAgency.create({
      name: 'Slow Pin',
      phone: '07000000003',
      address: 'Pinned place with no postcode',
      latitude: 51.5,
      longitude: -0.12,
      createdBy: ownerId,
    });
    const place = await agencyPlaceForList(slowAgency, async () => {
      await gate;
      return { ok: true, json: async () => ({ result: [{ postcode: 'WC2R 0BP' }] }) };
    });
    assert.equal(place.postcode, '');
    assert.equal(place.latitude, 51.5);
    release();
    let saved = null;
    for (let i = 0; i < 40; i += 1) {
      saved = await CleaningAgency.findById(slowAgency._id);
      if (saved.postcode === 'WC2R 0BP') break;
      await new Promise((resolve) => setImmediate(resolve));
    }
    assert.equal(saved.postcode, 'WC2R 0BP');

    let started = 0;
    let releaseBurst;
    const burstGate = new Promise((resolve) => {
      releaseBurst = resolve;
    });
    const agencies = await Promise.all(
      [1, 2, 3, 4, 5, 6].map((n) =>
        CleaningAgency.create({
          name: `Burst ${n}`,
          phone: `0700000001${n}`,
          address: `Pinned place ${n}`,
          latitude: 51.5,
          longitude: -0.1,
          createdBy: ownerId,
        })
      )
    );
    for (const agency of agencies) {
      agencyPlaceForList(agency, async () => {
        started += 1;
        await burstGate;
        return { ok: true, json: async () => ({ result: [{ postcode: 'SW1A 1AA' }] }) };
      });
    }
    for (let i = 0; i < 20 && started < 4; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(started, 4);
    releaseBurst();
    for (let i = 0; i < 20 && started < 6; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(started, 6);
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
});
