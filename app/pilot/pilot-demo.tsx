"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock3 } from "lucide-react";
import { BrandLogo } from "@/app/brand-logo";
import { GrowthPreferences, trackGrowth } from "@/app/growth-client";
import "./pilot.css";

const days = [
  { date: "5/12", action: "제품 소개", sent: 40, replies: 4, meetings: 2 },
  { date: "5/13", action: "사례 첨부", sent: 40, replies: 8, meetings: 2 },
  { date: "5/14", action: "가격 공개", sent: 40, replies: 10, meetings: 2 },
];
const latest = days[days.length - 1];
type Day = typeof days[number];
const conversion = (day: Day) => day.meetings * 100 / day.replies;
const nextActions = [
  {
    label: "미팅 시간 두 개 제안하기",
    plan: "지수님은 다음 회신 10건에 가능한 시간을 두 개씩 제안해 주세요. 48시간 안에 미팅이 2건보다 많이 잡히는지 확인해요.",
  },
  {
    label: "미팅을 보류한 이유 묻기",
    plan: "민호님은 5/14에 연락한 고객 중 회신 후 미팅을 잡지 않은 8곳에 이유를 물어봐 주세요. 다음 데일리에서 가장 많이 나온 답을 공유해요.",
  },
];

function SalesComparison() {
  const [base, setBase] = useState(days[1]);

  return (
    <section aria-labelledby="pilot-example">
      <h2 id="pilot-example">8인 영업팀의 첫 제안 메일</h2>
      {/* Focusable region allows keyboard users to pan the comparison table at large text sizes. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="pilot-scroll" role="region" aria-label="발송일별 비교" tabIndex={0}>
        <table aria-labelledby="pilot-example" aria-describedby="pilot-method">
          <thead>
            <tr>
              <th scope="col">발송일</th>
              {days.map((day) => <th scope="col" key={day.date} data-base={day === base}>{day.date}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr className="pilot-action">
              <th scope="row">액션</th>
              {days.map((day) => <td key={day.date}>{day.action}</td>)}
            </tr>
            <tr>
              <th scope="row">발송</th>
              {days.map((day) => <td key={day.date}>{day.sent}건</td>)}
            </tr>
            <tr>
              <th scope="row">회신</th>
              {days.map((day) => <td key={day.date}>{day.replies}건</td>)}
            </tr>
            <tr className="pilot-goal">
              <th scope="row">미팅 확정</th>
              {days.map((day) => <td key={day.date}>{day.meetings}건</td>)}
            </tr>
            <tr>
              <th scope="row">전환율</th>
              {days.map((day) => <td key={day.date}>{conversion(day)}%</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="pilot-note" id="pilot-method">첫 메일 발송 후 48시간 동안의 집계입니다. 전환율은 회신 중 미팅이 잡힌 비율입니다.</p>
      <div className="pilot-comparison">
        <div className="pilot-controls" role="group" aria-label="비교 기준일">
          <span>비교 기준일</span>
          {days.slice(0, -1).map((day) => (
            <button key={day.date} type="button" aria-pressed={day === base} onClick={() => setBase(day)}>
              {day.date}
            </button>
          ))}
        </div>
        <p role="status" aria-atomic="true">
          <span>{base.date} 대비 {latest.date}</span>
          <strong className="pilot-up">회신 +{latest.replies - base.replies}건</strong>
          <strong>미팅 변동 없음</strong>
          <strong className="pilot-down">전환율 −{conversion(base) - conversion(latest)}%p</strong>
        </p>
      </div>
    </section>
  );
}

export default function PilotDemo() {
  const [selected, setSelected] = useState<typeof nextActions[number] | null>(null);
  const viewed = useRef(false);
  const completed = useRef(false);

  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    trackGrowth("pilot_view");
  }, []);

  function chooseAction(action: typeof nextActions[number]) {
    setSelected(action);
    if (completed.current) return;
    completed.current = true;
    trackGrowth("demo_complete");
  }

  return (
    <div className="pilot" lang="ko">
      <header className="pilot-header">
        <Link href="/" aria-label="OKRI 홈"><BrandLogo size="compact" decorative /></Link>
        <span><Clock3 size={16} aria-hidden />45초 체험 · 가상 데이터</span>
      </header>
      <main>
        <div className="pilot-intro">
          <h1>회신은 늘었는데 미팅은 그대로라면?</h1>
          <p>Slack 데일리에 적은 액션과 영업 시트의 숫자를 나란히 보고, 다음에 시도할 일을 골라 보세요.</p>
        </div>
        <SalesComparison />
        <section className="pilot-decision" aria-labelledby="pilot-decision-title">
          <h2 id="pilot-decision-title">다음 데일리에서 어떤 액션을 제안할까요?</h2>
          <p className="pilot-note">이 기록만으로 원인을 단정하기는 어려워요. 선택한 예시는 저장되거나 Slack에 전송되지 않습니다.</p>
          <div className="pilot-choices">
            {nextActions.map((action) => (
              <button key={action.label} type="button" aria-pressed={action === selected} onClick={() => chooseAction(action)}>
                {action.label}
                {action === selected ? <Check size={16} aria-hidden /> : <ArrowRight size={16} aria-hidden />}
              </button>
            ))}
          </div>
          <div role="status" aria-atomic="true">
            {selected && <div className="pilot-plan"><strong>다음 데일리 예시</strong><p>{selected.plan}</p></div>}
          </div>
        </section>
        <section className="pilot-offer" aria-labelledby="pilot-offer-title">
          <h2 id="pilot-offer-title">2주 무료 파일럿 · B2B 영업팀 5곳 모집</h2>
          <p>6~15명 규모의 팀과 15분 동안 첫 지표를 함께 설정합니다. API 연동이나 결제 없이 영업 시트 숫자를 직접 입력해 시작할 수 있어요.</p>
          <p className="pilot-note" id="pilot-apply-note">로그인 후 ‘의견 보내기’에서 팀 규모와 해결할 문제를 적고 ‘파일럿 신청하기’를 누르면 접수됩니다.</p>
          <Link prefetch={false} className="primary-action" href="/?pilot=1" aria-describedby="pilot-apply-note" onClick={() => trackGrowth("pilot_cta")}>
            파일럿 신청서 열기 <ArrowRight size={16} aria-hidden />
          </Link>
        </section>
      </main>
      <footer><GrowthPreferences /></footer>
    </div>
  );
}
