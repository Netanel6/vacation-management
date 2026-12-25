<script setup lang="ts">
import { CircleAlert, LoaderCircle } from "@lucide/vue";
import { reactive, ref, watch } from "vue";
import { toast } from "vue-sonner";
import { ApiError } from "@/api/client";
import type { VacationRequest } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/store";
import CoverageInsight from "./CoverageInsight.vue";
import DateRangeField from "./DateRangeField.vue";

/** `request` is the one being edited; without it the form creates a new request, starting from `initialDates`. */
const props = defineProps<{
  open: boolean;
  request?: VacationRequest | null;
  initialDates?: { startDate: string; endDate: string };
}>();
const emit = defineEmits<{ "update:open": [open: boolean]; saved: []; stale: [] }>();

const store = useStore();
const form = reactive({ startDate: "", endDate: "", reason: "" });
const errors = ref<Record<string, string>>({});
const failure = ref("");
const busy = ref(false);

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    form.startDate = props.request?.startDate ?? props.initialDates?.startDate ?? "";
    form.endDate = props.request?.endDate ?? props.initialDates?.endDate ?? "";
    form.reason = props.request?.reason ?? "";
    errors.value = {};
    failure.value = "";
  },
  { immediate: true },
);

function setDates(startDate: string, endDate: string) {
  Object.assign(form, { startDate, endDate });
  errors.value = {};
  failure.value = "";
}

async function submit() {
  errors.value = {
    ...(!form.startDate && { startDate: "Choose a start date" }),
    ...(!form.endDate && { endDate: "Choose an end date" }),
  };
  if (Object.keys(errors.value).length) return;

  busy.value = true;
  failure.value = "";
  try {
    const input = { ...form };
    if (props.request) await store.dispatch("requests/update", { id: props.request.id, input });
    else await store.dispatch("requests/create", input);
    toast.success(props.request ? "Request updated" : "Request submitted");
    emit("update:open", false);
    emit("saved");
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_PENDING") {
      toast.error(error.message);
      emit("update:open", false);
      emit("stale");
      return;
    }
    errors.value = error instanceof ApiError ? error.fields : {};
    failure.value = error instanceof ApiError ? error.message : "Something went wrong. Try again.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-card">
      <DialogHeader>
        <DialogTitle>{{ request ? "Edit request" : "New request" }}</DialogTitle>
        <DialogDescription>Your request stays pending until a validator decides.</DialogDescription>
      </DialogHeader>

      <p v-if="failure" role="alert" class="flex gap-2.5 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        <CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {{ failure }}
      </p>

      <form class="space-y-4" novalidate @submit.prevent="submit">
        <DateRangeField
          :start-date="form.startDate"
          :end-date="form.endDate"
          :start-error="errors.startDate"
          :end-error="errors.endDate"
          @change="setDates"
        />
        <CoverageInsight
          v-if="form.startDate && form.endDate && store.state.auth.user"
          :start-date="form.startDate"
          :end-date="form.endDate"
          :requester-id="store.state.auth.user.id"
        />
        <div class="space-y-2">
          <Label for="reason">Reason (optional)</Label>
          <Textarea id="reason" v-model="form.reason" rows="3" maxlength="500" dir="auto" class="bg-card" />
          <div class="flex justify-between gap-3 text-xs text-muted-foreground">
            <span class="text-destructive">{{ errors.reason }}</span>
            <span class="tabular-nums">{{ form.reason.length }}/500</span>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" class="bg-card" @click="emit('update:open', false)">Close</Button>
          <Button type="submit" :disabled="busy">
            <LoaderCircle v-if="busy" class="animate-spin" aria-hidden="true" />
            {{ request ? "Save changes" : "Submit request" }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
