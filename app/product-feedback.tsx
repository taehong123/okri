"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, MessageSquareText, RefreshCw, X } from "lucide-react";
import { getClientLocale, useLanguage } from "@/lib/client-language";
import { feedbackCopy } from "@/lib/product-feedback-copy";
import type { FeedbackCategory, FeedbackPage, FeedbackStatus, FeedbackThread } from "@/lib/product-feedback";
import { OverlayDialog } from "./overlay-dialog";
import "./product-feedback.css";

const endpoint = "/api/product-feedback";
const categories: FeedbackCategory[] = ["idea", "issue", "question", "pilot"];
const statuses: FeedbackStatus[] = ["open", "reopened", "replied", "resolved"];
type Copy = typeof feedbackCopy.ko;
type Action = "create" | "reply" | "reopen" | "helpful" | "read";
type Mode = "pilot" | "write" | "history" | "inbox";
function time(value: string) {
  return new Date(value).toLocaleString(getClientLocale(), { dateStyle: "medium", timeStyle: "short" });
}

async function request<T>(query: string, init?: RequestInit): Promise<T> {
  const response = await fetch(endpoint + query, { cache: "no-store", ...init });
  if (!response.ok) throw response.status;
  return response.json();
}

function errorMessage(copy: Copy, status: unknown) {
  if (status === 401 || status === 403 || status === 404) return copy.denied;
  if (status === 409) return copy.conflict;
  if (status === 429) return copy.limit;
  return copy.failed;
}

export function ProductFeedback({ pilot = false, onPilotClose }: { pilot?: boolean; onPilotClose?: () => void }) {
  const copy = feedbackCopy[useLanguage().language];
  const [mode, setMode] = useState<Mode | null>(null);
  const [unread, setUnread] = useState(0);
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++latest.current;
    try {
      const data = await request<{ unread: number }>("?summary=1");
      if (latest.current === sequence) setUnread(data.unread);
    } catch { /* A transient badge failure should not interrupt work. */ }
  }, []);

  useEffect(() => {
    const onFocus = () => { if (!document.hidden) void refresh(); };
    const onOpen = () => setMode(previous => previous ?? "write");
    const first = window.requestAnimationFrame(onFocus);
    window.addEventListener("focus", onFocus);
    window.addEventListener("okri:feedback", onOpen);
    const timer = window.setInterval(onFocus, 120000);
    return () => {
      window.cancelAnimationFrame(first);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("okri:feedback", onOpen);
      window.clearInterval(timer);
    };
  }, [refresh]);
  useEffect(() => {
    if (!pilot) return;
    const frame = window.requestAnimationFrame(() => setMode(previous => previous ?? "pilot"));
    return () => window.cancelAnimationFrame(frame);
  }, [pilot]);

  function close() {
    const url = new URL(window.location.href);
    if (url.searchParams.get("pilot") === "1") {
      url.searchParams.delete("pilot");
      window.history.replaceState(window.history.state, "", url);
    }
    setMode(null);
    if (pilot) onPilotClose?.();
    void refresh();
  }
  return <>
    <button type="button" className="nav-item product-feedback-trigger" aria-haspopup="dialog"
      onClick={() => setMode(unread ? "history" : "write")}>
      <MessageSquareText size={17} aria-hidden="true" />
      <span>{copy.entry}</span>
      {unread > 0 && <b className="feedback-count"><span className="sr-only">{copy.unread} </span>{unread}</b>}
    </button>
    {mode && createPortal(<FeedbackView mode={mode} onClose={close} unread={unread} refresh={refresh} />, document.body)}
  </>;
}

export function FeedbackInbox() {
  return <FeedbackView mode="inbox" />;
}

function FeedbackView({ mode, onClose, unread = 0, refresh }: {
  mode: Mode; onClose?: () => void; unread?: number; refresh?: () => void;
}) {
  const copy = feedbackCopy[useLanguage().language];
  const inbox = mode === "inbox";
  const [category, setCategory] = useState<FeedbackCategory>(mode === "pilot" ? "pilot" : "idea");
  const [writing, setWriting] = useState(mode === "write" || mode === "pilot");
  const [filter, setFilter] = useState<FeedbackStatus | "">("");
  const [selected, setSelected] = useState<FeedbackThread | null>(null);
  const [draft, setDraft] = useState("");
  const [followup, setFollowup] = useState("");
  const [reopening, setReopening] = useState(false);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const retry = useRef<{ key: string; requestId: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const title = inbox ? copy.inbox : writing && category === "pilot" ? copy.pilot : copy.entry;
  const editable = selected?.status === "open" || selected?.status === "reopened";
  const activeDraft = Boolean(followup.trim());
  const dirty = Boolean(draft.trim()) || activeDraft;

  const show = useCallback((thread: FeedbackThread | null, write = false) => {
    setSelected(thread);
    setWriting(write);
    setNotice("");
    setFailure(null);
    setReopening(false);
    setFollowup("");
    requestAnimationFrame(() => heading.current?.focus());
  }, []);

  async function save(action: Action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure(null);
    setNotice("");
    const data = action === "create" ? { action, category, message: draft }
      : { action, id: selected?.id, version: selected?.version, message: followup };
    const key = JSON.stringify(data);
    // Keep the same key while retrying a failed response, but never reuse it for edited text.
    try {
      if (retry.current?.key !== key) retry.current = { key, requestId: crypto.randomUUID() };
      const { thread } = await request<{ thread: FeedbackThread }>("", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, requestId: retry.current.requestId }),
      });
      retry.current = null;
      if (action === "create") { setDraft(""); setCategory("idea"); }
      show(thread);
      if (action === "create") setNotice(copy.sent);
      if (action === "reply") setNotice(copy.operatorSent);
      refresh?.();
    } catch (error) { setFailure(error); }
    finally { lock.current = false; setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(writing ? "create" : inbox ? "reply" : "reopen");
  }

  function panel(close?: () => void) {
    return <section className={inbox ? "product-feedback feedback-inbox" : "product-feedback feedback-panel"}>
      <header className="feedback-row">
        <h2 tabIndex={-1} ref={heading}>{title}</h2>
        {close && <button className="icon-button" type="button" disabled={busy} aria-label={copy.close} onClick={close}><X size={18} /></button>}
      </header>
      {!inbox && <div className="feedback-tabs">
        <button type="button" aria-pressed={writing} disabled={busy || activeDraft} onClick={() => show(null, true)}>{copy.compose}</button>
        <button type="button" aria-pressed={!writing} disabled={busy || activeDraft} onClick={() => show(null)}>
          {copy.history}{unread > 0 && <b className="feedback-count">{unread}</b>}
        </button>
      </div>}
      {notice && <p role="status" className="feedback-note">{notice}</p>}
      {writing ? <form onSubmit={submit} className="feedback-form">
        <label>{copy.category}
          <select value={category} disabled={busy} onChange={e => setCategory(e.target.value as FeedbackCategory)}>
            {categories.map(kind => <option key={kind} value={kind}>{copy[kind]}</option>)}
          </select>
        </label>
        <label>{copy.message}
          {category === "pilot" && <span className="feedback-note">{copy.pilotPrompt}</span>}
          <textarea rows={5} maxLength={2000} required value={draft} disabled={busy}
            onChange={e => setDraft(e.target.value)} placeholder={category === "pilot" ? undefined : copy.prompt} />
        </label>
        <p className="feedback-note">{copy.privacy}</p>
        <footer className="feedback-row">
          <span className="feedback-note">{draft.length} / 2000</span>
          <button type="submit" className="primary-action" disabled={busy || !draft.trim()} aria-busy={busy}>
            {category === "pilot" ? copy.apply : copy.send}
          </button>
        </footer>
      </form> : selected ? <>
        <div className="feedback-row">
          <button type="button" className="secondary" disabled={busy || activeDraft} onClick={() => show(null)}>
            <ArrowLeft size={16} aria-hidden="true" />{copy.back}
          </button>
          <span className="feedback-note">{copy[selected.category]} · {copy[selected.status]}</span>
        </div>
        <div className="feedback-thread">
          <Message author={inbox ? copy.received : copy.mine} at={selected.createdAt} message={selected.message} />
          {selected.history.map((event, index) => <Message key={index} at={event.at}
            author={event.action === "reply" ? copy.support : inbox ? copy.received : copy.mine}
            message={event.action === "helpful" ? copy.helpful : event.message || copy.reopen} />)}
        </div>
        {selected.unread && !reopening && <button className="secondary" type="button" disabled={busy} onClick={() => void save("read")}>
          <Check size={16} aria-hidden="true" />{copy.mark}
        </button>}
        {!inbox && selected.status === "replied" && !reopening && <div className="feedback-row">
          <button className="secondary" type="button" disabled={busy} onClick={() => void save("helpful")}>{copy.helpful}</button>
          <button className="secondary" type="button" disabled={busy} onClick={() => setReopening(true)}>{copy.reopen}</button>
        </div>}
        {((inbox && editable) || reopening) && <form className="feedback-form" onSubmit={submit}>
          <label>{inbox ? copy.reply : copy.followup}
            <textarea rows={4} required={inbox} disabled={busy} maxLength={2000} value={followup}
              onChange={e => setFollowup(e.target.value)} />
          </label>
          <footer className="feedback-row">
            <span className="feedback-note">{followup.length} / 2000</span>
            <button type="button" className="secondary" disabled={busy} onClick={() => {
              if (inbox) show(null);
              else { setFollowup(""); setReopening(false); }
            }}>{copy.cancel}</button>
            <button className="primary-action" type="submit" aria-busy={busy} disabled={busy || (inbox && !followup.trim())}>
              {inbox ? copy.respond : copy.again}
            </button>
          </footer>
        </form>}
      </> : <>
        {inbox && <label className="feedback-filter">{copy.filter}
          <select value={filter} onChange={e => setFilter(e.target.value as FeedbackStatus | "")}>
            <option value="">{copy.all}</option>
            {statuses.map(status => <option key={status} value={status}>{copy[status]}</option>)}
          </select>
        </label>}
        <FeedbackList key={filter} inbox={inbox} copy={copy} filter={filter} select={show} />
      </>}
      {failure !== null && <p role="alert" className="feedback-error">{errorMessage(copy, failure)}</p>}
    </section>;
  }
  if (inbox) return panel();
  return <OverlayDialog title={title} className="feedback-dialog" dirty={dirty} discardTitle={copy.discard}
    discardMessage={copy.discardDetail} initialFocus="h2" onRequestClose={() => { if (!busy) onClose?.(); }}>
    {close => panel(() => close("close-button"))}
  </OverlayDialog>;
}

function Message({ author, at, message }: { author: string; at: string; message: string }) {
  return <article>
    <header className="feedback-row"><strong>{author}</strong><time dateTime={at}>{time(at)}</time></header>
    <p>{message}</p>
  </article>;
}

function FeedbackList({ inbox, copy, filter, select }: {
  inbox: boolean; copy: Copy; filter: string; select: (thread: FeedbackThread) => void;
}) {
  const [page, setPage] = useState<FeedbackPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<unknown>(null);
  const current = useRef<AbortController | null>(null);
  const load = useCallback(async (id?: string, cursor?: string) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setLoading(true);
    setFailure(null);
    const query = new URLSearchParams();
    if (inbox) query.set("scope", "inbox");
    if (filter) query.set("status", filter);
    if (id) query.set("id", id);
    if (cursor) query.set("cursor", cursor);
    try {
      const result = await request<FeedbackPage | { thread: FeedbackThread }>("?" + query, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if ("thread" in result) select(result.thread);
      else setPage(previous => cursor && previous ? { items: [...previous.items, ...result.items], next: result.next } : result);
    } catch (error) { if (!controller.signal.aborted) setFailure(error); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, [inbox, filter, select]);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => {
      window.cancelAnimationFrame(frame);
      current.current?.abort();
    };
  }, [load]);
  return <div className="feedback-list" aria-busy={loading}>
    <div className="feedback-row">
      <button type="button" className="secondary" disabled={loading} onClick={() => void load()}>
        <RefreshCw size={15} aria-hidden="true" />{failure ? copy.retry : copy.reload}
      </button>
      {loading && <span className="feedback-note" role="status">{copy.loading}</span>}
    </div>
    {failure !== null && <p role="alert" className="feedback-error">{errorMessage(copy, failure)}</p>}
    {page?.items.length === 0 && <p className="feedback-note">{inbox ? copy.clear : copy.empty}</p>}
    {page?.items.map(item => <button type="button" key={item.id} className="feedback-item" disabled={loading}
      onClick={() => void load(item.id)}>
      <span className="feedback-row">
        <strong>{copy[item.category]}</strong>
        <span>{item.unread ? copy.unread : copy[item.status]}</span>
        <time dateTime={item.updatedAt}>{time(item.updatedAt)}</time>
      </span>
      <span>{item.message}</span>
    </button>)}
    {page?.next && <button type="button" className="secondary" disabled={loading}
      onClick={() => void load(undefined, page.next ?? undefined)}>{copy.more}</button>}
  </div>;
}
