<script setup lang="ts">
import { parseDate, type DateValue } from "@internationalized/date";
import { CalendarDays } from "@lucide/vue";
import { computed, ref, shallowRef, watch } from "vue";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RangeCalendar } from "@/components/ui/range-calendar";
import { businessToday, countDays, formatDate, formatDays } from "@/lib/dates";

const props = defineProps<{ startDate: string; endDate: string; startError?: string; endError?: string }>();
const emit = defineEmits<{ change: [startDate: string, endDate: string] }>();

const open = ref(false);
const min = businessToday();
// The server refuses a start further ahead than two years.
const max = min.add({ days: 730 });
const range = shallowRef<{ start: DateValue | undefined; end: DateValue | undefined }>({ start: undefined, end: undefined });

// The calendar opens on the chosen dates, and a half-made selection is dropped when it closes.
watch(
  () => [open.value, props.startDate, props.endDate],
  () => {
    range.value = {
      start: props.startDate ? parseDate(props.startDate) : undefined,
      end: props.endDate ? parseDate(props.endDate) : undefined,
    };
  },
  { immediate: true },
);

function pick(next: { start: DateValue | undefined; end: DateValue | undefined }) {
  range.value = next;
  if (next.start && next.end) {
    emit("change", next.start.toString(), next.end.toString());
    open.value = false;
  }
}

const boxes = computed(() => [
  { id: "startDate", label: "Start date", value: props.startDate, error: props.startError },
  { id: "endDate", label: "End date", value: props.endDate, error: props.endError },
]);
</script>

<template>
  <Popover v-model:open="open">
    <!-- Both fields open one calendar, so it is anchored to the pair and not to either of them. -->
    <PopoverAnchor class="grid grid-cols-2 gap-3">
      <div v-for="box in boxes" :key="box.id" class="space-y-2">
        <span :id="`${box.id}-label`" class="block text-sm font-medium">{{ box.label }}</span>
        <PopoverTrigger
          type="button"
          class="flex h-11 w-full items-center gap-2 rounded-md border border-input bg-card px-3 text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring aria-invalid:border-destructive"
          :aria-invalid="Boolean(box.error)"
          :aria-describedby="box.error ? `${box.id}-error` : undefined"
          :aria-labelledby="`${box.id}-label ${box.id}-value`"
        >
          <CalendarDays class="size-4 text-muted-foreground" aria-hidden="true" />
          <span :id="`${box.id}-value`" :class="!box.value && 'text-muted-foreground'">{{ box.value ? formatDate(box.value) : "Choose" }}</span>
        </PopoverTrigger>
        <p v-if="box.error" :id="`${box.id}-error`" role="alert" class="text-sm text-destructive">{{ box.error }}</p>
      </div>
    </PopoverAnchor>
    <PopoverContent class="max-h-(--reka-popover-content-available-height) w-auto overflow-y-auto p-0" align="start">
      <RangeCalendar
        :model-value="range"
        :min-value="min"
        :max-value="max"
        :default-placeholder="range.start ?? min"
        :week-starts-on="0"
        locale="en-GB"
        initial-focus
        @update:model-value="pick"
      />
      <p class="w-0 min-w-full border-t px-3 py-2 text-xs text-muted-foreground">
        Choose the first day, then the last. For one day, choose it twice.
      </p>
    </PopoverContent>
  </Popover>
  <p class="text-sm text-muted-foreground" aria-live="polite">
    {{ startDate && endDate ? `${formatDays(countDays(startDate, endDate))} off` : "No dates chosen yet" }}
  </p>
</template>
