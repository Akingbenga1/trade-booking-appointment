'use client';

import Link from 'next/link';

export default function PublicBar({ title, subtitle }) {
  return (
    <div className="topbar public-top">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p className="muted">{subtitle}</p> : null}
      </div>
      <div className="public-links">
        <Link href="/jobs">Job offers</Link>
        <Link href="/jobs/new">Add a job</Link>
        <Link href="/tools">Tools and equipment</Link>
        <Link href="/tools/new">Add a tool</Link>
        <Link href="/fees">Fees</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/refunds">Refunds</Link>
        <Link href="/insurance">Insurance</Link>
        <Link href="/login">Sign in</Link>
      </div>
    </div>
  );
}
