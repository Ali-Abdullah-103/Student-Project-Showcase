import { Link } from "react-router-dom";
import { useApi } from "../hooks/useApi.js";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";
import Stars from "../components/Stars.jsx";

/** Reviewer to-do list: projects this reviewer has not rated yet, least-reviewed first. */
export default function ReviewQueuePage() {
  const { data, loading, error, reload } = useApi("/reviews/queue");
  return (
    <section className="section" aria-labelledby="queueTitle">
      <div className="container">
        <h1 id="queueTitle" className="h2">Review queue</h1>
        {loading && <Loading label="Loading your queue…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && (
          <>
            <p className="muted">You have reviewed {data.reviewedCount} project(s). {data.data.length} still need your feedback (least-reviewed first).</p>
            {data.data.length === 0 ? (
              <EmptyState title="All caught up">You have reviewed every project you can review.</EmptyState>
            ) : (
              <ol className="queue-list">
                {data.data.map((p) => (
                  <li key={p.id} className="queue-item">
                    <div>
                      <Link to={`/projects/${p.id}`} className="queue-title">{p.title}</Link>
                      <p className="card-meta">{p.category} · {p.course} · {p.semester} · by {p.owner.name}</p>
                    </div>
                    <Stars value={p.ratingAvg} count={p.ratingCount} small />
                    <Link to={`/projects/${p.id}#reviewsTitle`} className="btn btn-small btn-primary">Review</Link>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  );
}
