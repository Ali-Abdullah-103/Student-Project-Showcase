import { useEffect, useState } from "react";
import { api } from "../api.js";

let cache = null;

/** Categories, semesters and roles from GET /api/meta (fetched once per page load). */
export function useMeta() {
  const [meta, setMeta] = useState(cache);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (cache) return;
    api("/meta")
      .then((d) => {
        cache = d.data;
        setMeta(d.data);
      })
      .catch(setError);
  }, []);
  return { meta, error };
}
