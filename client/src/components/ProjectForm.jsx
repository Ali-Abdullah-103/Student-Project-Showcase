import { useState } from "react";

const EMPTY = { title: "", category: "", semester: "", course: "", summary: "", tags: "", members: "", email: "", repo: "", demo: "" };

const split = (v) => v.split(",").map((s) => s.trim()).filter(Boolean);
const NAME_RE = /^[\p{L}][\p{L} .'-]*$/u;

/** Client-side checks give instant feedback; the server repeats every check. */
export function checkField(name, values) {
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
    case "members": {
      const m = split(v);
      if (m.length < 1 || m.length > 4) return `Teams must have 1–4 members (you entered ${m.length}).`;
      if (m.some((n) => n.length < 3 || !NAME_RE.test(n))) return "Use full names with letters only, separated by commas.";
      if (new Set(m.map((n) => n.toLowerCase())).size !== m.length) return "The same member is listed twice.";
      return "";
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

export function toFormValues(p) {
  if (!p) return EMPTY;
  return { ...EMPTY, ...p, tags: p.tags.join(", "), members: p.members.join(", ") };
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

export default function ProjectForm({ initial, meta, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(initial));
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
      document.getElementById(`p-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    setStatus({ type: "info", text: "Saving…" });
    try {
      await onSubmit({ ...values, tags: split(values.tags), members: split(values.members) });
    } catch (err) {
      // show server-side validation errors next to the matching fields
      setErrors(err.errors || {});
      setStatus({ type: "error", text: err.message });
      const first = Object.keys(err.errors || {})[0];
      if (first) document.getElementById(`p-${first}`)?.focus();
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
        <Field id="p-members" label="Team members" required help="Comma-separated full names, 1–4 people." error={errors.members}>
          <input type="text" required placeholder="Ayesha Khan, Bilal Ahmed" {...a11y("members", true)} />
        </Field>
        <Field id="p-email" label="Contact email" required error={errors.email}>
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
