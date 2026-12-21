import { Link } from "react-router-dom";
import { useApi } from "../hooks/useApi.js";
import { useShortlistContext } from "../context/ShortlistContext.jsx";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";
import Stars from "../components/Stars.jsx";

export default function ShortlistPage() {
  const { ids, remove } = useShortlistContext();
  const { data, loading, error, reload } = useApi("/projects?sort=title", { skip: ids.length === 0 });
  const items = (data?.data || []).filter((p) => ids.includes(p.id));

  return (
    <section className="section section-alt" aria-labelledby="shortlistTitle">
      <div className="container">
        <h1 id="shortlistTitle" className="h2">Your shortlist</h1>
        <p>Save projects to review later (for example, as a reviewer or recruiter). The shortlist is a non-sensitive preference kept in this browser only (localStorage).</p>
        {ids.length === 0 && (
          <EmptyState title="Nothing saved yet" action={<Link className="btn btn-primary btn-small" to="/">Browse projects</Link>}>
            Use ☆ Save on any project card.
          </EmptyState>
        )}
        {ids.length > 0 && loading && <Loading />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {ids.length > 0 && data && (
          <ul className="shortlist">
            {items.map((p) => (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="link-btn">{p.title}</Link>
                <span className="muted">– {p.category}, {p.semester}</span>
                <Stars value={p.ratingAvg} count={p.ratingCount} small />
                <button type="button" className="btn btn-small btn-ghost" aria-label={`Remove ${p.title} from shortlist`} onClick={() => remove(p.id)}>Remove</button>
              </li>
            ))}
            {items.length < ids.length && <li className="muted">{ids.length - items.length} saved project(s) no longer exist.</li>}
          </ul>
        )}
      </div>
    </section>
  );
}
