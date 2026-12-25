<script setup lang="ts">
import { LoaderCircle } from "@lucide/vue";
import { ref, watch } from "vue";
import { toast } from "vue-sonner";
import { ApiError } from "@/api/client";
import type { Person } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatRange } from "@/lib/dates";
import { useStore } from "@/store";

/** Approve and reject for one pending request. `version` is the one on screen, so a later edit is not decided blindly. */
const props = defineProps<{ request: { id: string; version: number; startDate: string; endDate: string; requester: Person } }>();
/** The request is no longer as shown, whether the decision succeeded or the server refused it. */
const emit = defineEmits<{ changed: [] }>();

const store = useStore();
const rejecting = ref(false);
const comment = ref("");
const commentError = ref("");
const busy = ref(false);

watch(
  () => props.request.id,
  () => {
    rejecting.value = false;
    comment.value = "";
    commentError.value = "";
  },
);

async function decide(action: "approve" | "reject") {
  if (action === "reject" && !comment.value.trim()) {
    commentError.value = "Explain why you are rejecting";
    return;
  }
  busy.value = true;
  commentError.value = "";
  try {
    const { id, version } = props.request;
    await store.dispatch(`requests/${action}`, { id, version, comment: comment.value.trim() });
    toast.success(action === "approve" ? "Request approved" : "Request rejected");
    rejecting.value = false;
    emit("changed");
  } catch (error) {
    const apiError = error instanceof ApiError ? error : null;
    if (apiError?.fields.comment) {
      commentError.value = apiError.fields.comment;
      return;
    }
    toast.error(apiError?.message ?? "Something went wrong. Try again.");
    // Someone else got there first, or the owner edited it: show what is there now.
    if (apiError?.status === 409) {
      rejecting.value = false;
      emit("changed");
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <Button variant="outline" class="bg-card text-destructive" :disabled="busy" @click="rejecting = true">Reject</Button>
  <Button :disabled="busy" @click="decide('approve')">
    <LoaderCircle v-if="busy && !rejecting" class="animate-spin" aria-hidden="true" />
    Approve
  </Button>

  <Dialog v-model:open="rejecting">
    <DialogContent class="bg-card">
      <DialogHeader>
        <DialogTitle>Reject this request?</DialogTitle>
        <DialogDescription>
          <bdi>{{ request.requester.fullName }}</bdi>, {{ formatRange(request.startDate, request.endDate) }}. A rejection is final.
        </DialogDescription>
      </DialogHeader>
      <form class="space-y-4" novalidate @submit.prevent="decide('reject')">
        <div class="space-y-2">
          <Label for="rejection-comment">Comment (required)</Label>
          <Textarea
            id="rejection-comment"
            v-model="comment"
            rows="3"
            maxlength="500"
            dir="auto"
            class="bg-card"
            :aria-invalid="Boolean(commentError)"
            aria-describedby="rejection-comment-error"
          />
          <p id="rejection-comment-error" role="alert" class="text-sm text-destructive">{{ commentError }}</p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" class="bg-card" @click="rejecting = false">Keep pending</Button>
          <Button type="submit" class="bg-destructive hover:bg-destructive/90" :disabled="busy">
            <LoaderCircle v-if="busy" class="animate-spin" aria-hidden="true" />
            Reject request
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
