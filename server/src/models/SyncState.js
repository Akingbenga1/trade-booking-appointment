import mongoose from 'mongoose';

/** One row per background sync, so a restart can see the last success. */
const syncStateSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    lastSuccessAt: { type: Date },
    lastError: { type: String, default: '' },
  },
  { timestamps: true, collection: 'sync_states' }
);

export const SyncState = mongoose.model('SyncState', syncStateSchema);
