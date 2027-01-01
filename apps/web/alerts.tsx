import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Role, api } from "../../packages/contracts";
import { AlertPanel, names, states } from "../../packages/ui";
export type Context = {
  version: 1;
  request: typeof api;
  query: string;
  role: Role;
  open: (a: Alert) => void;
  filters: URLSearchParams;
  set: (key: string, value: string) => void;
};
export default function Alerts({
  query,
  role,
  open,
  filters,
  set,
  version,
  request,
}: Context) {
  const [page, go] = useState(1);
  const choices: Record<string, Record<string, string>> = {
    room: { A: "Sala A", B: "Sala B", C: "Sala C" },
    kind: names,
    state: states,
  };
  const params = new URLSearchParams(query);
  for (const field in choices)
    if (filters.get(field)) params.set(field, filters.get(field)!);
  const path = "alerts?" + params + "&size=5&page=" + page;
  const { data, isError, refetch } = useQuery({
    queryKey: [role, path],
    queryFn: ({ signal }) =>
      request<{ items: Alert[]; total: number }>(path, role, signal),
  });
  if (version !== 1) throw Error("Contrato incompatível");
  return (
    <section className="panel form">
      <div className="actions">
        {Object.entries(choices).map(([field, values], i) => (
          <label key={field}>
            {["Sala", "Tipo", "Estado"][i]}
            <select
              value={filters.get(field) || ""}
              onChange={(e) => {
                go(1);
                set(field, e.target.value);
              }}
            >
              <option value="">Todos</option>
              {Object.entries(values).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {isError && (
        <button onClick={() => refetch()}>
          Falha na consulta. Tentar novamente
        </button>
      )}
      {!data && !isError && <p>Buscando ocorrências…</p>}
      {data && !data.items.length && (
        <p>Nenhuma ocorrência para estes filtros.</p>
      )}
      {data?.items.map((a) => (
        <AlertPanel key={a.id} alert={a} onOpen={() => open(a)} />
      ))}
      {data && (
        <div className="actions">
          <button disabled={page === 1} onClick={() => go(page - 1)}>
            Anterior
          </button>{" "}
          Página {page} · {data.total} registros{" "}
          <button
            disabled={page * 5 >= data.total}
            onClick={() => go(page + 1)}
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  );
}
