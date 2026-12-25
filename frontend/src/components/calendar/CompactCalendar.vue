<script setup lang="ts">
import type { CalendarItem } from "@/api/types";
import { onDay } from "@/lib/calendarLayout";
import { formatDate } from "@/lib/dates";

/** The phone layout: a mark per vacation, and the chosen day is listed below. */
defineProps<{ weeks: string[][]; items: CalendarItem[]; today: string; selected: string; month?: string }>();
const emit = defineEmits<{ day: [date: string] }>();
</script>

<template>
  <div class="rounded-lg border bg-card p-1">
    <div class="grid grid-cols-7 text-center text-xs font-semibold text-muted-foreground" aria-hidden="true">
      <span v-for="(name, index) in ['S', 'M', 'T', 'W', 'T', 'F', 'S']" :key="index" class="py-2">{{ name }}</span>
    </div>
    <div class="grid grid-cols-7">
      <button
        v-for="date in weeks.flat()"
        :key="date"
        type="button"
        class="flex min-h-12 flex-col items-center gap-1 rounded-md py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        :class="date === selected && 'bg-accent'"
        :aria-pressed="date === selected"
        :aria-label="`${formatDate(date)}, ${onDay(items, date).length} away`"
        @click="emit('day', date)"
      >
        <span
          class="grid size-7 place-items-center rounded-full text-sm tabular-nums"
          :class="[
            date === today && 'bg-primary font-bold text-white',
            date !== today && month && !date.startsWith(month) && 'text-muted-foreground/60',
          ]"
          :aria-current="date === today ? 'date' : undefined"
        >
          {{ Number(date.slice(8)) }}
        </span>
        <span class="flex h-2 items-center gap-0.5" aria-hidden="true">
          <span
            v-for="item in onDay(items, date).slice(0, 4)"
            :key="item.id"
            class="size-2 rounded-full border"
            :class="item.status === 'APPROVED' ? 'border-approved bg-approved' : 'border-dashed border-pending'"
          />
        </span>
      </button>
    </div>
  </div>
</template>
