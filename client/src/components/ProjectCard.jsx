import { Link } from "react-router-dom";
import Stars from "./Stars.jsx";
import { StatusChip } from "./Moderation.jsx";

/** One project in the grid. Buttons are shown only when the action is allowed. */
export default function ProjectCard({ project: p, saved, onToggleSave, onLike, onDelete, canLike, busy }) {
  return (
    <li className={`project-card${p.featured ? " is-featured" : ""}`}>
      <article aria-labelledby={`t-${p.id}`}>
        <div className="card-top">
          <span className="chip chip-cat">{p.category}</span>
          {p.featured && <span className="chip chip-featured">★ Featured</span>}
          {p.mine && <span className="chip chip-mine">Yours</span>}
          <StatusChip status={p.status} />
        </div>
        <h3 className="card-title" id={`t-${p.id}`}>
          <Link to={`/projects/${p.id}`} className="link-btn">{p.title}</Link>
        </h3>
        <p className="card-meta">
          {p.course} · {p.semester} · {p.members.length} member{p.members.length > 1 ? "s" : ""}
        </p>
        <Stars value={p.ratingAvg} count={p.ratingCount} small />
        <p className="card-summary">{p.summary}</p>
        <ul className="tag-list" aria-label="Technologies">
          {p.tags.map((t) => <li key={t} className="tag">{t}</li>)}
        </ul>
        <div className="card-actions">
          {p.status === "approved" && <button
            type="button"
            className={`btn btn-small ${p.likedByMe ? "btn-primary" : "btn-ghost"}`}
            aria-pressed={p.likedByMe}
            aria-label={`${p.likedByMe ? "Unlike" : "Like"} ${p.title}, ${p.likes} likes`}
            title={canLike ? "" : "Log in to like projects"}
            disabled={busy}
            onClick={() => onLike(p)}
          >
            ♥ {p.likes}
          </button>}
          <button type="button" className={`btn btn-small ${saved ? "btn-primary" : "btn-ghost"}`} aria-pressed={saved} onClick={() => onToggleSave(p.id)}>
            {saved ? "★ Saved" : "☆ Save"}
          </button>
          <Link to={`/projects/${p.id}`} className="btn btn-small btn-ghost">Details</Link>
          {p.canEdit && <Link to={`/projects/${p.id}/edit`} className="btn btn-small btn-ghost" aria-label={`Edit ${p.title}`}>Edit</Link>}
          {p.canDelete && (
            <button type="button" className="btn btn-small btn-danger" aria-label={`Delete ${p.title}`} disabled={busy} onClick={() => onDelete(p)}>
              Delete
            </button>
          )}
        </div>
      </article>
    </li>
  );
}
