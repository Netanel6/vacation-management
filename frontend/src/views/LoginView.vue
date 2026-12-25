<script setup lang="ts">
import { CircleAlert, Eye, EyeOff, LoaderCircle } from "@lucide/vue";
import { reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ApiError } from "@/api/client";
import BrandMark from "@/components/layout/BrandMark.vue";
import PlannerPreview from "@/components/layout/PlannerPreview.vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { afterLogin } from "@/router/guard";
import { useStore } from "@/store";

const store = useStore();
const router = useRouter();
const route = useRoute();

const form = reactive({ email: "", password: "" });
const errors = reactive<{ email?: string; password?: string }>({});
const failure = ref(store.state.auth.expired ? "Your session ended. Sign in again to continue." : "");
const busy = ref(false);
const showPassword = ref(false);

async function submit() {
  errors.email = form.email.trim() ? undefined : "Enter your email";
  errors.password = form.password ? undefined : "Enter your password";
  if (errors.email || errors.password) return;

  busy.value = true;
  failure.value = "";
  try {
    await store.dispatch("auth/login", { email: form.email.trim(), password: form.password });
    await router.replace(afterLogin(router, route.query.redirect, store.state.auth.user!));
  } catch (error) {
    failure.value = error instanceof ApiError ? error.message : "Something went wrong. Try again.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="grid min-h-dvh bg-card lg:grid-cols-[1fr_1.1fr]">
    <main class="flex flex-col px-6 py-8 sm:px-12">
      <BrandMark />
      <div class="m-auto w-full max-w-sm py-10">
        <h1 class="text-3xl font-bold tracking-tight">Sign in</h1>
        <p class="mt-2 text-muted-foreground">Request time off and see who is away.</p>

        <p v-if="failure" role="alert" class="mt-6 flex gap-2.5 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          <CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {{ failure }}
        </p>

        <form class="mt-6 space-y-5" novalidate @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="email">Email</Label>
            <Input
              id="email"
              v-model="form.email"
              type="email"
              autocomplete="username"
              class="h-11 bg-card"
              :aria-invalid="Boolean(errors.email)"
              :aria-describedby="errors.email ? 'email-error' : undefined"
            />
            <p v-if="errors.email" id="email-error" role="alert" class="text-sm text-destructive">{{ errors.email }}</p>
          </div>

          <div class="space-y-2">
            <Label for="password">Password</Label>
            <div class="relative">
              <Input
                id="password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                class="h-11 bg-card pr-12"
                :aria-invalid="Boolean(errors.password)"
                :aria-describedby="errors.password ? 'password-error' : undefined"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                class="absolute right-1 top-1 text-muted-foreground"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" aria-hidden="true" />
                <Eye v-else aria-hidden="true" />
              </Button>
            </div>
            <p v-if="errors.password" id="password-error" role="alert" class="text-sm text-destructive">{{ errors.password }}</p>
          </div>

          <Button type="submit" class="h-11 w-full" :disabled="busy">
            <LoaderCircle v-if="busy" class="animate-spin" aria-hidden="true" />
            {{ busy ? "Signing in" : "Sign in" }}
          </Button>
        </form>
      </div>
    </main>
    <PlannerPreview class="hidden lg:flex" />
  </div>
</template>
