import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { API_TARGET = "http://localhost:8888" } = loadEnv(mode, ".", "API_");
  // The browser only ever talks to its own origin: the backend is reached through this proxy.
  const proxy = { "/api": { target: API_TARGET, rewrite: (path: string) => path.replace(/^\/api/, "") } };
  return {
    plugins: [vue(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    server: { proxy },
    preview: { proxy },
    test: { environment: "happy-dom" },
  };
});
