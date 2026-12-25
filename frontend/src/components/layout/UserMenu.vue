<script setup lang="ts">
import { ChevronsUpDown, LogOut } from "@lucide/vue";
import { computed } from "vue";
import { useRouter } from "vue-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStore } from "@/store";

defineProps<{ compact?: boolean }>();

const store = useStore();
const router = useRouter();
const user = computed(() => store.state.auth.user);
const role = computed(() => (user.value?.role === "VALIDATOR" ? "Validator" : "Requester"));
const initials = computed(() =>
  (user.value?.fullName ?? "")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase(),
);

async function signOut() {
  await store.dispatch("auth/logout");
  await router.push({ name: "login" });
}
</script>

<template>
  <DropdownMenu v-if="user">
    <DropdownMenuTrigger
      class="flex w-full items-center gap-3 rounded-md p-1.5 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
      :aria-label="`Account menu for ${user.fullName}`"
    >
      <span class="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {{ initials }}
      </span>
      <span v-if="!compact" class="min-w-0 flex-1">
        <span class="block truncate text-sm font-semibold" dir="auto">{{ user.fullName }}</span>
        <span class="block text-xs text-muted-foreground">{{ role }}</span>
      </span>
      <ChevronsUpDown v-if="!compact" class="size-4 text-muted-foreground" aria-hidden="true" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="min-w-56">
      <DropdownMenuLabel>
        <span class="block" dir="auto">{{ user.fullName }}</span>
        <span class="block text-xs font-normal text-muted-foreground">{{ user.email }}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem @select="signOut">
        <LogOut aria-hidden="true" />
        Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
