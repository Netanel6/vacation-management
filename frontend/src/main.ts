import { createApp } from "vue";
import { connectSession } from "@/api/client";
import App from "@/App.vue";
import { createAppRouter } from "@/router";
import { createAppStore, storeKey } from "@/store";
import "@/assets/styles.css";

const store = createAppStore();
const router = createAppRouter(store);

connectSession({
  getToken: () => store.state.auth.token,
  onSessionExpired: () => {
    store.commit("auth/signedOut", "expired");
    const { fullPath, name } = router.currentRoute.value;
    // During the first navigation there is no current page yet, and the guard redirects by itself.
    if (name && name !== "login") void router.push({ name: "login", query: { redirect: fullPath } });
  },
});

createApp(App).use(store, storeKey).use(router).mount("#app");
