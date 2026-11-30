import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import bcrypt from 'bcryptjs';
import { connectDb, disconnectDb } from '../src/db.js';
import { config } from '../src/config.js';
import { User } from '../src/models/User.js';
import { Business } from '../src/models/Business.js';
import { BusinessMembership } from '../src/models/BusinessMembership.js';
import { CleaningAgency } from '../src/models/CleaningAgency.js';
import { AgencyMembership } from '../src/models/AgencyMembership.js';
import { CleaningRequest } from '../src/models/CleaningRequest.js';
import { AgencyJobInterest } from '../src/models/AgencyJobInterest.js';
import { RequestOffer } from '../src/models/RequestOffer.js';
import { JobAssignment } from '../src/models/JobAssignment.js';
import { StaffJobPay } from '../src/models/StaffJobPay.js';
import { JobDocument } from '../src/models/JobDocument.js';
import { Notification } from '../src/models/Notification.js';
import { _takeRecordedEmails } from '../src/services/emailQueue.js';
import {
  agencyAcceptRequest,
  expressAgencyInterest,
  pickAgencyForRequest,
  withdrawAgencyPick,
} from '../src/services/requestService.js';
import {
  listContractJobs,
  listJobDocuments,
  readJobDocumentFile,
  saveJobDocument,
} from '../src/services/contractDocuments.js';

describe('job contract documents', () => {
  let businessUser;
  let owner;
  let staff;
  let otherOwner;
  let request;
  let openRequest;

  before(async () => {
    process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/trade_booking_test_contracts';
    delete process.env.MEMORY_MONGO;
    config.mongoUri = process.env.MONGO_URI;
    await connectDb();
    await Promise.all([
      User.deleteMany({}),
      Business.deleteMany({}),
      BusinessMembership.deleteMany({}),
      CleaningAgency.deleteMany({}),
      AgencyMembership.deleteMany({}),
      CleaningRequest.deleteMany({}),
      JobDocument.deleteMany({}),
    ]);

    const passwordHash = await bcrypt.hash('password123', 8);
    businessUser = await User.create({
      name: 'Biz Owner',
      email: 'contracts-biz@test.com',
      passwordHash,
      role: 'business',
    });
    owner = await User.create({
      name: 'Agency Owner',
      email: 'contracts-owner@test.com',
      passwordHash,
      role: 'cleaning_agency',
    });
    staff = await User.create({
      name: 'Staff',
      email: 'contracts-staff@test.com',
      passwordHash,
      role: 'agency_staff',
    });
    otherOwner = await User.create({
      name: 'Other Agency',
      email: 'contracts-other@test.com',
      passwordHash,
      role: 'cleaning_agency',
    });
    const business = await Business.create({
      name: 'Contract Ltd',
      phone: '+440200000111',
      address: '1 High Street',
      latitude: 51.5,
      longitude: -0.12,
      createdBy: businessUser._id,
    });
    await BusinessMembership.create({
      businessId: business._id,
      userId: businessUser._id,
      memberRole: 'owner',
    });
    const agency = await CleaningAgency.create({
      name: 'Near Agency',
      phone: '+440200000301',
      address: '2 High Street',
      latitude: 51.5,
      longitude: -0.12,
      createdBy: owner._id,
    });
    const other = await CleaningAgency.create({
      name: 'Other Agency',
      phone: '+440200000302',
      address: 'Far Away',
      latitude: 53.5,
      longitude: -2.2,
      createdBy: otherOwner._id,
    });
    await AgencyMembership.create({ agencyId: agency._id, userId: owner._id, memberRole: 'owner' });
    await AgencyMembership.create({ agencyId: agency._id, userId: staff._id, memberRole: 'staff' });
    await AgencyMembership.create({ agencyId: other._id, userId: otherOwner._id, memberRole: 'owner' });

    const start = new Date(Date.now() + 86400000);
    request = await CleaningRequest.create({
      clientId: businessUser._id,
      businessId: business._id,
      serviceDetails: 'Lobby clean',
      scheduleStart: start,
      scheduleEnd: new Date(start.getTime() + 4 * 3600000),
      address: business.address,
      latitude: business.latitude,
      longitude: business.longitude,
      status: 'assigned',
      assignedAgencyId: agency._id,
    });
    openRequest = await CleaningRequest.create({
      clientId: businessUser._id,
      businessId: business._id,
      serviceDetails: 'Still open',
      scheduleStart: start,
      scheduleEnd: new Date(start.getTime() + 4 * 3600000),
      address: business.address,
      latitude: business.latitude,
      longitude: business.longitude,
      status: 'open',
    });
  });

  after(async () => {
    const docs = await JobDocument.find({});
    await Promise.all(
      docs.map((doc) =>
        fs.unlink(new URL(`../data/contracts/${doc.storedName}`, import.meta.url)).catch(() => {})
      )
    );
    await disconnectDb();
  });

  it('lets the business upload a contract and the agency send a signed copy back', async () => {
    const biz = { id: businessUser._id, role: 'business' };
    const agency = { id: owner._id, role: 'cleaning_agency' };
    const worker = { id: staff._id, role: 'agency_staff' };
    const stranger = { id: otherOwner._id, role: 'cleaning_agency' };
    const pdf = Buffer.from('%PDF-1.1 contract');

    await assert.rejects(
      () =>
        saveJobDocument(biz, openRequest._id, {
          kind: 'contract',
          label: 'Too early',
          buffer: pdf,
          originalName: 'early.pdf',
          mimeType: 'application/pdf',
        }),
      /after an agency accepts/
    );

    const contract = await saveJobDocument(biz, request._id, {
      kind: 'contract',
      label: 'Service agreement',
      buffer: pdf,
      originalName: 'agreement.pdf',
      mimeType: 'application/pdf',
    });
    assert.equal(contract.kind, 'contract');

    await assert.rejects(
      () =>
        saveJobDocument(worker, request._id, {
          kind: 'signed',
          label: 'Signed by staff',
          buffer: pdf,
          originalName: 'signed.pdf',
          mimeType: 'application/pdf',
        }),
      /owner or admin/
    );
    await assert.rejects(
      () => listJobDocuments(stranger, request._id),
      /Forbidden/
    );

    const bizAdmin = await User.create({
      name: 'Biz Admin',
      email: 'contracts-biz-admin@test.com',
      passwordHash: await bcrypt.hash('password123', 8),
      role: 'business',
    });
    await BusinessMembership.create({
      businessId: request.businessId,
      userId: bizAdmin._id,
      memberRole: 'admin',
    });
    _takeRecordedEmails();

    const signed = await saveJobDocument(agency, request._id, {
      kind: 'signed',
      label: 'Signed service agreement',
      buffer: Buffer.from('%PDF-1.1 signed'),
      originalName: 'signed.pdf',
      mimeType: 'application/pdf',
    });
    assert.equal(signed.kind, 'signed');

    const notes = await Notification.find({ type: 'contract_signed', requestId: request._id });
    assert.equal(notes.length, 2);
    assert.equal(notes[0].title, 'Signed contract received');
    assert.match(notes[0].body, /Near Agency sent "Signed service agreement" for Lobby clean/);
    const mail = _takeRecordedEmails().filter((row) => row.meta?.kind === 'contract_signed');
    assert.deepEqual(
      mail.map((row) => row.to).sort(),
      ['contracts-biz-admin@test.com', 'contracts-biz@test.com']
    );
    assert.equal(mail.some((row) => row.to === owner.email), false);

    const pack = await listJobDocuments(biz, request._id);
    assert.equal(pack.canUploadContract, true);
    assert.equal(pack.canUploadSigned, false);
    assert.deepEqual(
      pack.documents.map((row) => row.kind),
      ['signed', 'contract']
    );

    const file = await readJobDocumentFile(worker, request._id, contract.id);
    const bytes = await fs.readFile(file.filePath);
    assert.equal(bytes.toString(), '%PDF-1.1 contract');

    const jobs = await listContractJobs(agency);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].serviceDetails, 'Lobby clean');
    assert.equal(jobs[0].businessName, 'Contract Ltd');
  });

  it('withdraws the picked agency, keeps business files, and archives signed files', async () => {
    const near = await CleaningAgency.findOne({ name: 'Near Agency' });
    const other = await CleaningAgency.findOne({ name: 'Other Agency' });
    const business = await Business.findOne({ name: 'Contract Ltd' });
    const start = new Date(Date.now() + 86400000);
    const job = await CleaningRequest.create({
      clientId: businessUser._id,
      businessId: business._id,
      serviceDetails: 'Window clean',
      scheduleStart: start,
      scheduleEnd: new Date(start.getTime() + 4 * 3600000),
      address: '1 High Street',
      latitude: 51.5,
      longitude: -0.12,
      status: 'open',
    });
    const expiresAt = new Date(Date.now() + 86400000);
    await RequestOffer.create({
      requestId: job._id,
      kind: 'agency',
      agencyId: near._id,
      distanceKm: 1,
      status: 'pending',
      expiresAt,
    });
    await RequestOffer.create({
      requestId: job._id,
      kind: 'agency',
      agencyId: other._id,
      distanceKm: 2,
      status: 'pending',
      expiresAt,
    });
    await RequestOffer.create({
      requestId: job._id,
      kind: 'cleaner',
      cleanerId: staff._id,
      distanceKm: 1,
      status: 'pending',
      expiresAt,
    });

    const biz = { id: businessUser._id.toString(), role: 'business' };
    await expressAgencyInterest(job._id, near._id, owner._id.toString());
    await expressAgencyInterest(job._id, other._id, otherOwner._id.toString());
    await pickAgencyForRequest(job._id, near._id, biz);

    _takeRecordedEmails();
    const reopened = await withdrawAgencyPick(job._id, biz);
    assert.equal(reopened.status, 'open');
    assert.equal(reopened.selectedAgencyId, null);
    const restored = await AgencyJobInterest.find({ requestId: job._id });
    assert.equal(restored.length, 2);
    assert.ok(restored.every((row) => row.status === 'interested'));
    const earlyMail = _takeRecordedEmails().filter((row) => row.meta?.kind === 'agency_pick_withdrawn');
    assert.equal(earlyMail.length, 1);
    assert.equal(earlyMail[0].to, owner.email);

    await pickAgencyForRequest(job._id, near._id, biz);
    await agencyAcceptRequest(job._id, near._id, owner._id.toString());
    const contract = await saveJobDocument(biz, job._id, {
      kind: 'contract',
      label: 'Service agreement',
      buffer: Buffer.from('%PDF-1.1 contract'),
      originalName: 'agreement.pdf',
      mimeType: 'application/pdf',
    });
    await saveJobDocument(
      { id: owner._id, role: 'cleaning_agency' },
      job._id,
      {
        kind: 'signed',
        label: 'Signed service agreement',
        buffer: Buffer.from('%PDF-1.1 signed'),
        originalName: 'signed.pdf',
        mimeType: 'application/pdf',
      }
    );
    const assignment = await JobAssignment.create({
      requestId: job._id,
      agencyId: near._id,
      staffUserId: staff._id,
      confirmStatus: 'confirmed',
    });
    await StaffJobPay.create({
      requestId: job._id,
      agencyId: near._id,
      staffUserId: staff._id,
      assignmentId: assignment._id,
      payRatePerHour: 14,
      minimumWagePerHour: 12.21,
      durationHours: 2,
      totalAmount: 28,
    });

    const withdrawn = await withdrawAgencyPick(job._id, biz);
    assert.equal(withdrawn.status, 'open');
    assert.equal(withdrawn.selectedAgencyId, null);
    assert.equal(withdrawn.assignedAgencyId, null);

    const contractDoc = await JobDocument.findById(contract.id);
    assert.equal(contractDoc.archivedAt, null);
    assert.equal(contractDoc.kind, 'contract');
    const signedDoc = await JobDocument.findOne({ requestId: job._id, kind: 'signed' });
    assert.ok(signedDoc.archivedAt);
    const contractBytes = await fs.readFile(
      new URL(`../data/contracts/${contractDoc.storedName}`, import.meta.url)
    );
    assert.equal(contractBytes.toString(), '%PDF-1.1 contract');
    const signedBytes = await fs.readFile(
      new URL(`../data/contracts/${signedDoc.storedName}`, import.meta.url)
    );
    assert.equal(signedBytes.toString(), '%PDF-1.1 signed');

    const keptAssignment = await JobAssignment.findById(assignment._id);
    assert.equal(keptAssignment.confirmStatus, 'removed');
    assert.equal(await StaffJobPay.findOne({ assignmentId: assignment._id }), null);
    const offers = await RequestOffer.find({ requestId: job._id });
    assert.ok(offers.filter((row) => row.kind === 'agency').every((row) => row.status === 'pending'));
    assert.equal(offers.find((row) => row.kind === 'cleaner').status, 'closed');
    assert.ok(await Notification.findOne({
      requestId: job._id,
      type: 'agency_pick_withdrawn',
      userId: owner._id,
    }));
    assert.ok(await Notification.findOne({
      requestId: job._id,
      type: 'assignment_removed',
      userId: staff._id,
    }));

    await pickAgencyForRequest(job._id, near._id, biz);
    await agencyAcceptRequest(job._id, near._id, owner._id.toString());
    const freshSigned = await saveJobDocument(
      { id: owner._id, role: 'cleaning_agency' },
      job._id,
      {
        kind: 'signed',
        label: 'Second signed copy',
        buffer: Buffer.from('%PDF-1.1 signed-2'),
        originalName: 'signed-2.pdf',
        mimeType: 'application/pdf',
      }
    );
    await CleaningRequest.updateOne({ _id: job._id }, { $set: { status: 'en_route' } });
    await assert.rejects(() => withdrawAgencyPick(job._id, biz), /work has started/);
    assert.equal((await JobDocument.findById(freshSigned.id)).archivedAt, null);
    assert.equal((await JobDocument.findById(contract.id)).archivedAt, null);

    await CleaningRequest.updateOne({ _id: job._id }, { $set: { status: 'assigned' } });
    const pack = await listJobDocuments(biz, job._id);
    assert.equal(pack.documents.filter((row) => row.kind === 'contract' && !row.archivedAt).length, 1);
    assert.equal(
      pack.documents.filter((row) => row.kind === 'signed' && !row.archivedAt).length,
      1
    );
    assert.equal(pack.documents.find((row) => row.kind === 'signed' && !row.archivedAt).label, 'Second signed copy');
    assert.equal(pack.documents.filter((row) => row.kind === 'signed' && row.archivedAt).length, 1);
  });
});
