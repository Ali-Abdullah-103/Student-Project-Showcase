import { useEffect, useRef } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import { useToast } from "./context/ToastContext.jsx";
import Header from "./components/Header.jsx";
import RequireRole from "./components/RequireRole.jsx";
import BrowsePage from "./pages/BrowsePage.jsx";
import ProjectPage from "./pages/ProjectPage.jsx";
import SubmitPage from "./pages/SubmitPage.jsx";
import EditPage from "./pages/EditPage.jsx";
import StatsPage from "./pages/StatsPage.jsx";
import ShortlistPage from "./pages/ShortlistPage.jsx";
import ReviewQueuePage from "./pages/ReviewQueuePage.jsx";
import AdminUsersPage from "./pages/AdminUsersPage.jsx";
import ModerationPage from "./pages/ModerationPage.jsx";
import InvitationsPage from "./pages/InvitationsPage.jsx";
import PeoplePage from "./pages/PeoplePage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import MyProfilePage from "./pages/MyProfilePage.jsx";
import { LoginPage, RegisterPage } from "./pages/AuthPages.jsx";
import { EmptyState } from "./components/StatusBox.jsx";
import LogoMark from "./components/Logo.jsx";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

/** Tells the user when their login ended on its own (expired or signed out elsewhere). */
function SessionNotice() {
  const { expiredAt } = useAuth();
  const toast = useToast();
  const shown = useRef(0);
  useEffect(() => {
    if (expiredAt && expiredAt !== shown.current) {
      shown.current = expiredAt;
      toast("Your session has expired. Please log in again.", "error");
    }
  }, [expiredAt, toast]);
  return null;
}

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <Header />
      <ScrollToTop />
      <SessionNotice />
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<BrowsePage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route path="/projects/:id/edit" element={<RequireRole><EditPage /></RequireRole>} />
          <Route path="/submit" element={<RequireRole roles={["student", "admin"]}><SubmitPage /></RequireRole>} />
          <Route path="/review-queue" element={<RequireRole roles={["reviewer", "admin"]}><ReviewQueuePage /></RequireRole>} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/people/:id" element={<ProfilePage />} />
          <Route path="/profile" element={<RequireRole><MyProfilePage /></RequireRole>} />
          <Route path="/invitations" element={<RequireRole><InvitationsPage /></RequireRole>} />
          <Route path="/moderation" element={<RequireRole roles={["moderator", "admin"]}><ModerationPage /></RequireRole>} />
          <Route path="/admin/users" element={<RequireRole roles={["admin"]}><AdminUsersPage /></RequireRole>} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/shortlist" element={<ShortlistPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<div className="container section"><EmptyState title="Page not found" action={<Link className="btn btn-primary btn-small" to="/">Go to projects</Link>} /></div>} />
        </Routes>
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <span className="footer-brand"><LogoMark size={28} onDark /> Student Project Showcase</span>
          <p>CS344 Web Engineering · Group Project (React + Express + MongoDB). Sample data is fictional.</p>
        </div>
      </footer>
    </>
  );
}
