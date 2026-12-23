import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useShortlistContext } from "../context/ShortlistContext.jsx";
import { Loading, ErrorState } from "../components/StatusBox.jsx";
import ReviewSection from "../components/ReviewSection.jsx";
import TeamSection, { InvitationBanner } from "../components/TeamSection.jsx";
import { StatusChip, StatusBanner, ModerationPanel, HistoryList, ReportForm } from "../components/Moderation.jsx";

const fmt = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function LinkOrNote({ url, label }) {
  return url ? <a href={url} target="_blank" rel="noopener noreferrer nofollow">{label} ↗</a> : <span className="muted">No {label.toLowerCase()} provided</span>;
}

export default function ProjectPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const shortlist = useShortlistContext();
  const { meta } = useMeta();
  const { data, loading, error, reload, setData } = useApi(`/projects/${id}`);
  const [reporting, setReporting] = useState(false);

  if (loading && !data) return <div className="container section"><Loading label="Loading project…" /></div>;
  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} onRetry={error.status === 404 || error.status === 400 ? null : reload} />
        <p><Link to="/">← Back to all projects</Link></p>
      </div>
    );
  }
  const p = data.data;
  const saved = shortlist.has(p.id);

  async function like() {
    if (!user) return navigate("/login", { state: { from: `/projects/${p.id}` } });
    try {
      const res = await api(`/projects/${p.id}/like`, { method: "POST" });
      setData((d) => ({ data: { ...res.data, reviews: d.data.reviews } }));
    } catch (err) {
      toast(err.message, "error");
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    try {
      await api(`/projects/${p.id}`, { method: "DELETE" });
      shortlist.remove(p.id);
      toast(`"${p.title}" was deleted.`);
      navigate("/");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  return (
    <div className="container section project-page">
      <p><Link to="/">← All projects</Link></p>
      <article className="detail-card">
        <div className="card-top">
          <span className="chip chip-cat">{p.category}</span>
          {p.featured && <span className="chip chip-featured">★ Featured</span>}
          {p.mine && <span className="chip chip-mine">Yours</span>}
          <StatusChip status={p.status} />
        </div>
        <h1>{p.title}</h1>
        <p className="card-meta">
          {p.course} · {p.semester} · submitted by {p.owner.name || "a student"} on {fmt(p.createdAt)}
        </p>
        <StatusBanner project={p} />
        <InvitationBanner project={p} onAnswered={(np) => (np ? setData((d) => ({ data: { ...np, reviews: d.data.reviews } })) : navigate("/invitations"))} />
        <p className="detail-summary">{p.summary}</p>

        <div className="detail-grid">
          <div>
            <h2 className="h3">Team</h2>
            <p>
              {p.members.length} member{p.members.length > 1 ? "s" : ""}
              {" · "}{p.members.filter((m) => m.status === "accepted" && m.userId).length} confirmed account(s)
            </p>
            <a href="#teamTitle">See contributions ↓</a>
          </div>
          <div>
            <h2 className="h3">Technologies</h2>
            <ul className="tag-list">{p.tags.map((t) => <li key={t} className="tag">{t}</li>)}</ul>
          </div>
          <div>
            <h2 className="h3">Links</h2>
            <p className="dlg-links"><LinkOrNote url={p.repo} label="Repository" /> <LinkOrNote url={p.demo} label="Live demo" /></p>
            <p className="muted">Contact: <a href={`mailto:${p.email}`}>{p.email}</a></p>
          </div>
        </div>

        <p className={p.featured ? "status ok" : "status"}>
          {p.featured ? "★ Featured – has a repository and a live demo." : "Not featured – needs both a repository and a live demo link."}
        </p>

        <div className="card-actions">
          {p.status === "approved" && (
            <button type="button" className={`btn btn-small ${p.likedByMe ? "btn-primary" : "btn-ghost"}`} aria-pressed={p.likedByMe} onClick={like}>
              ♥ {p.likes} {p.likedByMe ? "Liked" : "Like"}
            </button>
          )}
          <button type="button" className={`btn btn-small ${saved ? "btn-primary" : "btn-ghost"}`} aria-pressed={saved} onClick={() => shortlist.toggle(p.id)}>
            {saved ? "★ Saved" : "☆ Save to shortlist"}
          </button>
          {p.canEdit && <Link className="btn btn-small btn-ghost" to={`/projects/${p.id}/edit`}>{p.status === "rejected" ? "Edit and resubmit" : "Edit"}</Link>}
          {p.canDelete && <button type="button" className="btn btn-small btn-danger" onClick={remove}>Delete</button>}
          {user && !p.canEdit && p.status === "approved" && !reporting && (
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setReporting(true)}>⚑ Report</button>
          )}
        </div>
        {user?.role === "admin" && !p.mine && <p className="muted admin-note">You can edit this project because you are an admin (moderation).</p>}
        <TeamSection project={p} onChanged={(np) => setData((d) => ({ data: { ...np, reviews: d.data.reviews } }))} />
        {reporting && meta && <ReportForm projectId={p.id} reasons={meta.reportReasons} onDone={() => setReporting(false)} />}
      </article>

      {p.canModerate && (
        <div className="detail-card">
          <ModerationPanel project={p} onChanged={(np) => setData((d) => ({ data: { ...np, reviews: d.data.reviews } }))} />
        </div>
      )}
      {p.history && <div className="detail-card"><HistoryList history={p.history} /></div>}

      {p.status === "approved" && <ReviewSection project={p} reviews={p.reviews} onChange={reload} />}
    </div>
  );
}
