import { Link, useParams } from "react-router-dom";
import { useApi } from "../hooks/useApi.js";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";
import Stars from "../components/Stars.jsx";

const LINK_LABELS = { github: "GitHub", linkedin: "LinkedIn", website: "Website" };

/** Group project: a public profile with the person's published projects and contributions. */
export default function ProfilePage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useApi(`/profiles/${id}`);

  if (loading && !data) return <div className="container section"><Loading label="Loading profile…" /></div>;
  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error.status === 404 ? { ...error, message: "This profile does not exist or is private." } : error} onRetry={error.status === 404 ? null : reload} />
        <p><Link to="/people">← All people</Link></p>
      </div>
    );
  }
  const p = data.data;
  const links = Object.entries(p.links).filter(([, url]) => url);

  return (
    <div className="container section profile-page">
      <p><Link to="/people">← All people</Link></p>
      <article className="detail-card">
        {p.isMe && !p.profilePublic && (
          <p className="moderation-banner" role="status">Only you can see this profile. <Link to="/profile">Make it public</Link> to appear in People search.</p>
        )}
        <div className="person-head">
          <span className="avatar avatar-lg" aria-hidden="true">{p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
          <div>
            <h1>{p.name}</h1>
            <p className="card-meta"><span className={`role-tag role-${p.role}`}>{p.role}</span> {p.headline}</p>
          </div>
        </div>
        {p.bio && <p className="detail-summary">{p.bio}</p>}
        {p.skills.length > 0 && (
          <ul className="tag-list" aria-label="Skills">
            {p.skills.map((s) => <li key={s} className="tag"><Link to={`/people?skill=${encodeURIComponent(s)}`}>{s}</Link></li>)}
          </ul>
        )}
        {links.length > 0 && (
          <p className="dlg-links">
            {links.map(([k, url]) => (
              <a key={k} href={url} target="_blank" rel="noopener noreferrer nofollow">{LINK_LABELS[k]} ↗</a>
            ))}
          </p>
        )}
        {p.isMe && <p><Link className="btn btn-small btn-ghost" to="/profile">Edit my profile</Link></p>}
        {p.role === "reviewer" && <p className="muted">Has written {p.reviewCount} review{p.reviewCount === 1 ? "" : "s"}.</p>}
      </article>

      <section className="detail-card" aria-labelledby="profileProjects">
        <h2 id="profileProjects" className="h3">Published projects ({p.projects.length})</h2>
        {p.projects.length === 0 ? (
          <EmptyState title="No published projects yet" />
        ) : (
          <ul className="profile-projects">
            {p.projects.map((pr) => (
              <li key={pr.id}>
                <div className="team-member-head">
                  <Link to={`/projects/${pr.id}`} className="member-name">{pr.title}</Link>
                  {pr.featured && <span className="chip chip-featured">★ Featured</span>}
                  {pr.isOwner && <span className="chip chip-mine">Owner</span>}
                </div>
                <p className="card-meta">{pr.category} · {pr.course} · {pr.semester}{pr.role ? ` · ${pr.role}` : ""}</p>
                <Stars value={pr.ratingAvg} count={pr.ratingCount} small />
                {pr.contribution && <p className="member-contribution">“{pr.contribution}”</p>}
                {pr.evidence && <a href={pr.evidence} target="_blank" rel="noopener noreferrer nofollow" className="evidence-link">Contribution evidence ↗</a>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
