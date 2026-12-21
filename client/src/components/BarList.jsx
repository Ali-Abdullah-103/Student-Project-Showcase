/** Horizontal bar chart made of list items (same look as Assignments 1 and 2). */
export default function BarList({ items, onSelect }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ul className="bar-list">
      {items.map((i) => (
        <li key={i.label}>
          {onSelect ? (
            <button type="button" className="bar-label link-btn" onClick={() => onSelect(i.label)} title={`Show ${i.label} projects`}>
              {i.label}
            </button>
          ) : (
            <span className="bar-label">{i.label}</span>
          )}
          <span className="bar-track" aria-hidden="true">
            <span className="bar-fill" style={{ width: `${(i.count / max) * 100}%` }} />
          </span>
          <span className="bar-value">{i.count}</span>
        </li>
      ))}
    </ul>
  );
}
