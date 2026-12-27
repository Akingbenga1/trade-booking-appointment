import mongoose from 'mongoose';

/**
 * One open public cleaning contract copied from Contracts Finder.
 * Shared by every agency. This is not a job posted inside the app.
 */
const publicContractNoticeSchema = new mongoose.Schema(
  {
    externalId: { type: String, required: true, unique: true },
    noticeIdentifier: { type: String, default: '' },
    title: { type: String, required: true },
    buyer: { type: String, default: '' },
    summary: { type: String, default: '' },
    cpvCodes: { type: [String], default: [] },
    status: { type: String, default: 'Open', index: true },
    publishedAt: { type: Date },
    deadlineAt: { type: Date },
    valueLow: { type: Number },
    valueHigh: { type: Number },
    postcode: { type: String, default: '' },
    region: { type: String, default: '' },
    latitude: { type: Number },
    longitude: { type: Number },
    sourceUrl: { type: String, required: true },
    firstSeenAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'public_contract_notices' }
);

publicContractNoticeSchema.index({ status: 1, deadlineAt: 1 });

export const PublicContractNotice = mongoose.model(
  'PublicContractNotice',
  publicContractNoticeSchema
);
