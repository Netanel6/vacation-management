<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { computed } from "vue";
import { Button } from "@/components/ui/button";

const props = defineProps<{ page: number; pageSize: number; total: number }>();
const emit = defineEmits<{ change: [page: number] }>();

const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)));
</script>

<template>
  <nav v-if="pages > 1" aria-label="Pages" class="mt-4 flex items-center justify-between gap-3">
    <p class="text-sm tabular-nums text-muted-foreground">Page {{ page }} of {{ pages }}, {{ total }} requests</p>
    <div class="flex gap-2">
      <Button variant="outline" size="icon" class="bg-card aria-disabled:opacity-50" aria-label="Previous page" :aria-disabled="page <= 1" @click="page <= 1 || emit('change', page - 1)">
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button variant="outline" size="icon" class="bg-card aria-disabled:opacity-50" aria-label="Next page" :aria-disabled="page >= pages" @click="page >= pages || emit('change', page + 1)">
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  </nav>
</template>
