import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { connectDb, disconnectDb } from '../src/db.js';
import { config } from '../src/config.js';
import { PublicContractNotice } from '../src/models/PublicContractNotice.js';
import { SyncState } from '../src/models/SyncState.js';
import {
  isCleaningNotice,
  isSyncDue,
  listOpenPublicContracts,
  syncPublicContracts,
} from '../src/services/contractsFinder.js';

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
});
