'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '../../../lib/api';
import { StatusBadge, TopBar, useRequireRole } from '../../../components/ui';
import ContractDocuments from '../../../components/ContractDocuments';

export default function AgencyContractsPage() {
  const router = useRouter();
  const user = useRequireRole('cleaning_agency');
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.mustSetPassword) router.replace('/auth/set-password');
  }, [user, router]);

  useEffect(() => {
    if (!user || user.mustSetPassword) return;
    api('/api/contracts')
      .then(setJobs)
      .catch((err) => setError(err.message));
  }, [user]);

  if (!user || user.mustSetPassword) return null;

  return (
    <div className="shell">
      <TopBar title="Contracts" />
      <p className="muted">
        <Link href="/agency">Back to agency home</Link>
      </p>
      {error ? <div className="error">{error}</div> : null}
      {jobs.length === 0 ? (
        <div className="card">
          <p className="muted">No accepted jobs yet. Signed documents can be sent after you accept a job.</p>
        </div>
      ) : null}
      <div className="stack">
        {jobs.map((job) => (
          <div className="card stack" id={String(job.id)} key={String(job.id)}>
            <div className="row">
              <strong>{job.serviceDetails}</strong>
              <StatusBadge status={job.status} />
            </div>
            <div className="muted">
              {job.businessName} · {job.address}
            </div>
            <ContractDocuments requestId={job.id} />
          </div>
        ))}
      </div>
    </div>
  );
}
