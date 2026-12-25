<script setup lang="ts">
// A picture of the team calendar's language, not real data: ink is approved, pencil is pending.
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const rows = [
  { name: "Dana", from: 2, to: 5, approved: true },
  { name: "Omer", from: 4, to: 8, approved: false },
  { name: "Noa", from: 1, to: 3, approved: false },
  { name: "Dana", from: 6, to: 8, approved: true },
];
</script>

<template>
  <aside class="flex-col justify-center gap-6 border-l bg-background p-12" aria-hidden="true">
    <div class="rounded-lg border bg-card p-6">
      <div class="grid grid-cols-7 text-sm font-medium text-muted-foreground">
        <span v-for="day in days" :key="day">{{ day }}</span>
      </div>
      <div class="mt-4 space-y-3">
        <div v-for="(row, index) in rows" :key="index" class="grid grid-cols-7">
          <span
            class="rounded-sm border px-2 py-1.5 text-sm font-semibold"
            :class="row.approved ? 'border-approved bg-approved text-white' : 'pencil border-dashed border-pending text-pending'"
            :style="{ gridColumn: `${row.from} / ${row.to}` }"
          >
            {{ row.name }}
          </span>
        </div>
      </div>
    </div>
    <p class="flex gap-6 text-sm text-muted-foreground">
      <span class="flex items-center gap-2"><span class="h-3 w-6 rounded-sm bg-approved" />Approved</span>
      <span class="flex items-center gap-2"><span class="pencil h-3 w-6 rounded-sm border border-dashed border-pending" />Pending</span>
    </p>
  </aside>
</template>
