import { useState } from 'react';
import { Activity, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setSubmitting(true);
    setError('');
    try {
      await login('demo@loglens.dev', 'LogLens123!');
    } catch (err) {
      setError(
        err.message === 'Invalid email or password'
          ? 'Demo account not seeded yet. Run `npm run seed` in the project folder, or switch to Sign Up.'
          : err.message
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand" style={{ padding: 0, marginBottom: 20 }}>
          <div className="brand-mark">
            <Activity size={18} />
          </div>
          <div>
            <div className="brand-name" style={{ fontSize: 18 }}>
              LogLens
            </div>
            <div className="brand-sub">Real-Time Error Grouping, Alerts & Triage</div>
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab${mode === 'login' ? ' active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab${mode === 'register' ? ' active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Create Account
          </button>
        </div>

        {error ? (
          <div className="banner banner-error" style={{ marginBottom: 14 }}>
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'register' ? (
            <div className="field">
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                className="input"
                placeholder="Piyushaa Mahajan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              className="input"
              placeholder="engineer@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ marginTop: 4 }}
            disabled={submitting}
          >
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Workspace'}
            <ArrowRight size={14} />
          </button>
        </form>

        <div className="demo-box">
          <div style={{ fontWeight: 600, color: 'var(--accent)', display: 'flex', gap: 6, alignItems: 'center' }}>
            <Sparkles size={14} /> Instant Reviewer Demo
          </div>
          <div style={{ color: 'var(--text-secondary)' }}>
            Explore pre-seeded projects, grouped errors, releases, and triggered alert rules with
            one click (<span className="mono">demo@loglens.dev</span>).
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleDemoLogin}
            disabled={submitting}
          >
            Enter Demo Workspace
          </button>
        </div>
      </div>
    </div>
  );
}
