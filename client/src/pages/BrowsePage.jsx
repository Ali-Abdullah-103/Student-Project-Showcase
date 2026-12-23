import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, toQuery } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useShortlistContext } from "../context/ShortlistContext.jsx";
import FilterBar from "../components/FilterBar.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";

const DEFAULTS = { q: "", category: "all", semester: "all", sort: "newest", featured: false, mine: false, tag: "" };

export default function BrowsePage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const shortlist = useShortlistContext();
  const { meta, error: metaError } = useMeta();
  const [params, setParams] = useSearchParams();
  const [busyId, setBusyId] = useState(null);

  // Filters live in the URL, so a filtered view can be bookmarked or shared.
  const filters = useMemo(
    () => ({
      q: params.get("q") || "",
      category: params.get("category") || "all",
      semester: params.get("semester") || "all",
      sort: params.get("sort") || "newest",
      featured: params.get("featured") === "true",
      mine: params.get("mine") === "true" && Boolean(user),
      tag: params.get("tag") || ""
    }),
    [params, user]
  );
  const setFilters = useCallback(
    (patch) => {
      const next = { ...filters, ...patch };
      const p = new URLSearchParams(toQuery({ ...next, sort: next.sort === "newest" ? "" : next.sort }));
      setParams(p, { replace: true });
    },
    [filters, setParams]
  );

  const list = useApi(`/projects${toQuery(filters)}`);
  const stats = useApi("/stats");
  const projects = list.data?.data || [];

  async function handleLike(p) {
    if (!user) {
      toast("Log in to like projects.", "error");
      navigate("/login", { state: { from: "/" } });
      return;
    }
    setBusyId(p.id);
    try {
      const { data } = await api(`/projects/${p.id}/like`, { method: "POST" });
      list.setData((d) => ({ ...d, data: d.data.map((x) => (x.id === p.id ? data : x)) }));
    } catch (err) {
      toast(`Could not like "${p.title}": ${err.message}`, "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(p) {
    if (!window.confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    setBusyId(p.id);
    try {
      await api(`/projects/${p.id}`, { method: "DELETE" });
      shortlist.remove(p.id);
      list.setData((d) => ({ ...d, data: d.data.filter((x) => x.id !== p.id), total: d.total - 1 }));
      stats.reload();
      toast(`"${p.title}" was deleted.`);
    } catch (err) {
      toast(`Could not delete: ${err.message}`, "error");
    } finally {
      setBusyId(null);
    }
  }

  const totals = stats.data?.data.totals;
  const topTags = stats.data?.data.topTags || [];

  return (
    <>
      <section className="hero" aria-labelledby="heroTitle">
        <div className="container hero-inner">
          <div>
            <h1 id="heroTitle">Discover what students are building</h1>
            <p className="lead">Students publish semester projects; faculty reviewers and recruiters find, rate and shortlist them by course, technology or keyword.</p>
            <div className="hero-actions">
              <a href="#browse" className="btn btn-primary">Browse projects</a>
              {!user && <Link to="/register" className="btn btn-ghost">Create a student account</Link>}
              {user && (user.role === "student" || user.role === "admin") && <Link to="/submit" className="btn btn-ghost">Submit your project</Link>}
              {user && user.role === "moderator" && <Link to="/moderation" className="btn btn-ghost">Open moderation queue</Link>}
              {user && user.role === "reviewer" && <Link to="/review-queue" className="btn btn-ghost">Open review queue</Link>}
            </div>
          </div>
          <dl className="hero-stats" aria-label="Showcase summary">
            <div><dt>Projects</dt><dd>{totals ? totals.projects : "–"}</dd></div>
            <div><dt>Students</dt><dd>{totals ? totals.students : "–"}</dd></div>
            <div><dt>Reviews</dt><dd>{totals ? totals.reviews : "–"}</dd></div>
          </dl>
        </div>
      </section>

      <section id="browse" className="section" aria-labelledby="browseTitle">
        <div className="container">
          <h2 id="browseTitle">Browse projects</h2>
          {metaError && <ErrorState error={metaError} onRetry={() => window.location.reload()} />}
          {meta && <FilterBar filters={filters} meta={meta} user={user} onChange={setFilters} onReset={() => setParams({}, { replace: true })} />}

          {topTags.length > 0 && (
            <div className="tag-cloud" aria-label="Filter by technology tag">
              <span className="tag-cloud-label">Quick tags:</span>
              {topTags.map((t) => {
                const active = filters.tag.toLowerCase() === t.label.toLowerCase();
                return (
                  <button key={t.label} type="button" className={`tag-btn${active ? " active" : ""}`} aria-pressed={active}
                    onClick={() => setFilters({ tag: active ? "" : t.label })}>
                    {t.label} ({t.count})
                  </button>
                );
              })}
            </div>
          )}

          {list.loading && <Loading label="Loading projects from the server…" />}
          {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
          {!list.loading && !list.error && (
            <>
              <p className="result-count" aria-live="polite">
                {projects.length === list.data.total ? `Showing all ${projects.length} projects` : `Showing ${projects.length} of ${list.data.total} projects`}
                {filters.mine && " (including ones still waiting for moderation)"}
              </p>
              {projects.length === 0 ? (
                <EmptyState
                  title={filters.mine ? "You haven't submitted any projects yet" : "No projects match your filters"}
                  action={<button type="button" className="btn btn-primary btn-small" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
                >
                  Try a different keyword, pick another category, or clear the filters.
                </EmptyState>
              ) : (
                <ul className="project-grid">
                  {projects.map((p) => (
                    <ProjectCard key={p.id} project={p} saved={shortlist.has(p.id)} onToggleSave={shortlist.toggle}
                      onLike={handleLike} onDelete={handleDelete} canLike={Boolean(user)} busy={busyId === p.id} />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
