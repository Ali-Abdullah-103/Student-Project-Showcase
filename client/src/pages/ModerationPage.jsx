import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useToast } from "../context/ToastContext.jsx";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";
import { ModerationPanel, fmtDateTime } from "../components/Moderation.jsx";

/** One open content report with resolve / dismiss controls. */
function ReportItem({ report: r, onClosed }) {
  const toast = useToast();
  const [resolution, setResolution] = useState("");
  const [hide, setHide] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fieldId = `res-${r.id}`;

  async function close(status) {
    if (resolution.trim().length < 5) {
      setError("Add a short note (at least 5 characters).");
      document.getElementById(fieldId)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await api(`/moderation/reports/${r.id}`, {
        method: "PATCH",
        body: { status, resolution, hideProject: status === "resolved" && hide }
      });
      toast(`Report ${status}${res.projectHidden ? " and the project was hidden" : ""}.`);
      onClosed();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="queue-item mod-item">
      <div>
        <Link to={`/projects/${r.project.id}`} className="queue-title">{r.project.title || "Deleted project"}</Link>
        <p className="card-meta">
          <strong>{r.reason}</strong> · reported by {r.reporter.name} · {fmtDateTime(r.createdAt)}
        </p>
        {r.details && <p className="report-details">“{r.details}”</p>}
      </div>
      <div className="mod-actions">
        <div className="field">
          <label htmlFor={fieldId}>Resolution note</label>
          <input type="text" id={fieldId} maxLength={300} value={resolution} onChange={(e) => setResolution(e.target.value)}
            aria-invalid={error ? "true" : undefined} aria-describedby={`${fieldId}Err`} />
          <span className="error" id={`${fieldId}Err`} aria-live="polite">{error}</span>
        </div>
        {r.project.status === "approved" && (
          <div className="field-check">
            <input type="checkbox" id={`hide-${r.id}`} checked={hide} onChange={(e) => setHide(e.target.checked)} />
            <label htmlFor={`hide-${r.id}`}>Hide the project when resolving</label>
          </div>
        )}
        <div className="card-actions">
          <button type="button" className="btn btn-small btn-primary" disabled={busy} onClick={() => close("resolved")}>Resolve</button>
          <button type="button" className="btn btn-small btn-ghost" disabled={busy} onClick={() => close("dismissed")}>Dismiss</button>
        </div>
      </div>
    </li>
  );
}

/** Moderators and admins: pending submissions and open reports. */
export default function ModerationPage() {
  const { data, loading, error, reload } = useApi("/moderation/queue");
  const q = data?.data;

  return (
    <section className="section" aria-labelledby="modTitle">
      <div className="container">
        <h1 id="modTitle" className="h2">Moderation</h1>
        <p className="muted">New submissions stay private until approved. Requests for changes and hidden projects need a note for the team; every decision is kept in the project’s history.</p>
        {loading && !q && <Loading label="Loading the moderation queue…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {q && (
          <>
            <dl className="mod-counts" aria-label="Projects by status">
              <div><dt>Pending</dt><dd>{q.counts.pending}</dd></div>
              <div><dt>Published</dt><dd>{q.counts.approved}</dd></div>
              <div><dt>Changes requested</dt><dd>{q.counts.rejected}</dd></div>
              <div><dt>Hidden</dt><dd>{q.counts.hidden}</dd></div>
              <div><dt>Open reports</dt><dd>{q.counts.openReports}</dd></div>
            </dl>

            <h2 className="h3">Submissions waiting for review ({q.pending.length})</h2>
            {q.pending.length === 0 ? (
              <EmptyState title="No pending submissions">New student projects will appear here, oldest first.</EmptyState>
            ) : (
              <ol className="queue-list">
                {q.pending.map((p) => (
                  <li key={p.id} className="queue-item mod-item">
                    <div>
                      <Link to={`/projects/${p.id}`} className="queue-title">{p.title}</Link>
                      <p className="card-meta">{p.category} · {p.course} · {p.semester} · by {p.owner.name} · {fmtDateTime(p.createdAt)}</p>
                      <p className="report-details">{p.summary}</p>
                    </div>
                    <ModerationPanel project={p} compact onChanged={reload} />
                  </li>
                ))}
              </ol>
            )}

            <h2 className="h3 mod-heading">Open reports ({q.reports.length})</h2>
            {q.reports.length === 0 ? (
              <EmptyState title="No open reports">Reports from users about published projects appear here.</EmptyState>
            ) : (
              <ol className="queue-list">
                {q.reports.map((r) => <ReportItem key={r.id} report={r} onClosed={reload} />)}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  );
}
