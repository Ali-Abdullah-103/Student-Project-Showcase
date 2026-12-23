import { useState } from "react";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";

// Group project: moderation UI pieces shared by the project page and the moderation queue.

const fmtDateTime = (d) =>
  new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const STATUS_TEXT = {
  pending: "Waiting for moderation",
  approved: "Published",
  rejected: "Changes requested",
  hidden: "Hidden by a moderator"
};

/** Small coloured label for a project's moderation status. */
export function StatusChip({ status }) {
  if (!status || status === "approved") return null;
  return <span className={`chip chip-status chip-${status}`}>{STATUS_TEXT[status]}</span>;
}

/** Explains the status to the team (and why, if a moderator left a note). */
export function StatusBanner({ project: p }) {
  if (p.status === "approved") return null;
  const text = {
    pending: "Only your team and moderators can see this project until a moderator approves it.",
    rejected: "A moderator asked for changes. Edit the project to resubmit it for moderation.",
    hidden: "This project was removed from public view. Contact a moderator after fixing the problem."
  }[p.status];
  return (
    <div className={`moderation-banner banner-${p.status}`} role="status">
      <strong>{STATUS_TEXT[p.status]}.</strong> {text}
      {p.moderationNote && <p className="banner-note">Moderator note: “{p.moderationNote}”</p>}
    </div>
  );
}

const DECISIONS = {
  pending: [["approved", "Approve"], ["rejected", "Request changes"]],
  approved: [["hidden", "Hide from public"], ["rejected", "Request changes"]],
  rejected: [["approved", "Approve"]],
  hidden: [["approved", "Restore (approve)"]]
};
const NEEDS_NOTE = ["rejected", "hidden"];

/** Moderator controls: approve / request changes / hide / restore, with a note for the team. */
export function ModerationPanel({ project, onChanged, compact = false }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const noteId = `modNote-${project.id}`;

  async function decide(status) {
    if (NEEDS_NOTE.includes(status) && note.trim().length < 10) {
      setError("Give the team a reason (at least 10 characters).");
      document.getElementById(noteId)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data } = await api(`/projects/${project.id}/status`, { method: "PATCH", body: { status, note } });
      setNote("");
      toast(`"${project.title}" is now ${data.status}.`);
      onChanged(data);
    } catch (err) {
      setError(err.errors?.note || err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`moderation-panel${compact ? " compact" : ""}`}>
      {!compact && <h2 className="h3">Moderation</h2>}
      <div className="field">
        <label htmlFor={noteId}>Note to the team {compact ? "" : "(required to request changes or hide)"}</label>
        <textarea id={noteId} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}
          aria-invalid={error ? "true" : undefined} aria-describedby={`${noteId}Err`} />
        <span className="error" id={`${noteId}Err`} aria-live="polite">{error}</span>
      </div>
      <div className="card-actions">
        {(DECISIONS[project.status] || []).map(([status, label]) => (
          <button key={status} type="button" disabled={busy}
            className={`btn btn-small ${status === "approved" ? "btn-primary" : "btn-danger"}`}
            onClick={() => decide(status)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Audit trail: who did what, and when. Shown to the team and moderators only. */
export function HistoryList({ history }) {
  if (!history?.length) return null;
  return (
    <section className="history" aria-labelledby="historyTitle">
      <h2 id="historyTitle" className="h3">History</h2>
      <ol className="history-list">
        {history.map((h, i) => (
          <li key={i}>
            <time dateTime={h.at}>{fmtDateTime(h.at)}</time>
            <span><strong>{h.action}</strong>{h.by ? ` by ${h.by}` : ""}{h.from && h.to ? ` (${h.from} → ${h.to})` : ""}</span>
            {h.note && <span className="muted">“{h.note}”</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Lets a logged-in user flag a published project for moderators. */
export function ReportForm({ projectId, reasons, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!reason) found.reason = "Choose a reason.";
    if (reason === "Other" && details.trim().length < 10) found.details = "Describe the problem (at least 10 characters).";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setMessage("");
    try {
      await api(`/projects/${projectId}/reports`, { method: "POST", body: { reason, details } });
      toast("Thanks – a moderator will look at your report.");
      onDone();
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="report-form" onSubmit={submit} noValidate>
      <h3>Report this project</h3>
      <div className="field">
        <label htmlFor="reportReason">Reason <abbr title="required">*</abbr></label>
        <select id="reportReason" value={reason} onChange={(e) => setReason(e.target.value)}
          aria-invalid={errors.reason ? "true" : undefined} aria-describedby="reportReasonErr">
          <option value="">Choose…</option>
          {reasons.map((r) => <option key={r}>{r}</option>)}
        </select>
        <span className="error" id="reportReasonErr" aria-live="polite">{errors.reason}</span>
      </div>
      <div className="field">
        <label htmlFor="reportDetails">Details</label>
        <textarea id="reportDetails" rows={2} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)}
          aria-invalid={errors.details ? "true" : undefined} aria-describedby="reportDetailsHelp reportDetailsErr" />
        <small id="reportDetailsHelp" className="help">Optional unless the reason is “Other”. Moderators see your name.</small>
        <span className="error" id="reportDetailsErr" aria-live="polite">{errors.details}</span>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-danger btn-small" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
        <button type="button" className="btn btn-ghost btn-small" onClick={onDone}>Cancel</button>
      </div>
      {message && <p className="form-status error-status" role="alert">{message}</p>}
    </form>
  );
}

export { fmtDateTime };
