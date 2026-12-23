import { useState } from "react";

const EMPTY = { title: "", category: "", semester: "", course: "", summary: "", tags: "", members: [], email: "", repo: "", demo: "" };
const NEW_MEMBER = { name: "", email: "", role: "", contribution: "", evidence: "", status: "new" };
const TEAM_MAX = 4;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const split = (v) => v.split(",").map((s) => s.trim()).filter(Boolean);
const NAME_RE = /^[\p{L}][\p{L} .'-]*$/u;

/** Client-side checks give instant feedback; the server repeats every check. */
export function checkField(name, values) {
  if (name === "members") return checkMembers(values.members);
  const v = values[name].trim();
  switch (name) {
    case "title":
      if (!v) return "Project title is required.";
      return v.length < 4 || v.length > 60 ? "Title must be 4–60 characters." : "";
    case "category":
      return v ? "" : "Choose a category.";
    case "semester":
      return v ? "" : "Choose a semester.";
    case "course":
      return /^[A-Za-z]{2,4}-?[0-9]{3}$/.test(v) ? "" : "Course code must look like CS344 or SE-312.";
    case "summary":
      return v.length < 20 || v.length > 240 ? "Summary must be 20–240 characters." : "";
    case "tags": {
      const t = split(v);
      if (t.length < 1 || t.length > 6) return `Use 1–6 comma-separated tags (you entered ${t.length}).`;
      return t.some((x) => x.length > 20) ? "Each tag must be 20 characters or fewer." : "";
    }
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Enter a valid email address, e.g. name@example.edu.";
    case "repo":
      return !v || /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/?$/.test(v) ? "" : "Use a GitHub link like https://github.com/user/repo";
    case "demo":
      return !v || /^https?:\/\/\S+\.\S+/.test(v) ? "" : "Enter a full URL starting with https://";
    default:
      return "";
  }
}

/** Team rows: 1–4 people, full names, optional invite email, optional evidence link. */
function checkMembers(rows) {
  const m = rows.filter((r) => r.name.trim() || r.email.trim());
  if (m.length < 1 || m.length > TEAM_MAX) return `Teams must have 1–${TEAM_MAX} members (you entered ${m.length}).`;
  if (m.some((r) => r.name.trim().length < 3 || !NAME_RE.test(r.name.trim()))) return "Give every member a full name (letters only).";
  if (new Set(m.map((r) => r.name.trim().toLowerCase())).size !== m.length) return "The same member is listed twice.";
  if (m.some((r) => r.email.trim() && !EMAIL_RE.test(r.email.trim()))) return "Check the invite emails.";
  if (m.some((r) => r.evidence.trim() && !/^https?:\/\/\S+\.\S+/.test(r.evidence.trim()))) return "Evidence links must start with https://";
  return "";
}

export function toFormValues(p, me) {
  if (!p) return { ...EMPTY, members: [{ ...NEW_MEMBER, name: me?.name || "", email: me?.email || "", status: "self" }] };
  return {
    ...EMPTY,
    ...p,
    tags: p.tags.join(", "),
    members: p.members.map((m) => ({ ...NEW_MEMBER, ...m, email: m.email || "" }))
  };
}

const MEMBER_STATUS = { accepted: "✔ Confirmed account", invited: "Invitation sent", listed: "Name only", self: "You", new: "New" };

/** Repeatable team rows. A confirmed member's own statement can only be changed by that member. */
function TeamEditor({ rows, onChange, error }) {
  const set = (i, key) => (e) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: e.target.value } : r)));
  const locked = (r) => r.status === "accepted" && !r.isMe;
  return (
    <div className="team-editor">
      <p className="help" id="teamHelp">
        1–{TEAM_MAX} people. Add a member’s email to invite their account: once they accept, they can edit the project and write their own contribution statement. Emails are never shown publicly.
      </p>
      <ol className="team-rows">
        {rows.map((r, i) => (
          <li key={i} className="team-row">
            <div className="team-row-head">
              <strong>Member {i + 1}</strong>
              <span className={`chip chip-member chip-member-${r.status}`}>{MEMBER_STATUS[r.status] || r.status}</span>
              {rows.length > 1 && (
                <button type="button" className="btn btn-small btn-ghost" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label={`Remove member ${i + 1}${r.name ? ` (${r.name})` : ""}`}>
                  Remove
                </button>
              )}
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor={`m-name-${i}`}>Full name <abbr title="required">*</abbr></label>
                <input type="text" id={`m-name-${i}`} value={r.name} maxLength={60} onChange={set(i, "name")} aria-describedby="teamHelp p-membersErr" />
              </div>
              <div className="field">
                <label htmlFor={`m-email-${i}`}>Invite email</label>
                <input type="email" id={`m-email-${i}`} value={r.email} maxLength={120} onChange={set(i, "email")} disabled={r.status === "accepted"}
                  placeholder="optional" autoComplete="off" />
              </div>
            </div>
            <div className="field">
              <label htmlFor={`m-role-${i}`}>Role in the team</label>
              <input type="text" id={`m-role-${i}`} value={r.role} maxLength={40} onChange={set(i, "role")} placeholder="e.g. Frontend, ML model, Testing" />
            </div>
            {locked(r) ? (
              <p className="help">Contribution statement is written by {r.name} (confirmed account){r.contribution ? `: “${r.contribution}”` : "."}</p>
            ) : (
              <div className="field-row">
                <div className="field">
                  <label htmlFor={`m-contrib-${i}`}>Contribution</label>
                  <textarea id={`m-contrib-${i}`} rows={2} value={r.contribution} maxLength={300} onChange={set(i, "contribution")} />
                </div>
                <div className="field">
                  <label htmlFor={`m-evidence-${i}`}>Evidence link</label>
                  <input type="url" id={`m-evidence-${i}`} value={r.evidence} maxLength={200} onChange={set(i, "evidence")} placeholder="https://github.com/…/commits?author=…" />
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      {rows.length < TEAM_MAX && (
        <button type="button" className="btn btn-small btn-ghost" onClick={() => onChange([...rows, { ...NEW_MEMBER }])}>+ Add member</button>
      )}
      <span className="error" id="p-membersErr" aria-live="polite">{error}</span>
    </div>
  );
}

function Field({ id, label, required, help, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} {required && <abbr title="required">*</abbr>}
      </label>
      {children}
      {help && <small id={`${id}Help`} className="help">{help}</small>}
      <span className="error" id={`${id}Err`} aria-live="polite">{error}</span>
    </div>
  );
}

export default function ProjectForm({ initial, meta, me, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(initial, me));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  const update = (name) => (e) => {
    const next = { ...values, [name]: e.target.value };
    setValues(next);
    if (errors[name]) setErrors((er) => ({ ...er, [name]: checkField(name, next) }));
  };
  const blur = (name) => () => setErrors((er) => ({ ...er, [name]: checkField(name, values) }));
  const a11y = (name, help) => ({
    id: `p-${name}`,
    name,
    value: values[name],
    onChange: update(name),
    onBlur: blur(name),
    "aria-invalid": errors[name] ? "true" : undefined,
    "aria-describedby": `${help ? `p-${name}Help ` : ""}p-${name}Err`
  });

  async function handleSubmit(e) {
    e.preventDefault();
    const found = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, checkField(k, values)]).filter(([, m]) => m));
    setErrors(found);
    if (Object.keys(found).length) {
      setStatus({ type: "error", text: `Please fix ${Object.keys(found).length} highlighted field(s).` });
      const first = Object.keys(found)[0];
      document.getElementById(first === "members" ? "m-name-0" : `p-${first}`)?.focus();
      return;
    }
    setSaving(true);
    setStatus({ type: "info", text: "Saving…" });
    try {
      const members = values.members
        .filter((r) => r.name.trim() || r.email.trim())
        .map(({ name, email, role, contribution, evidence }) => ({ name, email, role, contribution, evidence }));
      await onSubmit({ ...values, tags: split(values.tags), members });
    } catch (err) {
      // show server-side validation errors next to the matching fields
      setErrors(err.errors || {});
      setStatus({ type: "error", text: err.message });
      const first = Object.keys(err.errors || {})[0];
      if (first) document.getElementById(first === "members" ? "m-name-0" : `p-${first}`)?.focus();
    } finally {
      setSaving(false);
    }
  }

  const featured = values.repo.trim() && values.demo.trim();

  return (
    <form className="submit-form" noValidate onSubmit={handleSubmit}>
      <fieldset>
        <legend>Project details</legend>
        <Field id="p-title" label="Project title" required help="4–60 characters. Must be unique within the semester." error={errors.title}>
          <input type="text" required minLength={4} maxLength={60} {...a11y("title", true)} />
        </Field>
        <div className="field-row">
          <Field id="p-category" label="Category" required error={errors.category}>
            <select required {...a11y("category")}>
              <option value="">Choose…</option>
              {meta.categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field id="p-semester" label="Semester" required error={errors.semester}>
            <select required {...a11y("semester")}>
              <option value="">Choose…</option>
              {meta.semesters.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>
        <Field id="p-course" label="Course code" required help="2–4 letters followed by 3 digits, e.g. CS344." error={errors.course}>
          <input type="text" required placeholder="e.g. CS344" {...a11y("course", true)} />
        </Field>
        <Field id="p-summary" label="Short summary" required help={`${values.summary.length}/240 characters, minimum 20.`} error={errors.summary}>
          <textarea rows={3} required maxLength={240} {...a11y("summary", true)} />
        </Field>
        <Field id="p-tags" label="Technologies" required help="Comma-separated, 1–6 tags." error={errors.tags}>
          <input type="text" required placeholder="React, Express, MongoDB" {...a11y("tags", true)} />
        </Field>
      </fieldset>

      <fieldset>
        <legend>Team</legend>
        <TeamEditor rows={values.members} error={errors.members}
          onChange={(rows) => {
            const next = { ...values, members: rows };
            setValues(next);
            if (errors.members) setErrors((er) => ({ ...er, members: checkField("members", next) }));
          }} />
        <Field id="p-email" label="Project contact email" required error={errors.email}>
          <input type="email" required autoComplete="email" {...a11y("email")} />
        </Field>
      </fieldset>

      <fieldset>
        <legend>Links</legend>
        <Field id="p-repo" label="GitHub repository" error={errors.repo}>
          <input type="url" placeholder="https://github.com/user/repo" {...a11y("repo")} />
        </Field>
        <Field id="p-demo" label="Live demo URL" error={errors.demo}>
          <input type="url" placeholder="https://…" {...a11y("demo")} />
        </Field>
        <p className={`featured-preview${featured ? " ok" : ""}`} aria-live="polite">
          {featured ? "✔ This project will be Featured." : "Add both links to qualify as Featured."}
        </p>
      </fieldset>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
      {status && (
        <p className={`form-status ${status.type === "error" ? "error-status" : status.type === "ok" ? "ok-status" : ""}`} role="status" aria-live="polite">
          {status.text}
        </p>
      )}
    </form>
  );
}
