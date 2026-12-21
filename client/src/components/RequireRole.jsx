import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { Loading, ErrorState } from "./StatusBox.jsx";

/** Route guard for the UI. The API enforces the same rules independently. */
export default function RequireRole({ roles, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <div className="container section"><Loading label="Checking your session…" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container section">
        <ErrorState error={{ status: 403, message: `This page is for ${roles.join(" or ")} accounts. You are signed in as a ${user.role}.` }} />
      </div>
    );
  }
  return children;
}
