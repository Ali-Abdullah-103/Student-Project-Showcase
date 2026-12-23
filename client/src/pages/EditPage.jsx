import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { useToast } from "../context/ToastContext.jsx";
import ProjectForm from "../components/ProjectForm.jsx";
import { Loading, ErrorState } from "../components/StatusBox.jsx";
import { RulesBox } from "./SubmitPage.jsx";

export default function EditPage() {
  const { id } = useParams();
  const { meta } = useMeta();
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(`/projects/${id}`);

  async function save(values) {
    const res = await api(`/projects/${id}`, { method: "PUT", body: values });
    toast(res.data.status === "pending" && data.data.status === "rejected"
      ? `"${res.data.title}" was resubmitted for moderation.`
      : `"${res.data.title}" was updated.`);
    navigate(`/projects/${id}`);
  }

  let body;
  if (loading || !meta) body = <Loading label="Loading project…" />;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (!data.data.canEdit) {
    body = <ErrorState error={{ status: 403, message: "You can only edit your own projects." }} />;
  } else {
    body = <ProjectForm initial={data.data} meta={meta} submitLabel="Save changes" onSubmit={save} onCancel={() => navigate(`/projects/${id}`)} />;
  }

  return (
    <section className="section section-alt" aria-labelledby="editTitle">
      <div className="container submit-layout">
        <div className="submit-intro">
          <h1 id="editTitle" className="h2">Edit project</h1>
          <p className="edit-banner">Editing {data?.data ? <strong>{data.data.title}</strong> : "a project"}. Save to update it, or cancel.</p>
          <p><Link to={`/projects/${id}`}>← Back to project</Link></p>
          <RulesBox editing />
        </div>
        {body}
      </div>
    </section>
  );
}
