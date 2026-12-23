import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";

// Group project: team membership and contribution evidence on the project page.

/** Lets a confirmed member write their own role, contribution statement and evidence link. */
function ContributionForm({ project, member, onSaved, onCancel }) {
  const toast = useToast();
  const [values, setValues] = useState({ role: member.role, contribution: member.contribution, evidence: member.evidence });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setValues({ ...values, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (values.contribution.trim().length < 10) found.contribution = "Describe your contribution in at least 10 characters.";
    if (values.evidence.trim() && !/^https?:\/\/\S+\.\S+/.test(values.evidence.trim())) found.evidence = "Use a full https:// link.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const { data } = await api(`/projects/${project.id}/team/me`, { method: "PATCH", body: values });
      toast("Your contribution statement was saved.");
      onSaved(data);
    } catch (err) {
      setErrors(err.errors || { contribution: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contribution-form" onSubmit={submit} noValidate>
      <h3>Your contribution</h3>
      <div className="field">
        <label htmlFor="myRole">Role</label>
        <input type="text" id="myRole" maxLength={40} value={values.role} onChange={set("role")} />
        <span className="error" aria-live="polite">{errors.role}</span>
      </div>
      <div className="field">
        <label htmlFor="myContribution">What did you do? <abbr title="required">*</abbr></label>
        <textarea id="myContribution" rows={3} maxLength={300} value={values.contribution} onChange={set("contribution")}
          aria-invalid={errors.contribution ? "true" : undefined} aria-describedby="myContributionHelp myContributionErr" />
        <small id="myContributionHelp" className="help">{values.contribution.length}/300. Only you can change this statement.</small>
        <span className="error" id="myContributionErr" aria-live="polite">{errors.contribution}</span>
      </div>
      <div className="field">
        <label htmlFor="myEvidence">Evidence link</label>
        <input type="url" id="myEvidence" maxLength={200} value={values.evidence} onChange={set("evidence")}
          placeholder="https://github.com/…/commits?author=you" aria-invalid={errors.evidence ? "true" : undefined} aria-describedby="myEvidenceErr" />
        <span className="error" id="myEvidenceErr" aria-live="polite">{errors.evidence}</span>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-small" disabled={busy}>{busy ? "Saving…" : "Save contribution"}</button>
        <button type="button" className="btn btn-ghost btn-small" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

/** Banner for an account that has been invited to this team. */
export function InvitationBanner({ project, onAnswered }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!project.invitedMe) return null;

  async function answer(accept) {
    setBusy(true);
    try {
      const { data } = await api(`/projects/${project.id}/team/respond`, { method: "POST", body: { accept } });
      toast(accept ? `You joined the "${project.title}" team.` : "Invitation declined – you were removed from the team.");
      onAnswered(accept ? data : null);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="invite-banner" role="region" aria-label="Team invitation">
      <p><strong>{project.owner.name || "The owner"} added you to this team.</strong> Accept to confirm you worked on it: you will be able to edit the project and write your own contribution statement.</p>
      <div className="card-actions">
        <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => answer(true)}>Accept invitation</button>
        <button type="button" className="btn btn-danger btn-small" disabled={busy} onClick={() => answer(false)}>Decline</button>
      </div>
    </div>
  );
}

/** Team list with roles, contribution statements and evidence links. */
export default function TeamSection({ project, onChanged }) {
  const [editing, setEditing] = useState(false);
  const me = project.members.find((m) => m.isMe && m.status === "accepted");

  return (
    <section className="team-section" aria-labelledby="teamTitle">
      <h2 id="teamTitle" className="h3">Team and contributions</h2>
      <ul className="team-list">
        {project.members.map((m) => (
          <li key={m.name} className="team-member">
            <div className="team-member-head">
              {m.userId && m.profilePublic ? <Link to={`/people/${m.userId}`} className="member-name">{m.name}</Link> : <span className="member-name">{m.name}</span>}
              {m.role && <span className="muted">· {m.role}</span>}
              {m.status === "accepted" && m.userId && <span className="chip chip-member chip-member-accepted" title="This person confirmed they are on the team with their account">✔ Confirmed</span>}
              {m.status === "invited" && <span className="chip chip-member chip-member-invited">Invitation pending</span>}
            </div>
            {m.contribution ? <p className="member-contribution">{m.contribution}</p> : <p className="muted member-contribution">No contribution statement yet.</p>}
            {m.evidence && (
              <a href={m.evidence} target="_blank" rel="noopener noreferrer nofollow" className="evidence-link">
                Contribution evidence ↗<span className="sr-only"> for {m.name} (opens in a new tab)</span>
              </a>
            )}
          </li>
        ))}
      </ul>
      {me && !editing && (
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>
          {me.contribution ? "Edit my contribution" : "Add my contribution"}
        </button>
      )}
      {me && editing && (
        <ContributionForm project={project} member={me} onCancel={() => setEditing(false)}
          onSaved={(data) => { setEditing(false); onChanged(data); }} />
      )}
    </section>
  );
}
