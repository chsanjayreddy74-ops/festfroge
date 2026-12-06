import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import { PageLoader } from './components/ui.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import EventsPage from './pages/EventsPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import MyRegistrationsPage from './pages/MyRegistrationsPage.jsx';
import OrganiserDashboardPage from './pages/OrganiserDashboardPage.jsx';
import ManageEventsPage from './pages/ManageEventsPage.jsx';
import ResultsAdminPage from './pages/ResultsAdminPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

/** Route guard: must be signed in, and (optionally) hold a specific role. */
function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}

/** Login / register pages bounce signed-in users to their own dashboard. */
function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader label="Checking your session…" />;
  // After logging in, return to the page that sent the visitor here (if any), else their own dashboard.
  const from = location.state && location.state.from;
  return user ? <Navigate to={from || homeFor(user)} replace /> : children;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return <Navigate to={user && user.role === 'organiser' ? '/organiser' : '/events'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />

        {/* Public */}
        <Route path="events" element={<EventsPage />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="register" element={<GuestOnly><RegisterPage /></GuestOnly>} />

        {/* Student dashboard */}
        <Route path="my" element={<RequireRole role="student"><MyRegistrationsPage /></RequireRole>} />

        {/* Organiser (admin) dashboard */}
        <Route path="organiser" element={<RequireRole role="organiser"><OrganiserDashboardPage /></RequireRole>} />
        <Route path="organiser/events" element={<RequireRole role="organiser"><ManageEventsPage /></RequireRole>} />
        <Route path="organiser/results" element={<RequireRole role="organiser"><ResultsAdminPage /></RequireRole>} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
