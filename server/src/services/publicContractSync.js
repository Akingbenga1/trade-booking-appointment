import { maybeSyncPublicContracts } from './contractsFinder.js';
import { SyncState } from '../models/SyncState.js';

const CHECK_EVERY_MS = 15 * 60 * 1000;
const FIRST_CHECK_MS = 15_000;
const SYNC_KEY = 'contracts-finder';
let running = false;

/** One pass of the daily job. A second pass waits while the first is still searching. */
export async function runSyncTick(options = {}) {
  if (running) return { skipped: true, reason: 'busy' };
  running = true;
  try {
    const result = await maybeSyncPublicContracts(options);
    if (result && !result.skipped) {
      console.log(`[contracts-finder] synced kept=${result.kept} fetched=${result.fetched}`);
    }
    return result;
  } catch (err) {
    console.error('[contracts-finder] sync failed:', err.message);
    await SyncState.findOneAndUpdate(
      { key: SYNC_KEY },
      { $set: { lastError: err.message } },
      { upsert: true }
    ).catch(() => {});
    return { failed: true, error: err.message };
  } finally {
    running = false;
  }
}

/** Check often, and run the search once after 06:00 UK time each day. */
export function startPublicContractSync({
  scheduleTimeout = setTimeout,
  scheduleInterval = setInterval,
} = {}) {
  const tick = () => {
    runSyncTick().catch(() => {});
  };
  scheduleTimeout(tick, FIRST_CHECK_MS);
  scheduleInterval(tick, CHECK_EVERY_MS);
}
