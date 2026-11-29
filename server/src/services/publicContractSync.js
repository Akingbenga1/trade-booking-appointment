import { maybeSyncPublicContracts } from './contractsFinder.js';
import { SyncState } from '../models/SyncState.js';

const CHECK_EVERY_MS = 15 * 60 * 1000;
const SYNC_KEY = 'contracts-finder';
let running = false;

/** Check often, and run the search once after 06:00 UK time each day. */
export function startPublicContractSync() {
  const tick = () => {
    if (running) return;
    running = true;
    maybeSyncPublicContracts()
      .then((result) => {
        if (result && !result.skipped) {
          console.log(
            `[contracts-finder] synced kept=${result.kept} fetched=${result.fetched}`
          );
        }
      })
      .catch(async (err) => {
        console.error('[contracts-finder] sync failed:', err.message);
        await SyncState.findOneAndUpdate(
          { key: SYNC_KEY },
          { $set: { lastError: err.message } },
          { upsert: true }
        ).catch(() => {});
      })
      .finally(() => {
        running = false;
      });
  };
  setTimeout(tick, 15_000);
  setInterval(tick, CHECK_EVERY_MS);
}
