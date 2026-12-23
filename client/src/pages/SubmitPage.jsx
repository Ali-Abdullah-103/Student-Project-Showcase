import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useMeta } from "../hooks/useMeta.js";
import { useToast } from "../context/ToastContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import ProjectForm from "../components/ProjectForm.jsx";
import { Loading, ErrorState } from "../components/StatusBox.jsx";

export function RulesBox({ editing }) {
  return (
    <aside className="rule-box" aria-labelledby="ruleTitle">
      <h3 id="ruleTitle">Showcase rules</h3>
      <ul>
        <li>Teams have <strong>1 to 4</strong> members. Invited accounts must <strong>accept</strong> before they count as confirmed.</li>
        <li>A title may appear only <strong>once per semester</strong>.</li>
        <li>Projects are <strong>Featured</strong> only with a GitHub repository <em>and</em> a live demo link.</li>
        <li>New projects are <strong>checked by a moderator</strong> before they appear publicly. Editing a project that needs changes resubmits it.</li>
        <li>{editing ? "Only the owner, accepted team members or an admin can save changes." : "You can edit or delete only your own projects; admins can moderate any project."}</li>
      </ul>
    </aside>
  );
}

export default function SubmitPage() {
  const { meta, error } = useMeta();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  async function create(values) {
    const { data } = await api("/projects", { method: "POST", body: values });
    toast(data.status === "pending"
      ? `"${data.title}" was submitted. A moderator will review it before it is published.`
      : `"${data.title}" was published${data.featured ? " as a Featured project" : ""}.`);
    navigate(`/projects/${data.id}`);
  }

  return (
    <section className="section section-alt" aria-labelledby="submitTitle">
      <div className="container submit-layout">
        <div className="submit-intro">
          <h1 id="submitTitle" className="h2">Submit a project</h1>
          <p>Add your project to the showcase. Fields marked <abbr title="required">*</abbr> are required.</p>
          <RulesBox />
        </div>
        {error && <ErrorState error={error} />}
        {!meta && !error && <Loading />}
        {meta && <ProjectForm meta={meta} me={user} submitLabel="Add project" onSubmit={create} />}
      </div>
    </section>
  );
}
