'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '../../lib/api';
import { StatusBadge, TopBar, useRequireRole } from '../../components/ui';
import { formatScheduleRange } from '../../components/DateTimeRangePicker';
import JobMap from '../../components/JobMap';
import { MINIMUM_WAGE_PER_HOUR, formatPaySummary } from '../../lib/jobPay';
import FilterBar, { matchesQuery } from '../../components/FilterBar';

function contractValue(low, high) {
  const amounts = [low, high].filter((amount) => Number(amount) > 0);
  if (!amounts.length) return '';
  const money = (amount) =>
    `£${Number(amount).toLocaleString('en-GB', { maximumFractionDigits: 0 })}`;
  if (amounts.length === 1) return money(amounts[0]);
  if (amounts[0] === amounts[1]) return money(amounts[0]);
  return `${money(amounts[0])} – ${money(amounts[1])}`;
}

function PublicContractList({ pack }) {
  const notices = pack?.notices || [];
  return (
    <div className="card stack" style={{ marginBottom: 16 }}>
      <h2 style={{ margin: 0 }}>Public cleaning contracts</h2>
      <p className="muted">
        Open bids from Contracts Finder within {pack?.radiusMiles || 20} miles of your saved place
        {pack?.agencyPostcode ? ` (${pack.agencyPostcode})` : ''}. Notices with no site are included.
        Apply on the official notice. The search refreshes once a day.
      </p>
      {pack?.syncedAt ? (
        <p className="muted">Last checked {new Date(pack.syncedAt).toLocaleString()}</p>
      ) : (
        <p className="muted">Not checked yet.</p>
      )}
      {notices.length === 0 ? <p className="muted">No open public cleaning contracts right now.</p> : null}
      <div className="list">
        {notices.map((notice) => (
          <div className="item stack" key={notice.id}>
            <div className="row">
              <strong>{notice.title}</strong>
              {notice.isNew ? <span className="badge">New</span> : null}
              <a href={notice.sourceUrl} target="_blank" rel="noopener noreferrer">
                View notice
              </a>
            </div>
            {notice.buyer ? <div>{notice.buyer}</div> : null}
            <div className="muted">
              {notice.deadlineAt
                ? `Reply by ${new Date(notice.deadlineAt).toLocaleString()}`
                : 'No reply deadline listed'}
              {contractValue(notice.valueLow, notice.valueHigh)
                ? ` · ${contractValue(notice.valueLow, notice.valueHigh)}`
                : ''}
              {notice.distanceMiles != null ? ` · ${notice.distanceMiles} miles away` : ''}
              {notice.distanceMiles == null &&
              !notice.postcode &&
              (!notice.region || notice.region === 'Any region')
                ? ' · No single site'
                : ''}
              {notice.region || notice.postcode
                ? ` · ${[notice.region, notice.postcode].filter(Boolean).join(' ')}`
                : ''}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CONTRACT_REFRESH_MS = 60 * 1000;

const NEXT_STEP = {
  assigned: 'en_route',
  en_route: 'on_site',
  on_site: 'in_progress',
  in_progress: 'completed',
};

export default function AgencyPage() {
  const router = useRouter();
  const user = useRequireRole('cleaning_agency');
  const [agencies, setAgencies] = useState([]);
  const [agencyId, setAgencyId] = useState('');
  const [offers, setOffers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [publicContracts, setPublicContracts] = useState(null);
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [jobQuery, setJobQuery] = useState('');
  const [jobStage, setJobStage] = useState('any');
  const [assignForm, setAssignForm] = useState({
    requestId: '',
    staffUserId: '',
    payRatePerHour: String(MINIMUM_WAGE_PER_HOUR),
    allocatedHours: '1',
  });

  useEffect(() => {
    if (user?.mustSetPassword) router.replace('/auth/set-password');
  }, [user, router]);

  const loadWork = useCallback(async () => {
    const list = await api('/api/agencies/mine');
    setAgencies(list);
    const id = agencyId || (list[0]?._id ? String(list[0]._id) : '');
    if (!agencyId && id) setAgencyId(id);
    if (!id) return;
    const [offerList, jobList, staffList] = await Promise.all([
      api(`/api/agencies/${id}/offers`),
      api(`/api/agencies/${id}/jobs`),
      api(`/api/agencies/${id}/staff`),
    ]);
    setOffers(offerList);
    setJobs(jobList);
    setStaff(staffList);
  }, [agencyId]);

  const loadContracts = useCallback(async (id) => {
    const pack = await api(`/api/public-contracts?agencyId=${encodeURIComponent(id)}`);
    setPublicContracts(pack);
  }, []);

  useEffect(() => {
    if (!user || user.mustSetPassword) return;
    loadWork().catch((e) => setError(e.message));
    const t = setInterval(() => loadWork().catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [user, loadWork]);

  useEffect(() => {
    if (!user || user.mustSetPassword || !agencyId) return;
    let cancelled = false;
    api(`/api/public-contracts?agencyId=${encodeURIComponent(agencyId)}`)
      .then((pack) => {
        if (!cancelled) setPublicContracts(pack);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, agencyId]);

  useEffect(() => {
    if (!user || user.mustSetPassword || !agencyId) return;
    const seen = publicContracts?.syncedAt || '';
    const t = setInterval(() => {
      api('/api/public-contracts/revision')
        .then((meta) => {
          const next = meta?.syncedAt || '';
          if (next !== seen) return loadContracts(agencyId);
          return null;
        })
        .catch(() => {});
    }, CONTRACT_REFRESH_MS);
    return () => clearInterval(t);
  }, [user, agencyId, publicContracts?.syncedAt, loadContracts]);

  async function expressInterest(requestId) {
    setError('');
    setMessage('');
    try {
      await api(`/api/requests/${requestId}/agency-interest`, {
        method: 'POST',
        body: { agencyId },
      });
      setMessage('Interest sent. Waiting for the client to pick an agency.');
      await loadWork();
    } catch (err) {
      setError(err.message);
    }
  }

  async function acceptJob(requestId) {
    setError('');
    setMessage('');
    try {
      await api(`/api/requests/${requestId}/agency-accept`, {
        method: 'POST',
        body: { agencyId },
      });
      setMessage('Job locked to your agency. Assign staff next.');
      await loadWork();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createStaff(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api(`/api/agencies/${agencyId}/staff`, {
        method: 'POST',
        body: staffForm,
      });
      setStaffForm({ name: '', email: '', password: '' });
      setMessage('Staff account created.');
      await loadWork();
    } catch (err) {
      setError(err.message);
    }
  }

  async function assignStaff(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api(`/api/requests/${assignForm.requestId}/assign-staff`, {
        method: 'POST',
        body: {
          agencyId,
          staffUserId: assignForm.staffUserId,
          payRatePerHour: Number(assignForm.payRatePerHour),
          allocatedHours: Number(assignForm.allocatedHours),
        },
      });
      setMessage('Staff assigned (awaiting their confirm).');
      await loadWork();
    } catch (err) {
      setError(err.message);
    }
  }

  async function progress(id, status) {
    setError('');
    try {
      await api(`/api/requests/${id}/progress`, {
        method: 'POST',
        body: { status },
      });
      await loadWork();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!user || user.mustSetPassword) return null;

  const pendingOffers = offers.filter((o) => o.offer?.status === 'pending');
  const working = new Set(['assigned', 'en_route', 'on_site', 'in_progress']);
  const finished = new Set(['completed', 'cancelled', 'unmatched']);
  const visibleJobs = jobs.filter((job) => {
    if (!matchesQuery(jobQuery, [job.serviceDetails, job.address])) return false;
    if (jobStage === 'working' && !working.has(job.status)) return false;
    if (jobStage === 'finished' && !finished.has(job.status)) return false;
    return true;
  });
  const jobChoices =
    assignForm.requestId && !visibleJobs.some((job) => String(job._id) === String(assignForm.requestId))
      ? jobs.filter((job) => String(job._id) === String(assignForm.requestId)).concat(visibleJobs)
      : visibleJobs;

  return (
    <div className="shell">
      <TopBar title="Cleaning agency" />
      <p className="muted">
        <Link href="/agency/staff">Staff</Link>
        {' · '}
        <Link href="/agency/payments">View payments</Link>
        {' · '}
        <Link href="/agency/receipts">Payment receipts</Link>
        {' · '}
        <Link href="/agency/bank">Bank details</Link>
      </p>
      {error ? <div className="error">{error}</div> : null}
      {message ? <div className="success">{message}</div> : null}

      {agencies.length > 1 ? (
        <div className="card stack" style={{ marginBottom: 16 }}>
          <label>
            Agency
            <select value={agencyId} onChange={(e) => setAgencyId(e.target.value)}>
              {agencies.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      <PublicContractList pack={publicContracts} />

      <div className="grid grid-2">
        <div className="card stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0 }}>Nearby offers</h2>
            <Link href="/agency/offers">all offers</Link>
          </div>
          <div className="list">
            {pendingOffers.length === 0 ? (
              <p className="muted">No pending agency offers.</p>
            ) : null}
            {pendingOffers.map(({ request, offer }) => (
              <div className="item stack" key={String(request._id)}>
                <div className="row">
                  <StatusBadge status={offer.status} />
                  <span className="muted">{offer.distanceKm} km</span>
                </div>
                <Link href={`/agency/offers/${request._id}`}>{request.serviceDetails}</Link>
                <JobMap
                  address={request.address}
                  latitude={request.latitude}
                  longitude={request.longitude}
                />
                {request.scheduleStart && request.scheduleEnd ? (
                  <div className="muted">
                    Window: {formatScheduleRange(request.scheduleStart, request.scheduleEnd)}
                  </div>
                ) : null}
                {request.pay ? (
                  <div className="muted">Company pay: {formatPaySummary(request.pay)}</div>
                ) : null}
                <div className="row">
                  <Link href={`/agency/offers/${request._id}`}>View details</Link>
                  <button type="button" onClick={() => expressInterest(request._id)}>
                    Express interest
                  </button>
                  {String(request.selectedAgencyId) === String(agencyId) ? (
                    <button type="button" onClick={() => acceptJob(request._id)}>
                      Accept / lock job
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0 }}>Staff</h2>
            <span>
              <Link href="/agency/staff">View staff</Link>
              {' · '}
              <Link href="/agency/staff/bulk">add many staff</Link>
            </span>
          </div>
          <form className="stack" onSubmit={createStaff}>
            <label>
              Name
              <input
                required
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
              />
            </label>
            <label>
              Email
              <input
                required
                type="email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
              />
            </label>
            <label>
              Temp password
              <input
                required
                type="password"
                minLength={8}
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
              />
            </label>
            <button type="submit">Create staff</button>
          </form>
        </div>
      </div>

      <div className="card stack" style={{ marginTop: 16 }}>
        <h2>Assigned jobs</h2>
        <FilterBar
          query={jobQuery}
          onQuery={setJobQuery}
          placeholder="Search job name or address"
          count={visibleJobs.length}
          total={jobs.length}
          active={Boolean(jobQuery.trim() || jobStage !== 'any')}
          onClear={() => {
            setJobQuery('');
            setJobStage('any');
          }}
        >
          <select aria-label="Job stage" value={jobStage} onChange={(event) => setJobStage(event.target.value)}>
            <option value="any">Any stage</option>
            <option value="working">Still working</option>
            <option value="finished">Finished</option>
          </select>
        </FilterBar>
        <form className="stack" onSubmit={assignStaff} style={{ marginBottom: 12 }}>
          <h3>Assign staff to a job</h3>
          <label>
            Job
            <select
              required
              value={assignForm.requestId}
              onChange={(e) => setAssignForm({ ...assignForm, requestId: e.target.value })}
            >
              <option value="">Select…</option>
              {jobChoices.map((j) => (
                <option key={j._id} value={j._id}>
                  {j.serviceDetails} ({j.status})
                </option>
              ))}
            </select>
          </label>
          <label>
            Staff
            <select
              required
              value={assignForm.staffUserId}
              onChange={(e) => setAssignForm({ ...assignForm, staffUserId: e.target.value })}
            >
              <option value="">Select…</option>
              {staff.map((s) => (
                <option key={String(s.user?._id)} value={s.user?._id}>
                  {s.user?.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Hours for this person
            <input
              required
              type="number"
              step="0.25"
              min="0.25"
              value={assignForm.allocatedHours}
              onChange={(e) =>
                setAssignForm({ ...assignForm, allocatedHours: e.target.value })
              }
            />
          </label>
          <p className="muted">1 day is 8 hours. This cannot be more than the hours still free on the job.</p>
          <label>
            Staff pay £/hr
            <input
              required
              type="number"
              step="0.01"
              min={MINIMUM_WAGE_PER_HOUR}
              value={assignForm.payRatePerHour}
              onChange={(e) =>
                setAssignForm({ ...assignForm, payRatePerHour: e.target.value })
              }
            />
          </label>
          <button type="submit">Assign</button>
        </form>
        <div className="list">
          {visibleJobs.length === 0 ? <p className="muted">No jobs match.</p> : null}
          {visibleJobs.map((r) => (
            <div className="item stack" key={r._id}>
              <StatusBadge status={r.status} />
              <div>{r.serviceDetails}</div>
              {r.assignments?.length ? (
                <div className="muted">
                  Crew:{' '}
                  {r.assignments
                    .map(
                      (a) =>
                        `${a.staffUserId?.name || a.staffUserId} (${a.confirmStatus})`
                    )
                    .join(', ')}
                </div>
              ) : (
                <div className="muted">No staff assigned yet</div>
              )}
              <div className="row">
                <Link href={`/agency/jobs/${r._id}/assign`}>Assign staff</Link>
                <Link href={`/agency/jobs/${r._id}`}>Swap staff</Link>
                {NEXT_STEP[r.status] ? (
                  <button type="button" onClick={() => progress(r._id, NEXT_STEP[r.status])}>
                    Mark {NEXT_STEP[r.status].replaceAll('_', ' ')}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
