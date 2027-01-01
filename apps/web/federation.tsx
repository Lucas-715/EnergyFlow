import * as React from "react";
import * as Dom from "react-dom";
import * as Query from "@tanstack/react-query";
import type { Context } from "./alerts";
import Local from "./alerts";
type Center = React.ComponentType<Context>;
const provide = (lib: unknown, version: string) => ({
  [version]: {
    from: "energyflow",
    loaded: true,
    get: () => Promise.resolve(() => lib),
  },
});
async function load() {
  const url = "http://127.0.0.1:4174/remoteEntry.js?attempt=" + Date.now();
  const remote = await import(/* @vite-ignore */ url);
  await remote.init({
    react: provide(React, React.version),
    "react-dom": provide(Dom, Dom.version),
    "@tanstack/react-query": provide(Query, "5.109.0"),
  });
  return (await remote.get("./Center"))().default as Center;
}
class Boundary extends React.Component<{
  children: React.ReactNode;
  fallback: React.ReactNode;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
export function useCenter(enabled: boolean) {
  const [Host, set] = React.useState<Center | null>(null),
    [failed, fail] = React.useState(false),
    [attempt, retry] = React.useState(0);
  React.useEffect(() => {
    if (!enabled) return;
    let live = true;
    fail(false);
    set(null);
    load()
      .then((v) => {
        if (live) set(() => v);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [enabled, attempt]);
  const warning = (
    <p role="alert">
      Central remota indisponível. Os dados locais continuam acessíveis.{" "}
      <button onClick={() => retry((n) => n + 1)}>Tentar novamente</button>
    </p>
  );
  return {
    warning: enabled && failed ? warning : null,
    render: (props: Context) =>
      !enabled || failed ? (
        <Local {...props} />
      ) : Host ? (
        <Boundary
          key={attempt}
          fallback={
            <>
              {warning}
              <Local {...props} />
            </>
          }
        >
          <div data-remote="v1">
            <Host {...props} />
          </div>
        </Boundary>
      ) : (
        <p role="status">Conectando à central…</p>
      ),
  };
}
