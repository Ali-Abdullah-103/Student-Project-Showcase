import { Link } from "react-router-dom";
import { useApi } from "../hooks/useApi.js";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";

/** Group project: team invitations waiting for the logged-in user. */
export default function InvitationsPage() {
  const { data, loading, error, reload } = useApi("/invitations");
  return (
    <section className="section" aria-labelledby="invTitle">
      <div className="container">
        <h1 id="invTitle" className="h2">Team invitations</h1>
        <p className="muted">A project owner added you to their team. Open the project to accept or decline. Accepting confirms you worked on it and lets you write your own contribution statement.</p>
        {loading && <Loading label="Loading invitations…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && (data.data.length === 0 ? (
          <EmptyState title="No invitations">When someone adds your email to their team, it appears here.</EmptyState>
        ) : (
          <ol className="queue-list">
            {data.data.map((i) => (
              <li key={i.project.id} className="queue-item">
                <div>
                  <Link to={`/projects/${i.project.id}`} className="queue-title">{i.project.title}</Link>
                  <p className="card-meta">{i.project.course} · {i.project.semester} · invited by {i.invitedBy}{i.role ? ` as ${i.role}` : ""}</p>
                </div>
                <span />
                <Link to={`/projects/${i.project.id}`} className="btn btn-small btn-primary">Review invitation</Link>
              </li>
            ))}
          </ol>
        ))}
      </div>
    </section>
  );
}
