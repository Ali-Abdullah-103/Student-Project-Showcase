import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toQuery } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";

/** Group project: search public student and reviewer profiles by name, headline or skill. */
export default function PeoplePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const filters = { q: params.get("q") || "", skill: params.get("skill") || "", role: params.get("role") || "" };
  const [q, setQ] = useState(filters.q);
  const set = (patch) => setParams(new URLSearchParams(toQuery({ ...filters, ...patch })), { replace: true });

  // debounce typing so each keystroke does not call the API
  useEffect(() => setQ(filters.q), [filters.q]);
  useEffect(() => {
    if (q === filters.q) return undefined;
    const t = setTimeout(() => set({ q }), 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, loading, error, reload } = useApi(`/profiles${toQuery(filters)}`);
  const people = data?.data || [];

  return (
    <section className="section" aria-labelledby="peopleTitle">
      <div className="container">
        <h1 id="peopleTitle" className="h2">People</h1>
        <p className="muted">
          Public profiles of students and reviewers, with their published projects. Profiles are private until their owner makes them public; emails are never shown.
          {user && <> <Link to="/profile">Edit your profile</Link>.</>}
        </p>
        <form className="filters people-filters" role="search" aria-label="Search people" onSubmit={(e) => e.preventDefault()}>
          <div className="field field-search">
            <label htmlFor="peopleSearch">Search</label>
            <input type="search" id="peopleSearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, headline or skill…" maxLength={100} autoComplete="off" />
          </div>
          <div className="field">
            <label htmlFor="peopleRole">Role</label>
            <select id="peopleRole" value={filters.role} onChange={(e) => set({ role: e.target.value })}>
              <option value="">Everyone</option>
              <option value="student">Students</option>
              <option value="reviewer">Reviewers</option>
            </select>
          </div>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setParams({}, { replace: true })}>Clear</button>
        </form>

        {data?.topSkills?.length > 0 && (
          <div className="tag-cloud" aria-label="Filter by skill">
            <span className="tag-cloud-label">Skills:</span>
            {data.topSkills.map((s) => {
              const active = filters.skill.toLowerCase() === s.label.toLowerCase();
              return (
                <button key={s.label} type="button" className={`tag-btn${active ? " active" : ""}`} aria-pressed={active}
                  onClick={() => set({ skill: active ? "" : s.label })}>
                  {s.label} ({s.count})
                </button>
              );
            })}
          </div>
        )}

        {loading && !data && <Loading label="Searching profiles…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && (
          <>
            <p className="result-count" aria-live="polite">{people.length} profile{people.length === 1 ? "" : "s"} found</p>
            {people.length === 0 ? (
              <EmptyState title="No profiles match">Try another name or skill.</EmptyState>
            ) : (
              <ul className="people-grid">
                {people.map((p) => (
                  <li key={p.id} className="person-card">
                    <article aria-labelledby={`person-${p.id}`}>
                      <div className="person-head">
                        <span className="avatar" aria-hidden="true">{p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                        <div>
                          <h2 className="h3" id={`person-${p.id}`}><Link to={`/people/${p.id}`}>{p.name}</Link></h2>
                          <p className="card-meta">{p.headline}</p>
                        </div>
                      </div>
                      <ul className="tag-list" aria-label="Skills">{p.skills.map((s) => <li key={s} className="tag">{s}</li>)}</ul>
                      <p className="card-meta">
                        <span className={`role-tag role-${p.role}`}>{p.role}</span>{" "}
                        {p.role === "student" ? `${p.projects} published project${p.projects === 1 ? "" : "s"}` : "Reviewer"}
                      </p>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
