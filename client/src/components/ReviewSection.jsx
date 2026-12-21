import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Stars from "./Stars.jsx";
import { EmptyState } from "./StatusBox.jsx";

function ReviewForm({ projectId, onAdded }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!rating) found.rating = "Choose a rating from 1 to 5.";
    if (comment.trim().length < 10) found.comment = "Feedback must be at least 10 characters.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setMessage("");
    try {
      const { data } = await api(`/projects/${projectId}/reviews`, { method: "POST", body: { rating, comment } });
      setRating(0);
      setComment("");
      onAdded(data);
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <h3>Add your feedback</h3>
      <fieldset className="star-input">
        <legend>Rating <abbr title="required">*</abbr></legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={n <= rating ? "on" : ""}>
            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
            <span aria-hidden="true">★</span>
            <span className="sr-only">{n} star{n > 1 ? "s" : ""}</span>
          </label>
        ))}
        <span className="error" aria-live="polite">{errors.rating}</span>
      </fieldset>
      <div className="field">
        <label htmlFor="reviewComment">Feedback <abbr title="required">*</abbr></label>
        <textarea id="reviewComment" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)}
          aria-invalid={errors.comment ? "true" : undefined} aria-describedby="reviewCommentHelp reviewCommentErr" />
        <small id="reviewCommentHelp" className="help">{comment.length}/500 characters, minimum 10.</small>
        <span className="error" id="reviewCommentErr" aria-live="polite">{errors.comment}</span>
      </div>
      <button type="submit" className="btn btn-primary btn-small" disabled={saving}>{saving ? "Posting…" : "Post feedback"}</button>
      {message && <p className="form-status error-status" role="alert">{message}</p>}
    </form>
  );
}

/** Reviewer feedback (new in Assignment 3). */
export default function ReviewSection({ project, reviews, onChange }) {
  const { user } = useAuth();
  const toast = useToast();
  const isReviewer = user && (user.role === "reviewer" || user.role === "admin");
  const alreadyReviewed = user && reviews.some((r) => r.reviewer.id === user.id);
  const ownProject = user && project.owner.id === user.id;

  async function remove(r) {
    if (!window.confirm("Delete this review?")) return;
    try {
      await api(`/reviews/${r.id}`, { method: "DELETE" });
      onChange();
      toast("Review deleted.");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  return (
    <section className="reviews" aria-labelledby="reviewsTitle">
      <div className="reviews-head">
        <h2 id="reviewsTitle">Reviewer feedback</h2>
        <Stars value={project.ratingAvg} count={project.ratingCount} />
      </div>
      {reviews.length === 0 ? (
        <EmptyState title="No feedback yet">Faculty reviewers and recruiters can rate this project.</EmptyState>
      ) : (
        <ul className="review-list">
          {reviews.map((r) => (
            <li key={r.id} className="review">
              <div className="review-top">
                <strong>{r.reviewer.name}</strong>
                <Stars value={r.rating} count={1} small />
                <time className="muted" dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time>
                {r.canDelete && (
                  <button type="button" className="btn btn-small btn-danger review-del" onClick={() => remove(r)} aria-label={`Delete review by ${r.reviewer.name}`}>
                    Delete
                  </button>
                )}
              </div>
              <p>{r.comment}</p>
            </li>
          ))}
        </ul>
      )}
      {!user && <p className="muted"><Link to="/login">Log in</Link> as a reviewer to add feedback.</p>}
      {user && !isReviewer && <p className="muted">Only reviewer accounts can add feedback. Students can read it.</p>}
      {isReviewer && ownProject && <p className="muted">You cannot review your own project.</p>}
      {isReviewer && !ownProject && alreadyReviewed && <p className="muted">You have already reviewed this project.</p>}
      {isReviewer && !ownProject && !alreadyReviewed && (
        <ReviewForm projectId={project.id} onAdded={() => { onChange(); toast("Feedback posted."); }} />
      )}
    </section>
  );
}
