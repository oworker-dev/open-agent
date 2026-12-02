import { defineHook } from "eve/hooks";
import { initializeAgentRuntimeConfig } from "../lib/runtime-config.ts";

export default defineHook({
  events: {
    async "session.started"(_event, ctx) {
      await initializeAgentRuntimeConfig(ctx);
    },
  },
});
