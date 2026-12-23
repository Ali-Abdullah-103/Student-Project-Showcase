import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { Loading, ErrorState } from "../components/StatusBox.jsx";

const EMPTY = { headline: "", bio: "", skills: "", github: "", linkedin: "", website: "", profilePublic: false };

/** Group project: edit your own profile and choose whether it is public. */
export default function MyProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi("/profiles/me");
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    const p = data.data;
    setValues({ headline: p.headline, bio: p.bio, skills: p.skills.join(", "), ...p.links, profilePublic: p.profilePublic });
  }, [data]);

  const set = (k) => (e) => setValues({ ...values, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const field = (k) => ({ id: `pf-${k}`, value: values[k], onChange: set(k), "aria-invalid": errors[k] ? "true" : undefined, "aria-describedby": `pf-${k}Err` });
  const err = (k) => <span className="error" id={`pf-${k}Err`} aria-live="polite">{errors[k]}</span>;

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (values.profilePublic && values.headline.trim().length < 3) found.headline = "Add a short headline before making your profile public.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setMessage("");
    try {
      const body = {
        headline: values.headline,
        bio: values.bio,
        skills: values.skills.split(",").map((s) => s.trim()).filter(Boolean),
        links: { github: values.github, linkedin: values.linkedin, website: values.website },
        profilePublic: values.profilePublic
      };
      const res = await api("/profiles/me", { method: "PUT", body });
      setUser({ ...user, profilePublic: res.data.profilePublic });
      toast(res.data.profilePublic ? "Profile saved – it is public." : "Profile saved – it is private.");
    } catch (er) {
      setErrors(er.errors || {});
      setMessage(er.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section section-alt" aria-labelledby="myProfileTitle">
      <div className="container submit-layout">
        <div className="submit-intro">
          <h1 id="myProfileTitle" className="h2">My profile</h1>
          <p>Your profile lists your published projects and your own contribution statements.</p>
          <aside className="rule-box" aria-labelledby="privacyTitle">
            <h2 id="privacyTitle" className="h3">Privacy</h2>
            <ul>
              <li>Profiles are <strong>private by default</strong>. Only public profiles appear in People search.</li>
              <li>Your email address is never shown on your profile.</li>
              <li>Only approved (published) projects are listed.</li>
            </ul>
          </aside>
          {user && <p><Link to={`/people/${user.id}`}>View my profile page →</Link></p>}
        </div>
        {loading && !data && <Loading />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && (
          <form className="submit-form" onSubmit={submit} noValidate>
            <fieldset>
              <legend>About you</legend>
              <div className="field">
                <label htmlFor="pf-headline">Headline</label>
                <input type="text" maxLength={80} placeholder="e.g. Full-stack student developer" {...field("headline")} />
                {err("headline")}
              </div>
              <div className="field">
                <label htmlFor="pf-bio">Bio</label>
                <textarea rows={4} maxLength={500} {...field("bio")} />
                <small className="help">{values.bio.length}/500 characters.</small>
                {err("bio")}
              </div>
              <div className="field">
                <label htmlFor="pf-skills">Skills</label>
                <input type="text" placeholder="React, Python, UX research" {...field("skills")} />
                <small className="help">Comma-separated, up to 10. People can filter by skill.</small>
                {err("skills")}
              </div>
            </fieldset>
            <fieldset>
              <legend>Links</legend>
              <div className="field">
                <label htmlFor="pf-github">GitHub profile</label>
                <input type="url" placeholder="https://github.com/username" {...field("github")} />
                {err("github")}
              </div>
              <div className="field">
                <label htmlFor="pf-linkedin">LinkedIn</label>
                <input type="url" placeholder="https://www.linkedin.com/in/name" {...field("linkedin")} />
                {err("linkedin")}
              </div>
              <div className="field">
                <label htmlFor="pf-website">Website</label>
                <input type="url" placeholder="https://…" {...field("website")} />
                {err("website")}
              </div>
            </fieldset>
            <div className="field-check public-toggle">
              <input type="checkbox" id="pf-public" checked={values.profilePublic} onChange={set("profilePublic")} />
              <label htmlFor="pf-public">Make my profile public (listed in People search)</label>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
            </div>
            {message && <p className="form-status error-status" role="alert">{message}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
