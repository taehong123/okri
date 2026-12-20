"use client";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/client-language";
import { MessageSquare } from "lucide-react";
import { channels } from "@/lib/growth-channels";
import "./growth-controls.css";

function privacySignal() {
  return navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}
function cookie(name: string, value: string, age: number) {
  document.cookie = name + "=" + value + "; Path=/; SameSite=Lax; Max-Age=" + age + (location.protocol === "https:" ? "; Secure" : "");
}
function clearVisit() {
  cookie("okri_visit", "", 0);
  cookie("okri_source", "", 0);
}
function startVisit() {
  if (privacySignal() || localStorage.getItem("okri.usage.off")) { clearVisit(); return false; }
  if (!/(?:^|;\s*)okri_visit=/.test(document.cookie)) {
    const source = new URLSearchParams(location.search).get("utm_source")?.toLowerCase();
    cookie("okri_visit", crypto.randomUUID(), 30 * 86400);
    cookie("okri_source", source ? channels.includes(source) ? source : "other" : "direct", 30 * 86400);
  }
  return true;
}

export function trackGrowth(event: string) {
  try {
    if (!startVisit()) return;
    void fetch("/api/growth", {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      referrerPolicy: "strict-origin", body: JSON.stringify({ event }),
    }).catch(() => undefined);
  } catch { /* Restricted storage never blocks sign-in or task work. */ }
}

const labels = {
  ko: ["사용 통계", "익명 방문과 로그인 후 단계 측정", "개인정보처리방침"],
  en: ["Usage statistics", "Measure visits and steps after login", "Privacy"],
  es: ["Estadísticas", "Medir visitas y pasos tras iniciar sesión", "Privacidad"],
  ja: ["利用統計", "訪問とログイン後の操作を計測", "プライバシー"],
  zh: ["使用统计", "统计访问及登录后的步骤", "隐私政策"],
};
export function GrowthPreferences() {
  const { language } = useLanguage();
  const [label, detail, privacy] = labels[language] ?? labels.ko;
  const [status, setStatus] = useState<"enabled"|"off"|"blocked">("blocked");
  useEffect(() => {
    try {
      const enabled = !localStorage.getItem("okri.usage.off");
      const frame = requestAnimationFrame(() => setStatus(privacySignal() ? "blocked" : enabled ? "enabled" : "off"));
      return () => cancelAnimationFrame(frame);
    } catch { /* block statistics */ }
  }, []);
  return <span className="usage-controls">
    <label title={detail}><input type="checkbox" checked={status === "enabled"} disabled={status === "blocked"}
      onChange={e => {
        try {
          if (e.target.checked) { localStorage.removeItem("okri.usage.off"); startVisit(); setStatus("enabled"); }
          else { clearVisit(); localStorage.setItem("okri.usage.off","1"); setStatus("off"); }
        } catch { clearVisit(); setStatus("blocked"); }
      }} />{label}</label>
    <a href="/privacy">{privacy}</a>
  </span>;
}

export function GrowthLink() {
  const [pending,setPending] = useState<number|null>(null);
  useEffect(() => {
    const c = new AbortController();
    void fetch("/api/growth", {cache:"no-store",signal:c.signal})
      .then(r => r.ok ? r.json() as Promise<{operator?:boolean;pending?:number}> : null)
      .then(v => { if (v?.operator === true) setPending(v.pending ?? 0); })
      .catch(() => undefined);
    return () => c.abort();
  }, []);
  const title = pending ? ["사용 분석 · 미답변", pending].join(" ") : "사용 분석 · 의견함";
  return pending === null ? null : <a className="growth-link" href="/growth">{title}</a>;
}

export function MobileFeedbackLink({close}:{close:()=>void}) {
  const { language } = useLanguage();
  const name = {ko:"의견 보내기", en:"Send feedback", ja:"フィードバック", zh:"发送反馈", es:"Enviar comentarios"};
  return <button type="button" onClick={() => {
    close();
    requestAnimationFrame(() => window.dispatchEvent(new Event("okri:feedback")));
  }}><MessageSquare size={16} /><span>{name[language]}</span></button>;
}
