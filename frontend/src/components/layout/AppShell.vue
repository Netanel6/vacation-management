<script setup lang="ts">
import { CalendarDays, ClipboardList } from "@lucide/vue";
import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import { computed, watch } from "vue";
import NotificationBell from "@/components/notifications/NotificationBell.vue";
import { useStore } from "@/store";
import BrandMark from "./BrandMark.vue";
import UserMenu from "./UserMenu.vue";

const store = useStore();
const links = computed(() => [
  store.state.auth.user?.role === "VALIDATOR"
    ? { to: "/admin/requests", label: "All requests", icon: ClipboardList }
    : { to: "/requests", label: "My requests", icon: ClipboardList },
  { to: "/calendar", label: "Team calendar", icon: CalendarDays },
]);

// One timer for the whole application: every 30 seconds while the tab is visible, and as soon as it is again.
const visibility = useDocumentVisibility();
const fetchNotifications = () => visibility.value === "visible" && void store.dispatch("notifications/fetch");
useIntervalFn(fetchNotifications, 30_000);
watch(visibility, fetchNotifications, { immediate: true });
</script>

<template>
  <div class="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">
      Skip to content
    </a>

    <aside class="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-card p-4 md:flex">
      <div class="flex items-center justify-between gap-2">
        <BrandMark class="px-1.5" />
        <NotificationBell />
      </div>
      <nav aria-label="Main" class="flex flex-1 flex-col gap-1">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
          active-class="!bg-accent !text-primary font-semibold"
        >
          <component :is="link.icon" class="size-4" aria-hidden="true" />
          {{ link.label }}
        </RouterLink>
      </nav>
      <UserMenu />
    </aside>

    <header class="sticky top-0 z-10 flex items-center justify-between border-b bg-card px-4 py-2.5 md:hidden">
      <BrandMark />
      <div class="flex items-center gap-1">
        <NotificationBell />
        <UserMenu compact />
      </div>
    </header>

    <main id="main" tabindex="-1" class="outline-none min-w-0 px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8">
      <div class="mx-auto max-w-5xl">
        <RouterView />
      </div>
    </main>

    <nav aria-label="Main" class="fixed inset-x-0 bottom-0 z-10 grid grid-cols-2 border-t bg-card md:hidden">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="flex flex-col items-center gap-1 py-2.5 text-xs font-medium text-muted-foreground"
        active-class="!text-primary font-semibold"
      >
        <component :is="link.icon" class="size-5" aria-hidden="true" />
        {{ link.label }}
      </RouterLink>
    </nav>
  </div>
</template>
