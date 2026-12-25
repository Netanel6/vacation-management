<script setup lang="ts">
import { Button } from "@/components/ui/button";
</script>

<template>
  <h1 class="text-2xl font-bold tracking-tight">Page not found</h1>
  <p class="mt-2 text-muted-foreground">This address does not match any page.</p>
  <Button as-child class="mt-6"><RouterLink to="/">Go to your requests</RouterLink></Button>
</template>
