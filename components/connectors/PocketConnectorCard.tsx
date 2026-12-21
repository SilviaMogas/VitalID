"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";

type Note = { recordingId: string; summaryId: string; title: string; date: string | null; text: string; digest: string };
type Preview = Note & { approval: string };
type Entry = { recordingId: string; title: string; date: string | null };
type Status = { connected: boolean; webhookPath?: string; webhookConfigured?: boolean; webhookVerifiedAt?: string | null;
  checkedAt?: string | null; needsReconnect?: boolean; notes?: Note[]; pendingReview?: string[] };
const button = "press rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink-2 disabled:opacity-50";
const primary = "press rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
const field = "w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";

const copy = {
  en: {
    title: "Pocket · Private memory", intro: "Bring selected Pocket summaries into your personal wellbeing record. Nothing is shared with family, insurers, the community or Coach.",
    signIn: "Sign in to connect your own Pocket Pro account.", consent: "I authorize Vital ID to access my personal Pocket account to list recordings and read the summaries I choose. A personal key may grant broader access. Only approved summary text is saved; no audio or transcript is stored.",
    key: "Personal API key", connect: "Connect Pocket", keyHelp: "In Pocket, open Settings → Developer → API Keys. Use your personal key, not an organization key. Your account needs at least one recording you own.",
    connected: "Connected", reconnect: "Access stopped. Disconnect, then connect again with a new key.", refresh: "Check for updates", disconnect: "Disconnect & erase imported notes", confirmDisconnect: "Erase your Pocket connection and all imported notes from Vital ID? You must also revoke the key and delete the webhook in Pocket.",
    webhook: "Deletion and update notifications", setup: "Create a personal webhook in Pocket (Settings → Developer → Webhooks). Paste this destination, choose summary.completed, summary.updated, summary.regenerated and recording.deleted, and disable transcripts if Pocket offers that option.",
    secret: "Webhook signing secret", save: "Save secret", verified: "Signed notification received", waiting: "Waiting for the first signed notification", notSet: "Not configured. Deletions are checked when you open or refresh this panel, not in real time.", rotate: "Save the new secret if you rotate it in Pocket.",
    browse: "Choose recordings", next: "Next page", prev: "Previous page", noRecords: "No eligible recordings on this page.", preview: "Review summary", choose: "Approve an exact summary", participant: "I have permission from the people whose information appears in this summary, and I want to save this exact text privately.",
    approve: "Save to my private record", cancel: "Cancel", notes: "My saved notes", empty: "No notes saved. Review a Pocket summary and approve it to add it here.", remove: "Remove note", confirmRemove: "Remove this summary from Vital ID?", changed: "A previously saved summary changed. Review the recording again to approve the new version.", personal: "AI-generated personal note · not a medical finding",
    limit: "Up to 10 approved summaries. Refresh to check for missed notifications and revoked access.", checked: "Last checked", unavailable: "Pocket is not available yet. The server connection needs to be configured.", health: "Current health-data consent is required. Review consent in your account settings.", error: "Pocket could not complete the request. Please try again.", reauth: "Your Pocket key no longer works. Your imported notes are hidden; disconnect and reconnect.", conflict: "The connection or summary changed. Refresh and review again.", noSummary: "No completed compatible summary was found. Try another recording or check Pocket.", own: "Create a recording in your own personal Pocket account first.", rate: "Pocket's request limit was reached. Wait a minute and retry.", limitReached: "Remove a saved note before adding another.", loading: "Checking Pocket…",
  },
  ar: {
    title: "Pocket · الذاكرة الخاصة", intro: "أضف ملخصات Pocket التي تختارها إلى سجل العافية الشخصي. لا تتم مشاركتها مع العائلة أو شركات التأمين أو المجتمع أو المدرب.",
    signIn: "سجّل الدخول لربط حساب Pocket Pro الشخصي.", consent: "أوافق على وصول Vital ID إلى حساب Pocket الشخصي لعرض التسجيلات وقراءة الملخصات التي أختارها. قد يمنح المفتاح الشخصي وصولاً أوسع. نحفظ نص الملخص الموافق عليه فقط، دون الصوت أو النص المفرغ.",
    key: "مفتاح API الشخصي", connect: "ربط Pocket", keyHelp: "في Pocket افتح الإعدادات ← المطور ← مفاتيح API. استخدم مفتاحك الشخصي وليس مفتاح المؤسسة. يجب أن يكون لديك تسجيل واحد على الأقل تملكه.",
    connected: "متصل", reconnect: "توقف الوصول. ألغِ الربط ثم أعد الربط بمفتاح جديد.", refresh: "التحقق من التحديثات", disconnect: "إلغاء الربط وحذف الملاحظات المستوردة", confirmDisconnect: "هل تريد حذف الربط وجميع الملاحظات المستوردة من Vital ID؟ ألغِ المفتاح واحذف الـ webhook في Pocket أيضاً.",
    webhook: "إشعارات الحذف والتحديث", setup: "أنشئ webhook شخصياً في إعدادات المطور في Pocket. الصق الرابط وحدد الأحداث summary.completed وsummary.updated وsummary.regenerated وrecording.deleted وعطّل النصوص المفرغة إن أمكن.",
    secret: "سر توقيع webhook", save: "حفظ السر", verified: "تم استلام إشعار موقّع", waiting: "بانتظار أول إشعار موقّع", notSet: "غير مفعّل. نتحقق من الحذف عند فتح هذه اللوحة أو تحديثها وليس فوراً.", rotate: "احفظ السر الجديد إذا غيّرته في Pocket.",
    browse: "اختر التسجيلات", next: "الصفحة التالية", prev: "الصفحة السابقة", noRecords: "لا توجد تسجيلات مؤهلة في هذه الصفحة.", preview: "مراجعة الملخص", choose: "وافق على ملخص محدد", participant: "لدي إذن من الأشخاص الذين تظهر معلوماتهم في هذا الملخص، وأرغب في حفظ هذا النص بشكل خاص.",
    approve: "حفظ في سجلي الخاص", cancel: "إلغاء", notes: "ملاحظاتي المحفوظة", empty: "لا توجد ملاحظات محفوظة. راجع ملخص Pocket ووافق عليه لإضافته.", remove: "حذف الملاحظة", confirmRemove: "هل تريد حذف هذا الملخص من Vital ID؟", changed: "تغير ملخص محفوظ سابقاً. راجع التسجيل مرة أخرى للموافقة على النسخة الجديدة.", personal: "ملاحظة شخصية مولّدة بالذكاء الاصطناعي · ليست نتيجة طبية",
    limit: "يمكن حفظ 10 ملخصات. حدّث الصفحة للتحقق من الإشعارات المفقودة والوصول الملغى.", checked: "آخر تحقق", unavailable: "Pocket غير متاح بعد. يجب إعداد اتصال الخادم.", health: "الموافقة الحالية على البيانات الصحية مطلوبة. راجع إعدادات حسابك.", error: "تعذّر إكمال الطلب. حاول مرة أخرى.", reauth: "مفتاح Pocket لم يعد صالحاً. الملاحظات مخفية؛ ألغِ الربط وأعد الاتصال.", conflict: "تغير الاتصال أو الملخص. حدّث الصفحة وراجع مرة أخرى.", noSummary: "لم يتم العثور على ملخص مكتمل متوافق. جرّب تسجيلاً آخر أو تحقق من Pocket.", own: "أنشئ تسجيلاً في حساب Pocket الشخصي أولاً.", rate: "تم بلوغ حد الطلبات في Pocket. انتظر دقيقة وحاول مجدداً.", limitReached: "احذف ملاحظة محفوظة قبل إضافة أخرى.", loading: "جارٍ التحقق من Pocket…",
  },
};
type Copy = typeof copy.en;
function errorLabel(code: string, t: Copy) {
  const labels: Record<string, string> = { not_configured: t.unavailable, health_consent_required: t.health,
    reauth_required: t.reauth, connection_changed: t.conflict, preview_changed: t.conflict, recording_unavailable: t.conflict,
    summary_not_available: t.noSummary, own_recording_required: t.own, rate_limited: t.rate, note_limit: t.limitReached };
  return labels[code] || t.error;
}
async function request<T>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch("/api/connectors/pocket", { method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...data }) });
  const body = await res.json();
  if (!res.ok) throw new Error(typeof body.error === "string" ? body.error : "unknown");
  return body as T;
}

function MemberPocket({ t }: { t: Copy }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [previews, setPreviews] = useState<Preview[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [consent, setConsent] = useState(false);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await fn(); }
    catch (err) {
      setError(err instanceof Error ? err.message : "unknown");
      // Do not leave previous private data visible when validation fails.
      setPreviews([]); setEntries(null); setStatus(null);
    } finally { setBusy(false); }
  }, []);
  const refresh = useCallback(() => run(async () => {
    setPreviews([]); setEntries(null); setConfirmed(false);
    setStatus(await request<Status>("status"));
  }), [run]);
  useEffect(() => { void refresh(); }, [refresh]);
  // Reconcile while the member is viewing the panel; never interrupt an exact preview.
  useEffect(() => {
    if (busy || previews.length || !status?.connected || status.needsReconnect) return;
    const timer = window.setInterval(() => void run(async () => {
      setStatus(await request<Status>("status"));
    }), 60_000);
    return () => window.clearInterval(timer);
  }, [busy, previews.length, status?.connected, status?.needsReconnect, run]);

  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, key = new FormData(form).get("key");
    form.reset(); setConsent(false);
    void run(async () => setStatus(await request<Status>("connect", { key, consent })));
  }
  function saveWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, secret = new FormData(form).get("secret");
    form.reset();
    void run(async () => { setPreviews([]); setStatus(await request<Status>("webhook", { secret })); });
  }
  function browse(p: number) {
    void run(async () => {
      setPreviews([]); setConfirmed(false);
      const list = await request<{ entries: Entry[]; more: boolean }>("list", { page: p });
      setEntries(list.entries); setMore(list.more); setPage(p);
    });
  }
  function disconnect() {
    if (!window.confirm(t.confirmDisconnect)) return;
    void run(async () => {
      setStatus(await request<Status>("disconnect"));
      setEntries(null); setPreviews([]); setConfirmed(false);
    });
  }
  const date = (v: string | null | undefined) => v ? new Date(v).toLocaleDateString() : "";
  return <div className="space-y-4">
    {error && <p role="alert" className="rounded-xl border border-line bg-canvas p-3 text-sm">{errorLabel(error, t)}</p>}
    {busy && <p role="status" className="text-xs text-muted">{t.loading}</p>}
    {status?.connected === false && <form onSubmit={connect} className="space-y-3">
      <p className="text-xs text-muted">{t.keyHelp}</p>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} required className="mt-1"/><span>{t.consent}</span></label>
      <label className="block text-sm font-medium">{t.key}<input name="key" required type="password" autoComplete="off" maxLength={1024} className={field} dir="ltr"/></label>
      <button disabled={busy || !consent} className={primary}>{t.connect}</button>
    </form>}
    {status?.connected && <>
      <p className="text-sm font-semibold text-brand">{status.needsReconnect ? t.reconnect : t.connected}</p>
      {!status.needsReconnect && <>
        <details className="rounded-xl border border-line p-3 space-y-3">
          <summary className="cursor-pointer text-sm font-semibold">{t.webhook}</summary>
          <p className="text-xs text-muted">{status.webhookVerifiedAt ? t.verified : status.webhookConfigured ? t.waiting : t.notSet}</p>
          <p className="text-xs">{t.setup}</p>
          <input aria-label={t.webhook} readOnly value={typeof window === "undefined" ? status.webhookPath : window.location.origin + status.webhookPath} className={field} dir="ltr" onFocus={e => e.currentTarget.select()}/>
          <form onSubmit={saveWebhook} className="space-y-2">
            <label className="block text-sm font-medium">{t.secret}<input name="secret" required type="password" autoComplete="off" maxLength={1024} className={field} dir="ltr"/></label>
            <button className={button} disabled={busy}>{t.save}</button>
            <p className="text-xs text-muted">{t.rotate}</p>
          </form>
        </details>
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={busy} onClick={() => browse(1)}>{t.browse}</button>
          <button className={button} disabled={busy} onClick={refresh}>{t.refresh}</button>
        </div>
        {status.checkedAt && <p className="text-xs text-muted">{t.checked}: {date(status.checkedAt)}</p>}
        {entries && <div className="space-y-2 rounded-xl border border-line p-3">
          {!entries.length && <p className="text-sm text-muted">{t.noRecords}</p>}
          {entries.map(entry => <div key={entry.recordingId} className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
            <span className="text-sm break-words">{entry.title}<span className="block text-xs text-muted">{date(entry.date)}</span></span>
            <button className={button} disabled={busy} onClick={() => void run(async () => {
              setConfirmed(false); setPreviews((await request<{ previews: Preview[] }>("preview", { recordingId: entry.recordingId })).previews);
            })}>{t.preview}</button>
          </div>)}
          <div className="flex gap-2">
            <button className={button} disabled={busy || page === 1} onClick={() => browse(page - 1)}>{t.prev}</button>
            <button className={button} disabled={busy || !more} onClick={() => browse(page + 1)}>{t.next}</button>
          </div>
        </div>}
        {!!previews.length && <section className="space-y-3 rounded-xl border border-line p-3">
          <h3 className="font-semibold">{t.choose}</h3>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1"/><span>{t.participant}</span></label>
          {previews.map(note => <article key={note.summaryId} className="space-y-2 border-b border-line pb-3">
            <h4 className="font-semibold break-words">{note.title}</h4>
            <p className="whitespace-pre-wrap break-words text-sm max-h-72 overflow-auto" dir="auto">{note.text}</p>
            <button className={primary} disabled={busy || !confirmed} onClick={() => void run(async () => {
              setStatus(await request<Status>("approve", { recordingId: note.recordingId, summaryId: note.summaryId, approval: note.approval, participantConsent: true }));
              setPreviews([]); setConfirmed(false);
            })}>{t.approve}</button>
          </article>)}
          <button className={button} onClick={() => { setPreviews([]); setConfirmed(false); }}>{t.cancel}</button>
        </section>}
        <h3 className="font-semibold">{t.notes}</h3>
        {!!status.pendingReview?.length && <p className="text-sm text-muted">{t.changed}</p>}
        {!status.notes?.length && <p className="text-sm text-muted">{t.empty}</p>}
        {status.notes?.map(note => <article key={note.recordingId + ":" + note.summaryId} className="space-y-2 rounded-xl border border-line p-3">
          <h4 className="font-semibold break-words">{note.title}</h4>
          <p className="text-xs text-muted">{date(note.date)} · {t.personal}</p>
          <p className="whitespace-pre-wrap break-words text-sm max-h-72 overflow-auto" dir="auto">{note.text}</p>
          <button className={button} disabled={busy} onClick={() => {
            if (window.confirm(t.confirmRemove)) void run(async () => {
              setPreviews([]); setStatus(await request<Status>("remove", { recordingId: note.recordingId, summaryId: note.summaryId }));
            });
          }}>{t.remove}</button>
        </article>)}
        <p className="text-xs text-muted">{t.limit}</p>
      </>}
    </>}
    {(status?.connected || error) && <div className="flex flex-wrap gap-2">
      {error && <button disabled={busy} onClick={refresh} className={button}>{t.refresh}</button>}
      <button disabled={busy} onClick={disconnect} className={button}>{t.disconnect}</button>
    </div>}
  </div>;
}
export function PocketConnectorCard() {
  const { locale } = useLocale();
  const { status, account } = useAuth();
  const t = copy[locale === "ar" ? "ar" : "en"];
  return <section id="pocket-connection" className="surface scroll-mt-24 space-y-3 p-5">
    <h2 className="text-lg font-semibold">{t.title}</h2>
    <p className="text-sm text-muted">{t.intro}</p>
    {status === "member" && account ? <MemberPocket key={account.userId} t={t}/> : <p className="text-sm text-muted">{t.signIn}</p>}
  </section>;
}
