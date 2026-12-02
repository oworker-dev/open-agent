import { defineHook } from "eve/hooks";
import { sessionOwnerFromAuth } from "../lib/session-ownership-auth";
import { createPostgresSessionOwnershipStoreFromEnvironment } from "../../server/data/session-ownership-store";
import { imageRootSession } from "../lib/image-input.ts";
import { runtimeConfigReference } from "../../server/data/runtime-config-resolution.ts";

const ownershipStore = createPostgresSessionOwnershipStoreFromEnvironment();

export default defineHook({
  events: {
    async "session.started"(_event, ctx) {
      imageRootSession.update(() => ctx.session.parent?.rootSessionId ?? ctx.session.id);
      const auth = ctx.session.auth.initiator ?? ctx.session.auth.current;
      const tenantId = auth?.attributes.tenantId;
      if (!auth || typeof tenantId !== "string" || tenantId.trim().length === 0) return;
      if (!ownershipStore) {
        throw new Error("AGENT_DATABASE_URL is required for tenant-scoped Agent sessions.");
      }
      const owner = sessionOwnerFromAuth(auth);
      const hostId = auth.attributes.hostId;
      const binding = !ctx.session.parent && auth.authenticator === "host-jwt" && typeof hostId === "string"
        ? { hostId, ref: runtimeConfigReference(auth) }
        : undefined;
      await ownershipStore.claim(ctx.session.id, owner, binding);
    },
  },
});
