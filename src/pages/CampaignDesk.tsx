import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { TabsContent, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DashboardTabs,
  DashboardTabsList,
} from "@/components/dashboard/DashboardTabs";
import { Studio } from "@/components/campaign/Studio";
import SEOHead from "@/components/SEOHead";
import { toast } from "sonner";
import {
  BarChart3,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  MessageSquare,
  Palette,
  Plus,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";

type Ui = "fr" | "en" | "ar";
const T = {
  fr: {
    title: "Desk campagne",
    intro:
      "Campagne d'adhésion U.Psy et LSSPM : l'équipe, les tickets, l'assistant et les visuels au même endroit. Rien ne part sans validation.",
    chat: "Chat",
    tickets: "Tickets",
    approvals: "Validations",
    funnel: "Chiffres",
    studio: "Studio",
    general: "Général",
    write: "Écrire à l'équipe…",
    send: "Envoyer",
    ask: "Demander à l'assistant",
    thinking: "L'assistant réfléchit…",
    assistant: "Assistant",
    you: "Vous",
    noMessages:
      "Pas encore de message. Demandez par exemple : « Fais le point sur le funnel et propose le plan de la semaine. »",
    newTicket: "Nouveau ticket",
    ticketTitle: "Titre",
    create: "Créer",
    open: "Ouvrir le chat",
    cols: {
      todo: "À faire",
      doing: "En cours",
      review: "À relire",
      done: "Fait",
    },
    due: "Échéance",
    approve: "Valider et envoyer",
    reject: "Refuser",
    retry: "Envoyer",
    noActions:
      "Aucune proposition. L'assistant en crée quand vous lui demandez un email ou une publication.",
    segment: "Segment",
    recipients: "destinataires",
    network: "Réseau",
    notConnected: "non connecté",
    status: {
      proposed: "À valider",
      approved: "Validé",
      running: "En cours",
      done: "Envoyé",
      rejected: "Refusé",
      failed: "Échec",
    },
    sent: "Envoyé.",
    stats: {
      leads_lsspm: "Prospects Ligue",
      leads_specialist: "Prospects U.Psy",
      leads_7d: "Prospects (7 j)",
      applications_pending: "Candidatures en attente",
      applications_approved: "Candidatures acceptées",
      applications_7d: "Candidatures (7 j)",
      psychologists: "Psychologues",
      published: "Profils publiés",
      members_active: "Membres actifs",
      members_pending: "Adhésions en attente",
      payments_to_verify: "Paiements à vérifier",
      newsletter: "Abonnés newsletter",
      tickets_open: "Tickets ouverts",
      tickets_overdue: "Tickets en retard",
      actions_waiting: "Propositions à valider",
    },
    segments: "Taille des segments email",
    networks: "Réseaux connectés",
    networkHelp:
      "Pour publier, renseignez les secrets META_PAGE_ID, META_PAGE_TOKEN, META_IG_USER_ID (Facebook et Instagram) et LINKEDIN_ORG_ID, LINKEDIN_TOKEN dans les fonctions Supabase.",
    error: "Une erreur est survenue.",
  },
  en: {
    title: "Campaign desk",
    intro:
      "U.Psy and LSSPM membership campaign: the team, tickets, assistant and visuals in one place. Nothing is sent without approval.",
    chat: "Chat",
    tickets: "Tickets",
    approvals: "Approvals",
    funnel: "Numbers",
    studio: "Studio",
    general: "General",
    write: "Write to the team…",
    send: "Send",
    ask: "Ask the assistant",
    thinking: "The assistant is thinking…",
    assistant: "Assistant",
    you: "You",
    noMessages:
      'No messages yet. Try: "Review the funnel and propose this week\'s plan."',
    newTicket: "New ticket",
    ticketTitle: "Title",
    create: "Create",
    open: "Open chat",
    cols: { todo: "To do", doing: "Doing", review: "Review", done: "Done" },
    due: "Due",
    approve: "Approve and send",
    reject: "Reject",
    retry: "Send",
    noActions:
      "No proposals. The assistant creates them when you ask for an email or a post.",
    segment: "Segment",
    recipients: "recipients",
    network: "Network",
    notConnected: "not connected",
    status: {
      proposed: "To approve",
      approved: "Approved",
      running: "Sending",
      done: "Sent",
      rejected: "Rejected",
      failed: "Failed",
    },
    sent: "Sent.",
    stats: {
      leads_lsspm: "League leads",
      leads_specialist: "U.Psy leads",
      leads_7d: "Leads (7 d)",
      applications_pending: "Pending applications",
      applications_approved: "Approved applications",
      applications_7d: "Applications (7 d)",
      psychologists: "Psychologists",
      published: "Published profiles",
      members_active: "Active members",
      members_pending: "Pending memberships",
      payments_to_verify: "Payments to verify",
      newsletter: "Newsletter subscribers",
      tickets_open: "Open tickets",
      tickets_overdue: "Overdue tickets",
      actions_waiting: "Proposals to approve",
    },
    segments: "Email segment sizes",
    networks: "Connected networks",
    networkHelp:
      "To post, set META_PAGE_ID, META_PAGE_TOKEN, META_IG_USER_ID (Facebook and Instagram) and LINKEDIN_ORG_ID, LINKEDIN_TOKEN in the Supabase function secrets.",
    error: "Something went wrong.",
  },
  ar: {
    title: "مكتب الحملة",
    intro:
      "حملة الانخراط في U.Psy والرابطة: الفريق والتذاكر والمساعد والتصاميم في مكان واحد. لا يُرسل شيء دون موافقة.",
    chat: "المحادثة",
    tickets: "التذاكر",
    approvals: "الموافقات",
    funnel: "الأرقام",
    studio: "الاستوديو",
    general: "عام",
    write: "اكتب للفريق…",
    send: "إرسال",
    ask: "اسأل المساعد",
    thinking: "المساعد يفكر…",
    assistant: "المساعد",
    you: "أنت",
    noMessages:
      "لا توجد رسائل بعد. جرّب: «راجع الأرقام واقترح خطة هذا الأسبوع».",
    newTicket: "تذكرة جديدة",
    ticketTitle: "العنوان",
    create: "إنشاء",
    open: "فتح المحادثة",
    cols: {
      todo: "للإنجاز",
      doing: "قيد الإنجاز",
      review: "للمراجعة",
      done: "منجز",
    },
    due: "الموعد",
    approve: "الموافقة والإرسال",
    reject: "رفض",
    retry: "إرسال",
    noActions: "لا توجد اقتراحات. ينشئها المساعد عندما تطلب بريدًا أو منشورًا.",
    segment: "الفئة",
    recipients: "مستلم",
    network: "الشبكة",
    notConnected: "غير متصلة",
    status: {
      proposed: "بانتظار الموافقة",
      approved: "موافق عليه",
      running: "قيد الإرسال",
      done: "أُرسل",
      rejected: "مرفوض",
      failed: "فشل",
    },
    sent: "أُرسل.",
    stats: {
      leads_lsspm: "مهتمون بالرابطة",
      leads_specialist: "مهتمون بـ U.Psy",
      leads_7d: "مهتمون (7 أيام)",
      applications_pending: "ترشيحات معلقة",
      applications_approved: "ترشيحات مقبولة",
      applications_7d: "ترشيحات (7 أيام)",
      psychologists: "الأخصائيون",
      published: "ملفات منشورة",
      members_active: "أعضاء نشطون",
      members_pending: "انخراطات معلقة",
      payments_to_verify: "مدفوعات للتحقق",
      newsletter: "مشتركو النشرة",
      tickets_open: "تذاكر مفتوحة",
      tickets_overdue: "تذاكر متأخرة",
      actions_waiting: "اقتراحات للموافقة",
    },
    segments: "أحجام فئات البريد",
    networks: "الشبكات المتصلة",
    networkHelp:
      "للنشر، أضف META_PAGE_ID وMETA_PAGE_TOKEN وMETA_IG_USER_ID (فيسبوك وإنستغرام) وLINKEDIN_ORG_ID وLINKEDIN_TOKEN في أسرار دوال Supabase.",
    error: "حدث خطأ.",
  },
} as const;

type Message = {
  id: string;
  ticket_id: string | null;
  author_id: string | null;
  to_assistant: boolean;
  body: string;
  created_at: string;
};
type Ticket = {
  id: string;
  title: string;
  body: string;
  status: "todo" | "doing" | "review" | "done";
  priority: string;
  channel: string;
  team: string;
  due_on: string | null;
};
type I18n = { fr: string; ar: string; en: string };
type Payload = {
  segment?: string;
  partner?: string;
  subject?: I18n;
  body?: I18n;
  cta_label?: I18n;
  cta_url?: string;
  network?: string;
  caption?: string;
  link?: string;
};
type Action = {
  id: string;
  ticket_id: string | null;
  kind: "email_segment" | "social_post";
  title: string;
  payload: Payload;
  status: keyof (typeof T)["fr"]["status"];
  result: ({ error?: string } & Record<string, unknown>) | null;
  created_at: string;
};
type Funnel = Record<string, number> & { segments?: Record<string, number> };

const STATUSES: Ticket["status"][] = ["todo", "doing", "review", "done"];

function errMessage(e: unknown, fallback: string) {
  return e instanceof Error && e.message ? e.message : fallback;
}

export default function CampaignDesk() {
  const { locale } = useLocale();
  const ui: Ui = locale === "en" ? "en" : locale === "ar" ? "ar" : "fr";
  const t = T[ui];
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState("chat");
  const [thread, setThread] = useState<string>("general");
  const ticketId = thread === "general" ? null : thread;
  const instance = useId();

  const messages = useQuery({
    queryKey: ["campaign-messages", thread],
    queryFn: async () => {
      let q = supabase
        .from("campaign_messages")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(200);
      q = ticketId ? q.eq("ticket_id", ticketId) : q.is("ticket_id", null);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Message[];
    },
  });
  const tickets = useQuery({
    queryKey: ["campaign-tickets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaign_tickets")
        .select("id, title, body, status, priority, channel, team, due_on")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Ticket[];
    },
  });
  const actions = useQuery({
    queryKey: ["campaign-actions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaign_actions")
        .select(
          "id, ticket_id, kind, title, payload, status, result, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Action[];
    },
  });
  const funnel = useQuery({
    queryKey: ["campaign-funnel"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("campaign_funnel");
      if (error) throw error;
      return (data ?? {}) as Funnel;
    },
  });
  const networks = useQuery({
    queryKey: ["campaign-networks"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("campaign-desk", {
        body: { action: "status" },
      });
      if (error) throw error;
      return (data?.networks ?? {}) as Record<string, boolean>;
    },
    staleTime: 5 * 60_000,
  });
  const names = useQuery({
    queryKey: ["campaign-names", messages.data?.map((m) => m.author_id).join()],
    enabled: !!messages.data?.length,
    queryFn: async () => {
      const ids = [
        ...new Set(messages.data!.map((m) => m.author_id).filter(Boolean)),
      ] as string[];
      if (!ids.length) return {} as Record<string, string>;
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", ids);
      return Object.fromEntries(
        (data ?? []).map((p) => [p.id, p.full_name ?? ""]),
      ) as Record<string, string>;
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel(`campaign-desk:${instance}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "campaign_messages" },
        () => qc.invalidateQueries({ queryKey: ["campaign-messages"] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "campaign_actions" },
        () => {
          qc.invalidateQueries({ queryKey: ["campaign-actions"] });
          qc.invalidateQueries({ queryKey: ["campaign-funnel"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [qc, instance]);

  const ask = useMutation({
    mutationFn: async (forTicket: string | null) => {
      const { data, error } = await supabase.functions.invoke("campaign-desk", {
        body: { action: "chat", ticket_id: forTicket },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["campaign-messages"] });
      qc.invalidateQueries({ queryKey: ["campaign-tickets"] });
      qc.invalidateQueries({ queryKey: ["campaign-actions"] });
      qc.invalidateQueries({ queryKey: ["campaign-funnel"] });
    },
    onError: (e) => toast.error(errMessage(e, t.error)),
  });

  const post = async (
    body: string,
    toAssistant: boolean,
    forTicket = ticketId,
  ) => {
    const text = body.trim();
    if (!text || !user) return;
    const { error } = await supabase.from("campaign_messages").insert({
      ticket_id: forTicket,
      author_id: user.id,
      to_assistant: toAssistant,
      body: text,
    });
    if (error) {
      toast.error(t.error);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["campaign-messages"] });
    if (toAssistant) await ask.mutateAsync(forTicket).catch(() => undefined);
  };

  const waiting =
    actions.data?.filter((a) => a.status === "proposed").length ?? 0;

  return (
    <div
      className="container mx-auto max-w-7xl space-y-6 px-4 py-8"
      dir={ui === "ar" ? "rtl" : "ltr"}
    >
      <SEOHead path="/campaign-desk" title={t.title} description={t.intro} />
      <header className="space-y-2">
        <h1 className="font-display text-3xl">{t.title}</h1>
        <p className="max-w-3xl text-muted-foreground">{t.intro}</p>
      </header>

      <DashboardTabs value={tab} onValueChange={setTab}>
        <DashboardTabsList>
          <TabsTrigger value="chat" className="gap-2">
            <MessageSquare className="h-4 w-4" />
            {t.chat}
          </TabsTrigger>
          <TabsTrigger value="tickets" className="gap-2">
            <ClipboardList className="h-4 w-4" />
            {t.tickets}
          </TabsTrigger>
          <TabsTrigger value="approvals" className="gap-2">
            <ShieldCheck className="h-4 w-4" />
            {t.approvals}
            {waiting > 0 && (
              <Badge className="ms-1 h-5 px-1.5">{waiting}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="funnel" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            {t.funnel}
          </TabsTrigger>
          <TabsTrigger value="studio" className="gap-2">
            <Palette className="h-4 w-4" />
            {t.studio}
          </TabsTrigger>
        </DashboardTabsList>

        <TabsContent value="chat">
          <ChatPanel
            t={t}
            thread={thread}
            setThread={setThread}
            tickets={tickets.data ?? []}
            messages={messages.data ?? []}
            loading={messages.isLoading}
            names={names.data ?? {}}
            me={user?.id}
            thinking={ask.isPending}
            onSend={post}
          />
        </TabsContent>

        <TabsContent value="tickets">
          <TicketBoard
            t={t}
            tickets={tickets.data ?? []}
            userId={user?.id}
            onOpen={(id) => {
              setThread(id);
              setTab("chat");
            }}
          />
        </TabsContent>

        <TabsContent value="approvals">
          <Approvals
            t={t}
            actions={actions.data ?? []}
            funnel={funnel.data}
            networks={networks.data ?? {}}
          />
        </TabsContent>

        <TabsContent value="funnel">
          <FunnelPanel
            t={t}
            funnel={funnel.data}
            networks={networks.data}
            loading={funnel.isLoading}
          />
        </TabsContent>

        <TabsContent value="studio">
          <Studio
            ui={ui}
            onAskAssistant={async (text) => {
              setThread("general");
              await post(text, true, null);
            }}
          />
        </TabsContent>
      </DashboardTabs>
    </div>
  );
}

type Tr = (typeof T)[Ui];

function ChatPanel({
  t,
  thread,
  setThread,
  tickets,
  messages,
  loading,
  names,
  me,
  thinking,
  onSend,
}: {
  t: Tr;
  thread: string;
  setThread: (v: string) => void;
  tickets: Ticket[];
  messages: Message[];
  loading: boolean;
  names: Record<string, string>;
  me?: string;
  thinking: boolean;
  onSend: (body: string, toAssistant: boolean) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, thinking]);

  const send = async (toAssistant: boolean) => {
    const text = draft;
    setDraft("");
    await onSend(text, toAssistant);
  };

  return (
    <Card className="flex flex-col gap-4 p-4">
      <Select value={thread} onValueChange={setThread}>
        <SelectTrigger className="sm:max-w-md">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="general"># {t.general}</SelectItem>
          {tickets
            .filter((x) => x.status !== "done" || x.id === thread)
            .map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.title}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>

      <div className="max-h-[60vh] min-h-[40vh] space-y-3 overflow-y-auto overscroll-contain rounded-lg bg-muted/40 p-3">
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : !messages.length ? (
          <p className="text-sm text-muted-foreground">{t.noMessages}</p>
        ) : (
          messages.map((m) => {
            const bot = m.author_id === null;
            const mine = m.author_id === me;
            return (
              <div
                key={m.id}
                className={`flex ${mine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm shadow-sm ${
                    bot
                      ? "border border-primary/40 bg-background"
                      : mine
                        ? "bg-primary text-primary-foreground"
                        : "bg-background"
                  }`}
                >
                  <p className="mb-1 flex items-center gap-1 text-xs font-semibold opacity-70">
                    {bot && <Bot className="h-3 w-3" />}
                    {bot
                      ? t.assistant
                      : mine
                        ? t.you
                        : names[m.author_id!] || "—"}
                    {m.to_assistant && (
                      <span aria-hidden>
                        → <Bot className="inline h-3 w-3" />
                      </span>
                    )}
                  </p>
                  {m.body}
                </div>
              </div>
            );
          })
        )}
        {thinking && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {t.thinking}
          </p>
        )}
        <div ref={end} />
      </div>

      <Textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={t.write}
        rows={3}
        maxLength={8000}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(false);
        }}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          disabled={!draft.trim()}
          onClick={() => send(false)}
        >
          <Send className="me-2 h-4 w-4" /> {t.send}
        </Button>
        <Button disabled={!draft.trim() || thinking} onClick={() => send(true)}>
          <Bot className="me-2 h-4 w-4" /> {t.ask}
        </Button>
      </div>
    </Card>
  );
}

function TicketBoard({
  t,
  tickets,
  userId,
  onOpen,
}: {
  t: Tr;
  tickets: Ticket[];
  userId?: string;
  onOpen: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("email");
  const today = new Date().toISOString().slice(0, 10);

  const refresh = () =>
    qc.invalidateQueries({ queryKey: ["campaign-tickets"] });
  const create = async () => {
    if (!title.trim()) return;
    const { error } = await supabase
      .from("campaign_tickets")
      .insert({ title: title.trim(), channel, created_by: userId ?? null });
    if (error) return toast.error(t.error);
    setTitle("");
    void refresh();
  };
  const move = async (tk: Ticket, dir: -1 | 1) => {
    const next = STATUSES[STATUSES.indexOf(tk.status) + dir];
    if (!next) return;
    const { error } = await supabase
      .from("campaign_tickets")
      .update({ status: next })
      .eq("id", tk.id);
    if (error) toast.error(t.error);
    void refresh();
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-2 p-4 sm:flex-row">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`${t.newTicket} — ${t.ticketTitle}`}
          maxLength={200}
          onKeyDown={(e) => e.key === "Enter" && create()}
        />
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger className="sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[
              "email",
              "instagram",
              "facebook",
              "linkedin",
              "whatsapp",
              "event",
              "press",
              "other",
            ].map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={create} disabled={!title.trim()}>
          <Plus className="me-2 h-4 w-4" /> {t.create}
        </Button>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STATUSES.map((s) => {
          const list = tickets.filter((x) => x.status === s);
          return (
            <section key={s} className="space-y-2 rounded-xl bg-muted/40 p-3">
              <h3 className="flex items-center justify-between text-sm font-semibold">
                {t.cols[s]} <Badge variant="secondary">{list.length}</Badge>
              </h3>
              {list.map((tk) => {
                const late =
                  tk.due_on && tk.due_on < today && tk.status !== "done";
                return (
                  <Card key={tk.id} className="space-y-2 p-3">
                    <p className="text-sm font-medium">{tk.title}</p>
                    {tk.body && (
                      <p className="line-clamp-3 text-xs text-muted-foreground">
                        {tk.body}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1 text-xs">
                      <Badge variant="outline">{tk.channel}</Badge>
                      <Badge variant="outline">
                        {tk.team === "league" ? "LSSPM" : "U.Psy"}
                      </Badge>
                      {tk.priority === "high" && (
                        <Badge variant="destructive">!</Badge>
                      )}
                      {tk.due_on && (
                        <Badge variant={late ? "destructive" : "secondary"}>
                          {t.due} {tk.due_on}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="px-2 text-xs"
                        onClick={() => onOpen(tk.id)}
                      >
                        <MessageSquare className="me-1 h-3 w-3" /> {t.open}
                      </Button>
                      <div className="flex">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="←"
                          disabled={s === "todo"}
                          onClick={() => move(tk, -1)}
                        >
                          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="→"
                          disabled={s === "done"}
                          onClick={() => move(tk, 1)}
                        >
                          <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Approvals({
  t,
  actions,
  funnel,
  networks,
}: {
  t: Tr;
  actions: Action[];
  funnel?: Funnel;
  networks: Record<string, boolean>;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [lang, setLang] = useState<"fr" | "ar" | "en">("fr");

  const run = async (a: Action) => {
    const { data, error } = await supabase.functions.invoke("campaign-desk", {
      body: { action: "execute", action_id: a.id },
    });
    if (error || data?.error) throw new Error(data?.error ?? error?.message);
    if (data?.status === "failed")
      throw new Error(data?.result?.error ?? t.error);
  };
  const decide = async (a: Action, approve: boolean) => {
    setBusy(a.id);
    try {
      if (a.status === "proposed") {
        const { error } = await supabase.rpc("campaign_decide_action", {
          _id: a.id,
          _approve: approve,
        });
        if (error) throw error;
      }
      if (approve) {
        await run(a);
        toast.success(t.sent);
      }
    } catch (e) {
      toast.error(errMessage(e, t.error));
    } finally {
      setBusy(null);
      void qc.invalidateQueries({ queryKey: ["campaign-actions"] });
    }
  };

  if (!actions.length)
    return (
      <Card className="p-6 text-sm text-muted-foreground">{t.noActions}</Card>
    );
  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-1">
        {(["fr", "ar", "en"] as const).map((l) => (
          <Button
            key={l}
            size="sm"
            variant={l === lang ? "default" : "outline"}
            onClick={() => setLang(l)}
          >
            {l.toUpperCase()}
          </Button>
        ))}
      </div>
      {actions.map((a) => {
        const p = a.payload ?? {};
        const size =
          a.kind === "email_segment"
            ? funnel?.segments?.[p.segment ?? ""]
            : undefined;
        return (
          <Card key={a.id} className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-medium">{a.title}</h3>
              <Badge
                variant={
                  a.status === "failed" || a.status === "rejected"
                    ? "destructive"
                    : a.status === "done"
                      ? "secondary"
                      : "default"
                }
              >
                {t.status[a.status]}
              </Badge>
            </div>
            {a.kind === "email_segment" ? (
              <div className="space-y-2 text-sm">
                <p className="text-muted-foreground">
                  {t.segment}: <strong>{p.segment}</strong>
                  {typeof size === "number" && ` · ${size} ${t.recipients}`}
                  {p.partner === "lsspm" && " · LSSPM"}
                </p>
                <div
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  className="space-y-2 rounded-lg border bg-muted/30 p-3"
                >
                  <p className="font-semibold">{p.subject?.[lang]}</p>
                  <p className="whitespace-pre-wrap">{p.body?.[lang]}</p>
                  <p>
                    <span className="inline-block rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground">
                      {p.cta_label?.[lang]}
                    </span>{" "}
                    <span className="text-xs text-muted-foreground" dir="ltr">
                      {p.cta_url}
                    </span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <p className="text-muted-foreground">
                  {t.network}: <strong>{p.network}</strong>
                  {networks[p.network ?? ""] === false && (
                    <span className="text-destructive">
                      {" "}
                      ({t.notConnected})
                    </span>
                  )}
                </p>
                <p className="whitespace-pre-wrap rounded-lg border bg-muted/30 p-3">
                  {p.caption}
                </p>
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {p.link}
                </p>
              </div>
            )}
            {a.result && (
              <pre
                className="overflow-x-auto rounded bg-muted p-2 text-xs"
                dir="ltr"
              >
                {JSON.stringify(a.result, null, 1)}
              </pre>
            )}
            {(a.status === "proposed" || a.status === "approved") && (
              <div className="flex flex-wrap justify-end gap-2">
                {a.status === "proposed" && (
                  <Button
                    variant="outline"
                    disabled={busy === a.id}
                    onClick={() => decide(a, false)}
                  >
                    <X className="me-2 h-4 w-4" /> {t.reject}
                  </Button>
                )}
                <Button
                  disabled={busy === a.id}
                  onClick={() => decide(a, true)}
                >
                  {busy === a.id ? (
                    <Loader2 className="me-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="me-2 h-4 w-4" />
                  )}
                  {a.status === "approved" ? t.retry : t.approve}
                </Button>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function FunnelPanel({
  t,
  funnel,
  networks,
  loading,
}: {
  t: Tr;
  funnel?: Funnel;
  networks?: Record<string, boolean>;
  loading: boolean;
}) {
  const keys = useMemo(
    () => Object.keys(t.stats) as (keyof Tr["stats"])[],
    [t],
  );
  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {keys.map((k) => (
          <Card key={k} className="p-4">
            <p className="text-xs text-muted-foreground">{t.stats[k]}</p>
            <p className="font-display text-3xl">{funnel?.[k] ?? 0}</p>
          </Card>
        ))}
      </div>
      <Card className="space-y-3 p-4">
        <h3 className="font-medium">{t.segments}</h3>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(funnel?.segments ?? {}).map(([k, v]) => (
            <li
              key={k}
              className="flex justify-between rounded border px-3 py-2 text-sm"
            >
              <code>{k}</code> <strong>{v}</strong>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="space-y-3 p-4">
        <h3 className="font-medium">{t.networks}</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(networks ?? {}).map(([k, v]) => (
            <Badge key={k} variant={v ? "default" : "outline"}>
              {k} {v ? "✓" : `· ${t.notConnected}`}
            </Badge>
          ))}
        </div>
        {networks && Object.values(networks).some((v) => !v) && (
          <p className="text-xs text-muted-foreground">{t.networkHelp}</p>
        )}
      </Card>
    </div>
  );
}
