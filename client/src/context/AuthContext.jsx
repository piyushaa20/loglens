import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState('');
  const [streamConnected, setStreamConnected] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [liveTick, setLiveTick] = useState(0);

  const pushToast = useCallback((text, variant = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshProjects = useCallback(async () => {
    const res = await api.listProjects();
    setProjects(res.items);
    setActiveProjectId((prev) => {
      if (prev && res.items.some((p) => p._id === prev)) return prev;
      return '';
    });
    return res.items;
  }, []);

  useEffect(() => {
    async function bootstrap() {
      const token = getStoredToken();
      if (!token) {
        setAuthLoading(false);
        return;
      }
      try {
        const res = await api.getMe();
        setUser(res.user);
        await refreshProjects();
      } catch {
        setStoredToken('');
        setUser(null);
      } finally {
        setAuthLoading(false);
      }
    }
    bootstrap();
  }, [refreshProjects]);

  // Real-time Server-Sent Events (SSE) subscription when logged in
  useEffect(() => {
    if (!user) {
      setStreamConnected(false);
      return undefined;
    }
    const token = getStoredToken();
    if (!token) return undefined;

    const es = new EventSource(`/api/stream?token=${encodeURIComponent(token)}`);

    es.addEventListener('connected', () => {
      setStreamConnected(true);
    });

    es.addEventListener('ingest', (event) => {
      try {
        const data = JSON.parse(event.data);
        setLiveTick((t) => t + 1);
        if (data.reopened) {
          pushToast(`Regression reopened: ${data.issue.service} (${data.issue.title})`, 'alert');
        } else if (data.action === 'created') {
          pushToast(`New ${data.issue.severity} issue in ${data.issue.service}`, 'info');
        }
        refreshProjects().catch(() => {});
      } catch {
        // Ignore malformed SSE payload
      }
    });

    es.addEventListener('alert', (event) => {
      try {
        const data = JSON.parse(event.data);
        setLiveTick((t) => t + 1);
        pushToast(`Alert fired: ${data.alert.ruleName}`, 'alert');
        refreshProjects().catch(() => {});
      } catch {
        // Ignore
      }
    });

    es.onerror = () => {
      setStreamConnected(false);
    };

    return () => {
      es.close();
      setStreamConnected(false);
    };
  }, [user, pushToast, refreshProjects]);

  const login = async (email, password) => {
    const res = await api.login({ email, password });
    setStoredToken(res.token);
    setUser(res.user);
    await refreshProjects();
    return res;
  };

  const register = async (name, email, password) => {
    const res = await api.register({ name, email, password });
    setStoredToken(res.token);
    setUser(res.user);
    await refreshProjects();
    return res;
  };

  const logout = () => {
    setStoredToken('');
    setUser(null);
    setProjects([]);
    setActiveProjectId('');
    setStreamConnected(false);
  };

  const firingAlertsCount = projects.reduce(
    (sum, p) => sum + (p.stats?.firingAlerts || 0),
    0
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        projects,
        activeProjectId,
        setActiveProjectId,
        streamConnected,
        liveTick,
        firingAlertsCount,
        refreshProjects,
        login,
        register,
        logout,
        pushToast,
      }}
    >
      {children}
      {toasts.length > 0 ? (
        <div className="toast-stack">
          {toasts.map((t) => (
            <div key={t.id} className={`toast${t.variant === 'alert' ? ' alert' : ''}`}>
              {t.text}
            </div>
          ))}
        </div>
      ) : null}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
