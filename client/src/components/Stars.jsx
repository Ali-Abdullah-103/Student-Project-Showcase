/** Read-only star rating, e.g. ★★★★☆ 4.0 (2). */
export default function Stars({ value = 0, count, small = false }) {
  const rounded = Math.round(value);
  const label = count ? `Rated ${value.toFixed(1)} out of 5 from ${count} review${count === 1 ? "" : "s"}` : "No reviews yet";
  return (
    <span className={`stars${small ? " stars-small" : ""}`} aria-label={label} title={label}>
      <span aria-hidden="true">
        {"★".repeat(rounded)}
        <span className="stars-off">{"★".repeat(5 - rounded)}</span>
      </span>
      <span className="stars-text" aria-hidden="true">
        {count ? ` ${value.toFixed(1)} (${count})` : " No reviews"}
      </span>
    </span>
  );
}
