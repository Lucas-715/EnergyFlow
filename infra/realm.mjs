import { randomBytes } from "node:crypto";
import { mkdirSync, existsSync, writeFileSync } from "node:fs";
const dir = ".local/keycloak";
mkdirSync(dir, { recursive: true });
const path = dir + "/energyflow-realm.json";
if (!existsSync(path)) {
  const random = () => randomBytes(24).toString("hex");
  const identity = { reader: random(), operator: random(), ingest: random() };
  const roles = Object.keys(identity).map((name) => ({ name }));
  const protocolMappers = [
    {
      name: "energyflow",
      protocol: "openid-connect",
      protocolMapper: "oidc-audience-mapper",
      config: {
        "included.custom.audience": "energyflow-api",
        "access.token.claim": "true",
      },
    },
    {
      name: "access",
      protocol: "openid-connect",
      protocolMapper: "oidc-usermodel-realm-role-mapper",
      config: {
        "claim.name": "energy_roles",
        "jsonType.label": "String",
        multivalued: "true",
        "access.token.claim": "true",
      },
    },
  ];
  const origins = [3100, 3430].map((port) => "http://127.0.0.1:" + port);
  const realm = {
    realm: "energyflow",
    enabled: true,
    sslRequired: "external",
    registrationAllowed: false,
    roles: { realm: roles },
    scopeMappings: [
      { client: "energyflow-web", roles: ["reader", "operator"] },
      { client: "energyflow-ingest", roles: ["ingest"] },
    ],
    clients: [
      {
        clientId: "energyflow-web",
        fullScopeAllowed: false,
        protocol: "openid-connect",
        publicClient: true,
        standardFlowEnabled: true,
        directAccessGrantsEnabled: false,
        attributes: { "pkce.code.challenge.method": "S256" },
        webOrigins: origins,
        redirectUris: origins.map((o) => o + "/overview"),
        protocolMappers,
      },
      {
        clientId: "energyflow-ingest",
        fullScopeAllowed: false,
        protocol: "openid-connect",
        publicClient: false,
        standardFlowEnabled: false,
        serviceAccountsEnabled: true,
        secret: identity.ingest,
        protocolMappers,
      },
    ],
    users: [
      ...["reader", "operator"].map((username) => ({
        username,
        enabled: true,
        email: username + "@example.invalid",
        firstName: "Demo",
        lastName: username,
        emailVerified: true,
        realmRoles: [username],
        credentials: [
          { type: "password", value: identity[username], temporary: false },
        ],
      })),
      {
        username: "service-account-energyflow-ingest",
        enabled: true,
        serviceAccountClientId: "energyflow-ingest",
        realmRoles: ["ingest"],
      },
    ],
  };
  writeFileSync(path, JSON.stringify(realm, null, 2), { mode: 0o600 });
  writeFileSync(".local/access.json", JSON.stringify(identity, null, 2), {
    mode: 0o600,
  });
}
console.log(
  "Acesso local em .local/access.json. Não compartilhe este arquivo.",
);
