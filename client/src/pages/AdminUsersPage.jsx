import { useState } from "react";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useMeta } from "../hooks/useMeta.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { Loading, ErrorState } from "../components/StatusBox.jsx";

/** Admin-only: list accounts and change roles. */
export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const { meta } = useMeta();
  const toast = useToast();
  const { data, loading, error, reload, setData } = useApi("/users");
  const [busy, setBusy] = useState(null);

  async function changeRole(u, role) {
    setBusy(u.id);
    try {
      const res = await api(`/users/${u.id}/role`, { method: "PATCH", body: { role } });
      setData((d) => ({ data: d.data.map((x) => (x.id === u.id ? { ...x, role: res.data.role } : x)) }));
      toast(`${u.name} is now a ${res.data.role}.`);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="section" aria-labelledby="usersTitle">
      <div className="container">
        <h1 id="usersTitle" className="h2">Users and roles</h1>
        <p className="muted">Promote students to reviewers (faculty, recruiters) or grant admin rights. Changes apply on the user’s next request.</p>
        {loading && <Loading label="Loading users…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && meta && (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Registered users</caption>
              <thead>
                <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Projects</th><th scope="col">Role</th></tr>
              </thead>
              <tbody>
                {data.data.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}{u.id === me.id && <span className="muted"> (you)</span>}</td>
                    <td>{u.email}</td>
                    <td>{u.projects}</td>
                    <td>
                      <label className="sr-only" htmlFor={`role-${u.id}`}>Role for {u.name}</label>
                      <select id={`role-${u.id}`} value={u.role} disabled={busy === u.id || u.id === me.id} onChange={(e) => changeRole(u, e.target.value)}>
                        {meta.roles.map((r) => <option key={r}>{r}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
