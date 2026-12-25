<script setup lang="ts">
import "vue-sonner/style.css";
import { Toaster } from "@/components/ui/sonner";
</script>

<template>
  <RouterView />
  <Toaster theme="light" position="bottom-left" :mobile-offset="{ bottom: '5rem' }" rich-colors />
</template>
