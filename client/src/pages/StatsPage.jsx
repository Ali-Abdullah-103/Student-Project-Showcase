import { Link, useNavigate } from "react-router-dom";
import { useApi } from "../hooks/useApi.js";
import BarList from "../components/BarList.jsx";
import { Loading, ErrorState } from "../components/StatusBox.jsx";

/** Summary view backed by MongoDB aggregation pipelines (GET /api/stats). */
export default function StatsPage() {
  const { data, loading, error, reload } = useApi("/stats");
  const navigate = useNavigate();
  const go = (key) => (label) => navigate(`/?${new URLSearchParams({ [key]: label })}`);

  return (
    <section className="section" aria-labelledby="statsTitle">
      <div className="container">
        <h1 id="statsTitle" className="h2">Showcase statistics</h1>
        <p className="muted">Click a category, semester or technology to see those projects.</p>
        {loading && <Loading label="Calculating statistics…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && (() => {
          const s = data.data;
          return (
            <div className="stats-grid stats-grid-4">
              <article className="stat-card">
                <h2 className="h3">Projects by category</h2>
                <BarList items={s.byCategory} onSelect={go("category")} />
              </article>
              <article className="stat-card">
                <h2 className="h3">Most-used technologies</h2>
                <BarList items={s.topTags} onSelect={go("tag")} />
              </article>
              <article className="stat-card">
                <h2 className="h3">Projects by semester</h2>
                <BarList items={s.bySemester} onSelect={go("semester")} />
              </article>
              <article className="stat-card">
                <h2 className="h3">Highlights</h2>
                <dl className="highlight-list">
                  <dt>Featured projects</dt><dd>{s.totals.featured} of {s.totals.projects}</dd>
                  <dt>Average team size</dt><dd>{s.totals.avgTeamSize.toFixed(1)}</dd>
                  <dt>Total likes</dt><dd>{s.totals.likes}</dd>
                  <dt>Reviewer feedback</dt><dd>{s.totals.reviews} reviews</dd>
                  <dt>Most liked</dt><dd>{s.mostLiked ? <Link to={`/projects/${s.mostLiked.id}`}>{s.mostLiked.title} ({s.mostLiked.likes})</Link> : "—"}</dd>
                  <dt>Top rated</dt><dd>{s.topRated ? <Link to={`/projects/${s.topRated.id}`}>{s.topRated.title} (★ {s.topRated.ratingAvg.toFixed(1)})</Link> : "—"}</dd>
                </dl>
              </article>
            </div>
          );
        })()}
      </div>
    </section>
  );
}
