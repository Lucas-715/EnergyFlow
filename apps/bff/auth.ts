import { createRemoteJWKSet, jwtVerify } from "jose";
import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
export const issuer =
  process.env.OIDC_ISSUER || "http://127.0.0.1:8180/realms/energyflow";
const keys = createRemoteJWKSet(
  new URL(issuer + "/protocol/openid-connect/certs"),
);
export async function verifyIdentity(auth?: string) {
  if (!auth?.startsWith("Bearer ")) throw new UnauthorizedException();
  const verified = await jwtVerify(auth.slice(7), keys, {
    issuer,
    audience: "energyflow-api",
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub"],
  }).catch(() => null);
  if (!verified) throw new UnauthorizedException();
  const claims = verified.payload;
  const roles = claims.energy_roles;
  if (!Array.isArray(roles)) throw new ForbiddenException();
  const role =
    claims.azp === "energyflow-ingest" && roles.includes("ingest")
      ? "ingest"
      : claims.azp === "energyflow-web"
        ? ["operator", "reader"].find((v) => roles.includes(v))
        : null;
  if (!role) throw new ForbiddenException();
  return { actor: claims.sub!, role };
}
