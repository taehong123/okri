"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import type { GrowthReport, GrowthStage } from "@/lib/growth-report";
import { channels } from "@/lib/growth-channels";
import { FeedbackInbox } from "../product-feedback";
import "./report.css";

const names: Record<string,string> = {
  meeting_view: "회의록 예시 방문", meeting_start: "무료 시작 선택",
  landing_view: "첫 화면·체험 방문", login_start: "로그인 시작", workspace_open: "업무 화면 진입",
  first_work: "첫 업무 저장", return_work: "다른 날 다시 저장",
  pilot_view: "체험 방문", pilot_cta: "신청 버튼 클릭", pilot_requested: "신청 접수",
  setup_purpose: "사용 목적", setup_workspace: "워크스페이스", setup_goal: "목표", setup_results: "핵심 결과",
  setup_approach: "실행 방향", setup_review: "저장 전 확인", setup_tour: "사용 안내",
  all: "전체 경로", direct: "직접·미지정", partner: "소개", community: "커뮤니티", linkedin: "LinkedIn", slack: "Slack", search: "검색 링크", other: "기타",
};
function percent(n:number,total:number) { return total ? Math.round(100*n/total) + "%" : "—"; }

function Path({title,rows}:{title:string;rows:GrowthStage[]}) {
  const total = rows[0].count;
  return <section>
    <h2>{title}</h2>
    {!total ? <p>이 기간에 측정된 방문이 없습니다.</p> :
      <table><thead><tr><th>단계</th><th>도달</th><th>방문 대비</th><th>이탈</th><th>대기</th></tr></thead>
        <tbody>{rows.map(({event,count,dropoff,pending},index) =>
          <tr key={event}><th scope="row">{names[event]}<span className="growth-track"><span style={{width:percent(count,total)}} /></span></th>
            <td>{count}</td><td>{percent(count,total)}</td><td>{index < rows.length-1 ? dropoff : "—"}</td><td>{index < rows.length-1 ? pending : "—"}</td>
          </tr>)}</tbody>
      </table>}
  </section>;
}
function Trends({data}:{data:GrowthReport}) {
  const { signals, teams } = data;
  const stalled = data.funnel.slice(0,-1).filter(s=>s.dropoff>0).sort((a,b)=>b.dropoff-a.dropoff)[0];
  return <>
    <p>{data.from} – {data.to} · 한국 시간, 오늘은 지금까지</p>
    {stalled && <p className="growth-notice">가장 많이 멈춘 지점은 <strong>{names[stalled.event]}</strong>입니다. {stalled.dropoff}명이 24시간이 지나도 다음 단계에 도달하지 않았습니다.</p>}
    <Path title="방문에서 재사용까지" rows={data.funnel} />
    <p>로그인 전 첫 화면 또는 체험을 방문하고 순서대로 도달한 인원입니다. 이미 로그인한 방문자는 아래 사용·신청 현황에서 확인하세요. 다음 단계로 가지 않은 지 24시간 미만은 대기, 그 이상은 이탈입니다. 재사용은 다른 날짜의 저장을 셉니다. 다시 진행하면 이탈에서 빠집니다.</p>
    <section><h2>로그인 후 실제 사용</h2>
      <dl>{[["업무 화면 진입",signals.signedIn],["신규 가입 후 진입",signals.signups],["업무 저장",signals.firstWork],["다른 날 재사용 / 관찰 가능",signals.returned+" / "+signals.returnEligible],["초대 발송 요청",signals.invites],["초대 수락 성공",signals.joined],["제품 의견 작성",signals.feedback]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}명</dd></div>)}</dl>
      <p>기존 회원과 바로 접속한 회원도 포함합니다. 업무 저장은 웹에서 업무 생성, 데일리 제출, 지표 보드 저장에 성공한 계정입니다. 오늘 처음 저장한 계정은 재사용 분모에서 제외합니다.</p>
    </section>
    {data.meeting && <Path title="회의록으로 무료 시작" rows={data.meeting} />}
    {data.free && <section><h2>빠른 시작과 AI 연결</h2>
      <dl>{[
        ["회의록 예시 펼침", data.free.preview], ["첫 설정에서 업무 추가 선택", data.free.task],
        ["선택 후 같은 공간에 항목 생성", data.free.taskSaved], ["첫 설정에서 AI 연결 선택", data.free.ai],
        ["AI 연결 화면 열기", data.free.mcpOpen], ["연결 문구 복사·연결 링크 선택", data.free.mcpStart],
        ["새 AI 연결 발급", data.free.linked], ["AI 연결 인증 사용", data.free.authenticated],
      ].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}명</dd></div>)}</dl>
      <p>각 항목은 기간 내 중복을 뺀 계정 수입니다. 로그인 전 예시 방문은 브라우저로 구분합니다. AI 연결 발급과 인증은 웹에서 관측한 계정과 공간의 ChatGPT·Claude 연결 기록을 사용합니다. 인증에는 초기 연결 확인이 포함될 수 있어 업무 저장과 구분합니다.</p>
    </section>}
    <section><h2>처음 설정에서 멈춘 곳</h2>
      <p>시작 {signals.onboardingStarted}명 · 완료 {signals.onboardingCompleted}명</p>
      {data.onboardingExit.length>0 ? <dl>{data.onboardingExit.map(x=><div key={x.event}><dt>{names[x.event]}</dt><dd>{x.count}명</dd></div>)}</dl> : <p>완료 전 마지막으로 본 단계가 있는 사용자가 없습니다.</p>}
    </section>
    <Path title="영업팀 파일럿" rows={data.pilot} />
    <p>예시에서 다음 행동 선택 {data.demoCompleted}명 · 전체 신청자 {signals.requests}명. 체험을 끝내지 않고도 신청할 수 있습니다.</p>
    <section><h2>팀 단위 반복 사용</h2>
      <dl><div><dt>업무를 저장한 공간</dt><dd>{teams.active}곳</dd></div><div><dt>같은 주에 2명 이상 저장</dt><dd>{teams.engaged}곳</dd></div><div><dt>2주 연속 / 관찰 가능</dt><dd>{teams.repeat} / {teams.eligible}곳</dd></div></dl>
      <p>월요일부터 주 단위로 셉니다. 이번 주에 처음 2명이 참여한 공간은 다음 주부터 비교합니다. 실제 회의 진행 여부는 참여 팀에 따로 확인하세요.</p>
    </section>
    <section><h2>유입 경로 비교</h2>
      {data.channels.length ? <table><thead><tr><th>첫 유입</th><th>방문</th><th>업무 저장</th><th>신청</th></tr></thead><tbody>
        {data.channels.map(c=><tr key={c.channel}><th scope="row">{names[c.channel]}</th><td>{c.visitors}</td><td>{c.activated}</td><td>{c.requests}</td></tr>)}
      </tbody></table> : <p>유입된 방문자가 없습니다.</p>}
      <p>이 표는 경로 필터와 관계없이 모든 경로를 비교합니다. 첫 방문 때 확인한 링크 분류를 최대 30일 유지합니다.</p>
    </section>
    <details><summary>모집 링크와 집계 기준</summary>
      {["community","linkedin","partner","slack"].map(source=><p key={"meeting-"+source}>회의록 · {names[source]} · <a href={"/meeting?utm_source="+source}>https://okri.ai/meeting?utm_source={source}</a></p>)}
      {["partner","community","linkedin","slack"].map(source=><p key={source}>{names[source]} · <a href={"/pilot?utm_source="+source}>https://okri.ai/pilot?utm_source={source}</a></p>)}
      <p>웹 통계를 허용한 방문만 집계합니다. 로그인 전에는 브라우저, 로그인 후에는 계정을 기준으로 중복을 줄입니다. 브라우저 변경·공유로 차이가 생길 수 있습니다. 내부 표시는 운영자가 지정한 계정과 심사 계정을 기준으로 합니다.</p>
      <p>신규 가입 후 진입은 계정 생성 후 한 시간 안에 관측된 첫 진입입니다. 초대는 이메일 초대 요청과 초대 링크 참여를 각각 집계합니다. 두 수치의 모집단이 다릅니다. 웹 업무 저장 수에는 앱·Slack·MCP 사용과 자동화 실행이 포함되지 않습니다.</p>
    </details>
  </>;
}
export default function GrowthPage() {
  const [days,setDays]=useState("30");
  const [channel,setChannel]=useState("all");
  const [internal,setInternal]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [inbox,setInbox]=useState(false);
  const [state,setState]=useState<{key:string;data?:GrowthReport;error?:number}>();
  const query = new URLSearchParams({days,channel,internal:internal?"1":"0"}).toString();
  const key = query + "&refresh=" + refresh;
  useEffect(()=>{
    const controller = new AbortController();
    void fetch("/api/growth/report?"+query, {signal:controller.signal,cache:"no-store"}).then(async r=>{
      if (!r.ok) {setState({key,error:r.status}); return;}
      const data = await r.json() as GrowthReport;
      if(!controller.signal.aborted) setState({key,data});
    }).catch(()=>{if(!controller.signal.aborted)setState({key,error:500});});
    return ()=>controller.abort();
  },[query,key]);
  const current=state?.key===key?state:null;
  const denied=current?.error===401 || current?.error===403;
  return <main className="growth-page" lang="ko">
    <Link href="/"><ArrowLeft size={16}/> OKRI</Link>
    <h1>서비스 운영</h1>
    {!current && !state ? <p role="status">접근 권한 확인 중입니다.</p> : denied ? <p role="alert">{current?.error===401?"OKRI에 로그인한 뒤 다시 열어 주세요.":"지정된 서비스 운영자만 볼 수 있습니다."}</p> :
      <><nav aria-label="서비스 운영"><button aria-pressed={!inbox} onClick={()=>setInbox(false)}>사용 분석</button>
        <button disabled={!current} aria-pressed={inbox} onClick={()=>setInbox(true)}>의견과 신청</button></nav>
      {inbox ? <FeedbackInbox/> : <>
        <div className="growth-filters">
          <select value={days} aria-label="분석 기간" onChange={e=>setDays(e.target.value)}>{[7,14,30].map(d=><option key={d} value={d}>최근 {d}일</option>)}</select>
          <select value={channel} aria-label="유입 경로" onChange={e=>setChannel(e.target.value)}>{["all",...channels].map(k=><option value={k} key={k}>{names[k]}</option>)}</select>
          <label><input type="checkbox" checked={internal} onChange={e=>setInternal(e.target.checked)}/>내부·심사 계정 포함</label>
          <button type="button" onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={15}/> 새로고침</button>
        </div>
        {!current ? <p role="status">집계 중입니다.</p> : current.data ? <Trends data={current.data}/> : <p role="alert">집계를 불러오지 못했습니다. 다시 시도해 주세요.</p>}
      </>}</>}
  </main>;
}
