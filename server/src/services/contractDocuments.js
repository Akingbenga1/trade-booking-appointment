import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { CleaningRequest } from '../models/CleaningRequest.js';
import { CleaningAgency } from '../models/CleaningAgency.js';
import { Business } from '../models/Business.js';
import { BusinessMembership } from '../models/BusinessMembership.js';
import { User } from '../models/User.js';
import { JobDocument } from '../models/JobDocument.js';
import { config } from '../config.js';
import { isBusinessMember, listBusinessesForUser } from './businessService.js';
import { isAgencyMember, isAgencyOwnerOrAdmin, listAgenciesForUser } from './agencyService.js';
import { notifyMany } from './notify.js';
import { enqueueEmail } from './emailQueue.js';

const DIR = path.join(process.cwd(), 'data', 'contracts');
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Map([
  ['application/pdf', '.pdf'],
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
]);
const READY = new Set(['assigned', 'en_route', 'on_site', 'in_progress', 'completed']);

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function escapeEmailHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function tellBusinessAboutSignedDocument(request, label) {
  const memberships = await BusinessMembership.find({ businessId: request.businessId }).select('userId');
  const userIds = memberships.map((row) => row.userId);
  if (!userIds.length) return;
  const agency = await CleaningAgency.findById(request.assignedAgencyId).select('name');
  const agencyName = agency?.name || 'The agency';
  const jobName = String(request.serviceDetails || 'your job');
  const title = 'Signed contract received';
  const body = `${agencyName} sent "${label}" for ${jobName}.`;
  await notifyMany(userIds, {
    type: 'contract_signed',
    title,
    body,
    requestId: request._id,
  });
  const people = await User.find({ _id: { $in: userIds } }).select('name email');
  const link = `${config.clientOrigin}/client/contracts#${request._id}`;
  for (const person of people) {
    if (!person.email) continue;
    enqueueEmail({
      to: person.email,
      subject: 'A signed contract was sent for your job',
      text: `Hi ${person.name},\n\n${body}\n\nOpen contracts: ${link}\n`,
      html: `<p>Hi ${escapeEmailHtml(person.name)},</p><p>${escapeEmailHtml(body)}</p><p><a href="${link}">Open contracts</a></p>`,
      meta: {
        kind: 'contract_signed',
        userId: String(person._id),
        requestId: String(request._id),
      },
    });
  }
}

function publicDocument(doc) {
  return {
    id: doc._id,
    kind: doc.kind,
    label: doc.label,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    createdAt: doc.createdAt,
    archivedAt: doc.archivedAt || null,
  };
}

async function loadReadyJob(requestId) {
  const request = await CleaningRequest.findById(requestId);
  if (!request || request.deletedAt) throw httpError('Job not found', 404);
  if (!request.businessId || !request.assignedAgencyId || !READY.has(request.status)) {
    throw httpError('Contract documents are available after an agency accepts the job', 409);
  }
  return request;
}

async function accessFor(user, request) {
  const businessMember =
    user.role === 'business' && (await isBusinessMember(user.id, request.businessId));
  const agencyMember = await isAgencyMember(user.id, request.assignedAgencyId);
  const agencyEditor =
    agencyMember && (await isAgencyOwnerOrAdmin(user.id, request.assignedAgencyId));
  if (!businessMember && !agencyMember && user.role !== 'admin') {
    throw httpError('Forbidden', 403);
  }
  return {
    canUploadContract: businessMember,
    canUploadSigned: agencyEditor,
  };
}

export async function listJobDocuments(user, requestId) {
  const request = await loadReadyJob(requestId);
  const access = await accessFor(user, request);
  const docs = await JobDocument.find({ requestId: request._id }).sort({ createdAt: -1 });
  return {
    ...access,
    documents: docs.map(publicDocument),
  };
}

export async function saveJobDocument(user, requestId, { kind, label, buffer, originalName, mimeType }) {
  const request = await loadReadyJob(requestId);
  const access = await accessFor(user, request);
  const fileKind = kind === 'signed' ? 'signed' : kind === 'contract' ? 'contract' : '';
  if (!fileKind) throw httpError('Choose a contract or a signed document', 400);
  if (fileKind === 'contract' && !access.canUploadContract) {
    throw httpError('Only the business can upload the contract', 403);
  }
  if (fileKind === 'signed' && !access.canUploadSigned) {
    throw httpError('Only the agency owner or admin can send a signed document', 403);
  }

  const name = String(label || '').trim();
  if (!name || name.length > 80) throw httpError('Add a name up to 80 characters', 400);
  const type = String(mimeType || '').toLowerCase();
  const ext = ALLOWED.get(type);
  if (!ext) throw httpError('Upload a PDF, PNG, or JPG', 400);
  if (!buffer?.length || buffer.length > MAX_BYTES) {
    throw httpError('The file must be between 1 byte and 10 MB', 400);
  }

  const storedName = `${crypto.randomBytes(16).toString('hex')}${ext}`;
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, storedName), buffer);

  try {
    const doc = await JobDocument.create({
      requestId: request._id,
      businessId: request.businessId,
      agencyId: request.assignedAgencyId,
      uploadedBy: user.id,
      kind: fileKind,
      label: name,
      originalName: String(originalName || `document${ext}`).slice(0, 120),
      mimeType: type,
      size: buffer.length,
      storedName,
    });
    if (fileKind === 'signed') {
      try {
        await tellBusinessAboutSignedDocument(request, name);
      } catch (err) {
        console.error('[email] signed contract notify failed:', err.message);
      }
    }
    return publicDocument(doc);
  } catch (err) {
    await fs.unlink(path.join(DIR, storedName)).catch(() => {});
    throw err;
  }
}

export async function readJobDocumentFile(user, requestId, documentId) {
  const request = await loadReadyJob(requestId);
  await accessFor(user, request);
  const doc = await JobDocument.findOne({ _id: documentId, requestId: request._id });
  if (!doc) throw httpError('Document not found', 404);
  const filePath = path.join(DIR, doc.storedName);
  try {
    await fs.access(filePath);
  } catch {
    throw httpError('Document file is missing', 404);
  }
  const safeName = doc.originalName.replace(/[\r\n"]/g, '_');
  return { filePath, mimeType: doc.mimeType, downloadName: safeName };
}

export async function listContractJobs(user) {
  let requests = [];
  if (user.role === 'business') {
    const businesses = await listBusinessesForUser(user.id);
    const ids = businesses.map((row) => row._id);
    if (!ids.length) return [];
    requests = await CleaningRequest.find({
      businessId: { $in: ids },
      assignedAgencyId: { $ne: null },
      status: { $in: [...READY] },
      deletedAt: null,
    }).sort({ updatedAt: -1 });
  } else if (user.role === 'cleaning_agency' || user.role === 'agency_staff') {
    const agencies = await listAgenciesForUser(user.id);
    const ids = agencies.map((row) => row._id);
    if (!ids.length) return [];
    requests = await CleaningRequest.find({
      assignedAgencyId: { $in: ids },
      businessId: { $ne: null },
      status: { $in: [...READY] },
      deletedAt: null,
    }).sort({ updatedAt: -1 });
  } else if (user.role === 'admin') {
    requests = await CleaningRequest.find({
      assignedAgencyId: { $ne: null },
      businessId: { $ne: null },
      status: { $in: [...READY] },
      deletedAt: null,
    }).sort({ updatedAt: -1 });
  } else {
    throw httpError('Forbidden', 403);
  }

  const agencyIds = [...new Set(requests.map((row) => String(row.assignedAgencyId)))];
  const businessIds = [...new Set(requests.map((row) => String(row.businessId)))];
  const [agencies, businesses] = await Promise.all([
    CleaningAgency.find({ _id: { $in: agencyIds } }).select('name'),
    Business.find({ _id: { $in: businessIds } }).select('name'),
  ]);
  const agencyName = new Map(agencies.map((row) => [String(row._id), row.name]));
  const businessName = new Map(businesses.map((row) => [String(row._id), row.name]));

  return requests.map((row) => ({
    id: row._id,
    serviceDetails: row.serviceDetails,
    address: row.address,
    status: row.status,
    agencyName: agencyName.get(String(row.assignedAgencyId)) || 'Agency',
    businessName: businessName.get(String(row.businessId)) || 'Business',
  }));
}
