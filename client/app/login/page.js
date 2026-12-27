'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, clearSession, getStoredUser, setSession } from '../../lib/api';
import SiteFooter from '../../components/SiteFooter';

const ROLE_HOME = {
  client: '/client',
  business: '/client',
  cleaner: '/cleaner',
  admin: '/admin',
  cleaning_agency: '/agency',
  agency_staff: '/cleaner',
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const user = getStoredUser();
    if (user?.mustSetPassword) {
      router.replace('/auth/set-password');
      return;
    }
    if (user?.role && ROLE_HOME[user.role]) {
      router.replace(ROLE_HOME[user.role]);
    }
  }, [router]);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setSession(data.token, data.user);
      if (data.user.mustSetPassword) {
        router.push('/auth/set-password');
      } else {
        router.push(ROLE_HOME[data.user.role] || '/');
      }
    } catch (err) {
      clearSession();
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="stack" style={{ width: 'min(420px, 100%)' }}>
        <div className="card login-card stack">
          <div>
            <h1>Sign in</h1>
            <p className="muted">Use the email and password for your business or agency account.</p>
          </div>
          <form className="stack" onSubmit={onSubmit}>
            <label>
              Email
              <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            {error ? <div className="error">{error}</div> : null}
            <button disabled={loading} type="submit">
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <p className="muted">
            New business? <Link href="/register/business">Register your business</Link>
            {' · '}
            <Link href="/register/agency">Register a cleaning agency</Link>
          </p>
          <p className="muted">
            <Link href="/">Back to the home page</Link>
          </p>
        </div>
        <SiteFooter />
      </div>
    </div>
  );
}
