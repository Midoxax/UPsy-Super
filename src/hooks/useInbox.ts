import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { reviewCall, type InboxItem } from "@/lib/inbox/inbox";

const KEY = ["inbox"] as const;

export function useInboxItems() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<InboxItem[]> => {
      const { data, error } = await supabase.rpc("inbox_items");
      if (error) throw error;
      return (data ?? []) as InboxItem[];
    },
    // A shared queue: keep it fresh while the page is open.
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: (n, err: { code?: string }) => err?.code !== "42501" && n < 2,
  });
}

export function useInboxTeam(enabled: boolean) {
  return useQuery({
    queryKey: ["inbox-team"],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("inbox_team");
      if (error) throw error;
      return data ?? [];
    },
  });
}

type Triage = {
  item: Pick<InboxItem, "kind" | "item_id">;
  assignee?: string | null;
  clearAssignee?: boolean;
  note?: string | null;
  done?: boolean | null;
};

export function useInboxTriage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Triage) => {
      const { error } = await supabase.rpc("inbox_triage_set", {
        _kind: t.item.kind,
        _item: t.item.item_id,
        _assignee: t.assignee ?? undefined,
        _clear_assignee: t.clearAssignee ?? false,
        // An empty string clears the note; undefined leaves it.
        _note: t.note === undefined ? undefined : (t.note ?? ""),
        _done: t.done ?? undefined,
      });
      if (error) throw error;
    },
    // Done items leave the list at once; a failure brings them back.
    onMutate: async (t) => {
      if (!t.done) return;
      await qc.cancelQueries({ queryKey: KEY });
      const prev = qc.getQueryData<InboxItem[]>(KEY);
      qc.setQueryData<InboxItem[]>(KEY, (list) =>
        (list ?? []).filter(
          (i) => !(i.kind === t.item.kind && i.item_id === t.item.item_id),
        ),
      );
      return { prev };
    },
    onError: (_e, _t, ctx) => {
      if (ctx?.prev) qc.setQueryData(KEY, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useInboxReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (r: {
      item: InboxItem;
      ok: boolean;
      note: string | null;
    }) => {
      const call = reviewCall(r.item, r.ok, r.note);
      if (!call) throw new Error("not reviewable here");
      // The review functions are typed one by one; the mapping in
      // reviewCall is unit-tested against their argument names.
      const { error } = await supabase.rpc(
        call.fn as "verify_webinar_payment",
        call.args as never,
      );
      if (error) throw error;
    },
    onSuccess: (_d, r) =>
      qc.setQueryData<InboxItem[]>(KEY, (list) =>
        (list ?? []).filter(
          (i) => !(i.kind === r.item.kind && i.item_id === r.item.item_id),
        ),
      ),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
