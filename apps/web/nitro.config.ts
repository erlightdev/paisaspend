import { defineConfig } from "nitro";
import evlog from "evlog/nitro/v3";

export default defineConfig({
  serverDir: "./server",
  experimental: {
    asyncContext: true,
  },
  modules: [
    evlog({
      env: { service: "paisaspend-web" },
    }),
  ],
});
