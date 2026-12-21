import { useEffect, useState } from "react";

/** Search + filter controls. The search box is debounced so typing doesn't flood the API. */
export default function FilterBar({ filters, onChange, meta, user, onReset }) {
  const [q, setQ] = useState(filters.q);

  useEffect(() => setQ(filters.q), [filters.q]);
  useEffect(() => {
    if (q === filters.q) return undefined;
    const t = setTimeout(() => onChange({ q }), 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key) => (e) => onChange({ [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  return (
    <form className="filters" role="search" aria-label="Filter projects" onSubmit={(e) => e.preventDefault()}>
      <div className="field field-search">
        <label htmlFor="searchInput">Search</label>
        <input type="search" id="searchInput" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, student, technology…" autoComplete="off" maxLength={100} />
      </div>
      <div className="field">
        <label htmlFor="categoryFilter">Category</label>
        <select id="categoryFilter" value={filters.category} onChange={set("category")}>
          <option value="all">All categories</option>
          {meta.categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="semesterFilter">Semester</label>
        <select id="semesterFilter" value={filters.semester} onChange={set("semester")}>
          <option value="all">All semesters</option>
          {meta.semesters.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="sortSelect">Sort by</label>
        <select id="sortSelect" value={filters.sort} onChange={set("sort")}>
          <option value="newest">Newest first</option>
          <option value="likes">Most liked</option>
          <option value="rating">Top rated</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>
      <div className="field filter-checks">
        <div className="field-check">
          <input type="checkbox" id="featuredOnly" checked={filters.featured} onChange={set("featured")} />
          <label htmlFor="featuredOnly">Featured only</label>
        </div>
        {user && (
          <div className="field-check">
            <input type="checkbox" id="mineOnly" checked={filters.mine} onChange={set("mine")} />
            <label htmlFor="mineOnly">My projects</label>
          </div>
        )}
      </div>
      <button type="button" className="btn btn-ghost btn-small" onClick={onReset}>Clear filters</button>
    </form>
  );
}
