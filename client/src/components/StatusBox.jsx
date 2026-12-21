// Reusable loading / error / empty states.
export function Loading({ label = "Loading…" }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" /> {label}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const status = error?.status;
  const hint =
    status === 0 ? "Check that the API server is running." : status === 401 ? "Please log in and try again." : status === 403 ? "Your account does not have access to this." : null;
  return (
    <div className="state-box state-error" role="alert">
      <p>
        <strong>{error?.message || "Something went wrong."}</strong>
        {hint && <><br />{hint}</>}
      </p>
      {onRetry && (
        <button type="button" className="btn btn-primary btn-small" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
