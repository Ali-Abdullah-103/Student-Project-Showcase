import { Link } from "react-router-dom";
import { useApi } from "../hooks/useApi.js";
import { useShortlistContext } from "../context/ShortlistContext.jsx";
import { Loading, ErrorState, EmptyState } from "../components/StatusBox.jsx";
import Stars from "../components/Stars.jsx";

export default function ShortlistPage() {
  const { ids, remove, syncing, onAccount } = useShortlistContext();
  // On an account the server returns the saved projects (including own unpublished ones); visitors filter the public list.
  const { data, loading, error, reload } = useApi(onAccount ? "/shortlist" : "/projects?sort=title", { skip: syncing || ids.length === 0 });
  const items = (data?.data || []).filter((p) => ids.includes(p.id));

  return (
    <section className="section section-alt" aria-labelledby="shortlistTitle">
      <div className="container">
        <h1 id="shortlistTitle" className="h2">Your shortlist</h1>
        <p>Save projects to review later (for example, as a reviewer or recruiter).{" "}
          {onAccount
            ? "Your shortlist is saved on your account, so it follows you to any device and only you can see it."
            : <>You are not logged in, so it is kept in this browser only. <Link to="/login">Log in</Link> to save it on your account.</>}
        </p>
        {syncing && <Loading />}
        {!syncing && ids.length === 0 && (
          <EmptyState title="Nothing saved yet" action={<Link className="btn btn-primary btn-small" to="/">Browse projects</Link>}>
            Use ☆ Save on any project card.
          </EmptyState>
        )}
        {!syncing && ids.length > 0 && loading && <Loading />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {!syncing && ids.length > 0 && data && (
          <ul className="shortlist">
            {items.map((p) => (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="link-btn">{p.title}</Link>
                <span className="muted">– {p.category}, {p.semester}</span>
                <Stars value={p.ratingAvg} count={p.ratingCount} small />
                <button type="button" className="btn btn-small btn-ghost" aria-label={`Remove ${p.title} from shortlist`} onClick={() => remove(p.id)}>Remove</button>
              </li>
            ))}
            {items.length < ids.length && <li className="muted">{ids.length - items.length} saved project(s) are no longer available.</li>}
          </ul>
        )}
      </div>
    </section>
  );
}
