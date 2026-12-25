<script setup lang="ts">
defineProps<{ title: string; message: string }>();
</script>

<template>
  <h1 class="text-2xl font-bold tracking-tight">{{ title }}</h1>
  <div class="mt-6 rounded-lg border border-dashed border-input bg-card px-6 py-16 text-center">
    <p class="text-muted-foreground">{{ message }}</p>
  </div>
</template>
