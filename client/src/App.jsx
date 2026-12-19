import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { Sidebar } from './components/Sidebar.jsx';
import { CommandPalette } from './components/CommandPalette.jsx';
import { LoadingState } from './components/States.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { IssuesPage } from './pages/IssuesPage.jsx';
import { IssueDetailPage } from './pages/IssueDetailPage.jsx';
import { ReleasesPage } from './pages/ReleasesPage.jsx';
import { AlertsPage } from './pages/AlertsPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { IngestPage } from './pages/IngestPage.jsx';

export default function App() {
  const { user, authLoading } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (authLoading) {
    return (
      <div className="auth-page">
        <LoadingState label="Initializing LogLens workspace..." />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="app-shell">
      <Sidebar onOpenPalette={() => setPaletteOpen(true)} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/issues" element={<IssuesPage />} />
          <Route path="/issues/:id" element={<IssueDetailPage />} />
          <Route path="/releases" element={<ReleasesPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/ingest" element={<IngestPage />} />
        </Routes>
      </main>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
