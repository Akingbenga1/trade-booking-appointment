import mongoose from 'mongoose';

/**
 * A private contract file on an accepted job.
 * kind "contract" is uploaded by the business. kind "signed" is sent back by the agency.
 */
const jobDocumentSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CleaningRequest',
      required: true,
      index: true,
    },
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
    },
    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CleaningAgency',
      required: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    kind: {
      type: String,
      enum: ['contract', 'signed'],
      required: true,
    },
    label: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    storedName: { type: String, required: true },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'job_documents' }
);

export const JobDocument = mongoose.model('JobDocument', jobDocumentSchema);
