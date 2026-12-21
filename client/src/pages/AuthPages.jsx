import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

function AuthField({ id, label, type = "text", value, onChange, error, help, autoComplete }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label} <abbr title="required">*</abbr></label>
      <input id={id} type={type} value={value} onChange={onChange} required autoComplete={autoComplete}
        aria-invalid={error ? "true" : undefined} aria-describedby={`${help ? `${id}Help ` : ""}${id}Err`} />
      {help && <small id={`${id}Help`} className="help">{help}</small>}
      <span className="error" id={`${id}Err`} aria-live="polite">{error}</span>
    </div>
  );
}

export function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const from = useLocation().state?.from || "/";
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const u = await login(form.email, form.password);
      toast(`Welcome back, ${u.name}.`);
      navigate(from, { replace: true });
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section auth-section" aria-labelledby="loginTitle">
      <div className="container auth-layout">
        <form className="submit-form auth-form" onSubmit={submit} noValidate>
          <h1 id="loginTitle" className="h2">Log in</h1>
          <AuthField id="loginEmail" label="Email" type="email" autoComplete="email" value={form.email} error={errors.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <AuthField id="loginPassword" label="Password" type="password" autoComplete="current-password" value={form.password} error={errors.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
          {message && <p className="form-status error-status" role="alert">{message}</p>}
          <p>New here? <Link to="/register">Create a student account</Link></p>
        </form>
        <aside className="rule-box demo-box" aria-labelledby="demoTitle">
          <h2 id="demoTitle" className="h3">Demo accounts (seed data)</h2>
          <dl className="highlight-list">
            <dt>Student</dt><dd>hamza@example.edu<br /><code>Student#2026</code></dd>
            <dt>Reviewer</dt><dd>reviewer@example.edu<br /><code>Review#2026</code></dd>
            <dt>Admin</dt><dd>admin@example.edu<br /><code>Admin#2026</code></dd>
          </dl>
          <p className="help">Local demo only. Remove this box before a public deployment.</p>
        </aside>
      </div>
    </section>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (form.name.trim().length < 3) found.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) found.email = "Enter a valid email address.";
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) found.password = "At least 8 characters with a letter and a number.";
    if (form.confirm !== form.password) found.confirm = "Passwords do not match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setMessage("");
    try {
      const u = await register({ name: form.name, email: form.email, password: form.password });
      toast(`Account created. Welcome, ${u.name}!`);
      navigate("/submit");
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section auth-section" aria-labelledby="registerTitle">
      <div className="container auth-layout">
        <form className="submit-form auth-form" onSubmit={submit} noValidate>
          <h1 id="registerTitle" className="h2">Create a student account</h1>
          <AuthField id="regName" label="Full name" autoComplete="name" value={form.name} onChange={set("name")} error={errors.name} />
          <AuthField id="regEmail" label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} />
          <AuthField id="regPassword" label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password}
            help="8–72 characters, including a letter and a number. Stored only as a bcrypt hash." />
          <AuthField id="regConfirm" label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} error={errors.confirm} />
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
          {message && <p className="form-status error-status" role="alert">{message}</p>}
          <p>Already registered? <Link to="/login">Log in</Link></p>
        </form>
        <aside className="rule-box" aria-labelledby="rolesTitle">
          <h2 id="rolesTitle" className="h3">Roles</h2>
          <ul>
            <li><strong>Student</strong> – submit projects and manage your own.</li>
            <li><strong>Reviewer</strong> – faculty and recruiters; rate and comment on projects.</li>
            <li><strong>Admin</strong> – moderates projects and reviews, and assigns roles.</li>
          </ul>
          <p className="help">New accounts start as students. An admin can make you a reviewer.</p>
        </aside>
      </div>
    </section>
  );
}
