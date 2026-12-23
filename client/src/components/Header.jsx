import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import LogoMark from "./Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useShortlistContext } from "../context/ShortlistContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

export default function Header() {
  const { user, logout } = useAuth();
  const { ids } = useShortlistContext();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [invites, setInvites] = useState(0);
  const { pathname } = useLocation();
  const close = () => setOpen(false);

  // Group project: number of open team invitations (refreshed when the page changes).
  useEffect(() => {
    if (!user) return setInvites(0);
    const ctrl = new AbortController();
    api("/invitations", { signal: ctrl.signal }).then((d) => setInvites(d.data.length)).catch(() => {});
    return () => ctrl.abort();
  }, [user, pathname]);

  async function handleLogout() {
    await logout();
    close();
    toast("You have been logged out.");
    navigate("/");
  }

  const canSubmit = user && (user.role === "student" || user.role === "admin");
  const canReview = user && (user.role === "reviewer" || user.role === "admin");
  const canModerate = user && (user.role === "moderator" || user.role === "admin");

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand" aria-label="Student Project Showcase home" onClick={close}>
          <LogoMark size={40} />
          <span className="brand-text">Student Project <span>Showcase</span></span>
        </Link>
        <button className="nav-toggle" aria-expanded={open} aria-controls="siteNav" onClick={() => setOpen(!open)}>
          <span className="sr-only">Toggle navigation</span>
          <span className="bar" aria-hidden="true" />
          <span className="bar" aria-hidden="true" />
          <span className="bar" aria-hidden="true" />
        </button>
        <nav id="siteNav" className={`site-nav${open ? " open" : ""}`} aria-label="Main navigation">
          <ul>
            <li><NavLink to="/" end onClick={close}>Browse</NavLink></li>
            {canSubmit && <li><NavLink to="/submit" onClick={close}>Submit</NavLink></li>}
            {canReview && <li><NavLink to="/review-queue" onClick={close}>Review queue</NavLink></li>}
            {canModerate && <li><NavLink to="/moderation" onClick={close}>Moderation</NavLink></li>}
            <li><NavLink to="/people" onClick={close}>People</NavLink></li>
            <li><NavLink to="/stats" onClick={close}>Stats</NavLink></li>
            <li>
              <NavLink to="/shortlist" onClick={close}>
                Shortlist <span className="badge" aria-label={`${ids.length} saved`}>{ids.length}</span>
              </NavLink>
            </li>
            {user && invites > 0 && (
              <li>
                <NavLink to="/invitations" onClick={close}>
                  Invitations <span className="badge" aria-label={`${invites} open`}>{invites}</span>
                </NavLink>
              </li>
            )}
            {user?.role === "admin" && <li><NavLink to="/admin/users" onClick={close}>Users</NavLink></li>}
            {user ? (
              <li className="nav-user">
                <Link to="/profile" className="user-pill" title={`${user.email} – edit my profile`} onClick={close}>
                  {user.name} <span className={`role-tag role-${user.role}`}>{user.role}</span>
                </Link>
                <button type="button" className="btn btn-ghost btn-small" onClick={handleLogout}>Log out</button>
              </li>
            ) : (
              <li className="nav-user">
                <NavLink to="/login" className="btn btn-primary btn-small nav-btn" onClick={close}>Log in</NavLink>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
