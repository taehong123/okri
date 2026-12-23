"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { BrandLogo } from "../brand-logo";
import { GrowthPreferences, trackGrowth } from "../growth-client";
import "./meeting.css";

const tasks = [
  ["체험 고객 5곳에 전화하기", "지수", "화요일"],
  ["가입 안내 메일 고치기", "민호", "목요일"],
  ["첫 주문 전환율 확인하기", "미정", "금요일"],
];
const prompt = "OKRI에서 현재 연결된 워크스페이스를 먼저 알려줘. 아래 회의록에서 결정된 할 일만 뽑아서 프로젝트별로 묶고 담당자와 기한을 표시해 줘. 미정인 값은 비워 두고, 기존 업무와 겹치는 항목은 따로 알려줘. 내가 확인하기 전에는 저장하거나 알리지 마.";

export default function Meeting() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  useEffect(() => { trackGrowth("meeting_view"); }, []);
  async function copy() {
    try { await navigator.clipboard.writeText(prompt); setCopied("복사했습니다. AI 대화창에 붙여넣고 회의록을 덧붙이세요."); }
    catch { setCopied("위 문구를 직접 선택해 복사해 주세요."); }
  }
  return <main lang="ko" className="meeting">
    <header><Link prefetch={false} href="/" aria-label="OKRI 홈"><BrandLogo size="compact" decorative /></Link><Link prefetch={false} href="/guide">OKR 가이드</Link></header>
    <h1>회의가 끝나면, 누가 언제까지 뭘 하죠?</h1>
    <p>회의 메모에서 이번 주 할 일을 골라 담당자와 기한을 한눈에 확인하세요.</p>
    <section>
      <h2>월요일 회의 메모 · 예시</h2>
      <blockquote>“첫 주문을 늘려 봅시다. 지수 님은 화요일까지 체험 고객 다섯 곳에 전화해 주세요. 가입 안내 메일은 민호 님이 목요일까지 고치고요. 금요일에 첫 주문 전환율도 확인하죠.”</blockquote>
      <button type="button" aria-expanded={open} aria-controls="meeting-result" onClick={() => {
        if (!open) trackGrowth("meeting_preview");
        setOpen(!open);
      }}>{open ? "예시 접기" : "담당자별 할 일 보기"}<ArrowRight size={16} aria-hidden="true" /></button>
      <div id="meeting-result" hidden={!open}>
        <h2>첫 주문 늘리기</h2>
        <ul>{tasks.map(([task, name, due]) => <li key={task}><span>{task}</span><b>{name}</b><span>{due}</span></li>)}</ul>
        <p>금요일 전환율을 확인할 담당자는 회의에서 정하지 않아 미정으로 남겼습니다.</p>
      </div>
      <small>미리 만든 예시입니다. 실제 업무를 등록하거나 알림을 보내지 않습니다.</small>
    </section>
    <section>
      <h2>우리 팀 회의록으로 시작하기</h2>
      <p>OKRI를 ChatGPT나 Claude에 연결한 뒤 아래 문구와 회의록을 함께 보내세요. 회사의 AI 사용 기준에 따라 민감한 정보는 빼세요.</p>
      <blockquote>{prompt}</blockquote>
      <button type="button" onClick={() => void copy()}>{copied.startsWith("복사") ? <Check size={16} /> : <Copy size={16} />}요청 문구 복사</button>
      <small role="status">{copied}</small>
      <nav aria-label="무료 시작">
        <Link prefetch={false} className="meeting-start" href="/?view=inbox&settings=ai" onClick={() => trackGrowth("meeting_start")}>무료로 시작하고 AI 연결하기 <ArrowRight size={16} aria-hidden="true" /></Link>
        <Link prefetch={false} href="/?view=inbox&compose=task" onClick={() => trackGrowth("meeting_start")}>할 일 직접 입력하기</Link>
      </nav>
      <small>카드 없이 편집자 5명까지 무료 · 월 프로젝트 30개. 외부 AI 이용 조건은 각 서비스의 요금제를 따릅니다.</small>
    </section>
    <footer><GrowthPreferences /></footer>
  </main>;
}
