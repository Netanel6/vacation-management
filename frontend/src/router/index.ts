import { createRouter, createWebHistory, type RouterHistory } from "vue-router";
import type { Store } from "vuex";
import type { Role } from "@/api/types";
import type { RootState } from "@/store";
import { homeFor, resolveNavigation } from "./guard";

declare module "vue-router" {
  interface RouteMeta {
    public?: boolean;
    roles?: Role[];
    title?: string;
  }
}

export function createAppRouter(store: Store<RootState>, history: RouterHistory = createWebHistory()) {
  const router = createRouter({
    history,
    routes: [
      { path: "/login", name: "login", component: () => import("@/views/LoginView.vue"), meta: { public: true, title: "Sign in" } },
      {
        path: "/",
        component: () => import("@/components/layout/AppShell.vue"),
        children: [
          { path: "", name: "home", redirect: () => homeFor(store.state.auth.user?.role ?? "REQUESTER") },
          {
            path: "requests/:id?",
            name: "my-requests",
            component: () => import("@/views/MyRequestsView.vue"),
            meta: { roles: ["REQUESTER"], title: "My requests" },
          },
          {
            path: "admin/requests/:id?",
            name: "all-requests",
            component: () => import("@/views/AllRequestsView.vue"),
            meta: { roles: ["VALIDATOR"], title: "All requests" },
          },
          { path: "calendar", name: "calendar", component: () => import("@/views/CalendarView.vue"), meta: { title: "Team calendar" } },
          { path: ":path(.*)*", name: "not-found", component: () => import("@/views/NotFoundView.vue"), meta: { title: "Page not found" } },
        ],
      },
    ],
  });

  router.beforeEach(async (to) => {
    await store.dispatch("auth/verify");
    return resolveNavigation(to, store.state.auth.user);
  });
  router.afterEach((to) => {
    document.title = to.meta.title ? `${to.meta.title} · Vacations` : "Vacations";
  });
  return router;
}
