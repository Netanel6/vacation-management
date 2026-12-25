import type { RouteLocationNormalized, RouteLocationRaw, Router } from "vue-router";
import type { Role, User } from "@/api/types";

export const homeFor = (role: Role): string => (role === "VALIDATOR" ? "/admin/requests" : "/requests");

type Target = Pick<RouteLocationNormalized, "meta" | "fullPath">;

/** Every route needs a signed-in user unless it is marked `public`. */
export function resolveNavigation(to: Target, user: User | null): true | RouteLocationRaw {
  if (to.meta.public) return user ? homeFor(user.role) : true;
  if (!user) return { name: "login", query: to.fullPath === "/" ? {} : { redirect: to.fullPath } };
  if (to.meta.roles && !to.meta.roles.includes(user.role)) return homeFor(user.role);
  return true;
}

/** Where to go after signing in. Only a page of this application that this role may open is accepted. */
export function afterLogin(router: Router, redirect: unknown, user: User): string {
  if (typeof redirect === "string" && redirect.startsWith("/") && !redirect.startsWith("//")) {
    const target = router.resolve(redirect);
    if (target.name !== "not-found" && resolveNavigation(target, user) === true) return target.fullPath;
  }
  return homeFor(user.role);
}
