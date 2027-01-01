import { api, Role, setBearer } from "../../packages/contracts";
export async function login() {
  const config = await (await fetch("/api/v1/health")).json();
  if (config.local) return null;
  const { UserManager, WebStorageStateStore } = await import("oidc-client-ts");
  const manager = new UserManager({
    authority: config.issuer,
    client_id: "energyflow-web",
    response_type: "code",
    scope: "openid profile",
    redirect_uri: location.origin + "/overview",
    post_logout_redirect_uri: location.origin + "/overview",
    userStore: new WebStorageStateStore({ store: sessionStorage }),
    automaticSilentRenew: false,
  });
  const callback = new URLSearchParams(location.search).has("code");
  const user = callback
    ? await manager.signinRedirectCallback()
    : await manager.getUser();
  if (!user || user.expired) {
    await manager.signinRedirect({
      state: location.pathname + location.search,
    });
    return new Promise<never>(() => {});
  }
  if (callback)
    history.replaceState(
      null,
      "",
      typeof user.state === "string" && /^\/(?!\/)/.test(user.state)
        ? user.state
        : "/overview",
    );
  setBearer(user.access_token);
  manager.events.addAccessTokenExpired(() => location.reload());
  const { role } = await api<{ role: Role }>("session", "reader");
  return { role, logout: () => manager.signoutRedirect() };
}
