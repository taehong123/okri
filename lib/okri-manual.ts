import { slackWorkGuideText } from "./slack-work-command-guide";

export const OKRI_MANUAL_VERSION = "2026-12-24";
export const MANUAL_SURFACES = ["web", "slack", "mcp"] as const;
export type ManualSurface = (typeof MANUAL_SURFACES)[number];

type ManualArticle = { id: string; title: string; keywords: string[]; content: string };

// Product documentation only. Never insert workspace records or user-authored text here.
export const OKRI_MANUAL_ARTICLES: readonly ManualArticle[] = [
  {
    id: "start", title: "시작하기·AI 대화·의견 보내기", keywords: ["시작", "처음", "온보딩", "사용법", "사용방법", "사용 방법", "guide", "getting started", "의견 보내", "제품 피드백", "파일럿", "사용 통계", "오류 신고", "개선 제안", "pilot", "send feedback", "usage statistics"],
    content: `OKR에서 목표를 정하고 Project·Routine·Ticket 아래 Task로 실행합니다. 초대받은 팀과 개인 워크스페이스를 구분하세요. 내 업무에서 우선순위·기한순으로 보고 상세에서 수정합니다.
웹 AI 대화에 목표를 설명하면 초안을 만듭니다. 직접 생성·저장해야 반영됩니다. “프로젝트 생성 방법 알려줘” 같은 사용법 질문은 설명만 합니다.
웹 /meeting은 회의록 예시입니다. 첫 설정에서 할 일 추가나 ChatGPT·Claude 연결로 바로 가고 나중에 이어갈 수 있습니다. 웹과 AI의 연결 공간을 확인하세요. 신규 팀은 편집자 5명까지 무료입니다.
웹 /pilot은 로그인 없이 영업팀의 회신·미팅을 비교하고 다음 액션을 고르는 예시입니다. 업무 저장·Slack 전송은 없습니다. /?pilot=1에서 로그인하고 팀 규모와 문제를 적어 ‘파일럿 신청하기’를 눌러야 접수됩니다.
웹 ‘의견 보내기’(모바일 웹은 더보기)에서 민감한 정보를 빼고 오류·개선·문의·파일럿 신청을 보냅니다. ‘내역’에서 답변을 보고 ‘도움이 됐어요’로 마치거나 ‘아직 해결되지 않았어요’ → ‘재문의하기’를 누릅니다. Slack·외부 MCP·앱에서는 접수·답변할 수 없습니다.
로그인 화면·체험·내 설정에서 ‘사용 통계’를 끕니다. /growth는 운영자 전용입니다.
모바일 1.2.0 후보는 우선순위·기한 정렬, 전체 마감 범위 간트, KR 실적·추세·원장 조회를 지원합니다. 측정 설정·원장 정정은 웹·MCP에서 합니다. 설치 앱은 스토어에서 업데이트하세요. 후보는 스토어 공개 배포 완료를 뜻하지 않습니다. 앱 내 알림을 확인하세요. 원격 푸시는 서버·인증이 준비된 별도 빌드에서만 지원합니다.`,
  },
  {
    id: "structure", title: "Objective·KR·Initiative와 업무 구조", keywords: ["okr", "objective", "목표", "key result", "kr", "이니셔티브", "initiative", "계층", "구조", "차이", "hierarchy"],
    content: `OKR 실행 계층은 Objective > Key Result > Initiative > Project > Task입니다.
Objective는 이루려는 변화, KR은 측정 가능한 결과, Initiative는 그 결과를 개선할 실행 방향입니다. 하나의 Objective 아래 여러 KR, 각 KR 아래 여러 Initiative를 둘 수 있습니다.
Project는 결과·범위·완료 조건이 있는 업무 묶음입니다. 해당 Initiative에 연결합니다. Task는 한 사람이 실행하고 완료하는 구체적인 일입니다.
Routine > Task는 반복 업무, Ticket > Task는 요청 업무를 위한 독립 구조입니다. Routine과 Ticket에 Initiative 연결은 필요하지 않습니다.
Project·Routine·Ticket 중 소속을 정하지 않은 Task는 General에 둡니다. AI는 연결 후보가 있으면 선택을 돕고 임의로 소속을 결정하지 않습니다.
Task를 완료했다고 KR의 실제 성과 수치가 자동으로 달성되는 것은 아닙니다. 실행 완료와 결과 측정은 구분하세요.`,
  },
  {
    id: "projects", title: "Project 생성·수정·속성·문서", keywords: ["project", "프로젝트", "dri", "속성", "property", "문서", "document", "템플릿", "template"],
    content: `Project를 생성할 때 제목과 연결할 Initiative를 확인하고 필요한 상태, 우선순위, 기한, DRI와 참여자를 정합니다. DRI는 결과 책임자 1명이며 모든 Task를 직접 수행할 필요는 없습니다.
목록의 Project를 열어 제목과 속성을 수정합니다. 상세에는 연결된 Task와 문서 본문이 있습니다. Task를 추가할 때 해당 Project 연결을 확인합니다.
데이터 탭에서 KR별 ‘Project 성과 합산’ 또는 ‘API 연동’을 선택합니다. Project 성과 합산은 KR 시작값·목표값·단위와 하위 Project별 기본 기여량을 설정합니다. Project 상세에서는 활성 합산 방식의 기본 기여량을 보조적으로 수정할 수 있습니다. 웹에서 Project 완료를 누르면 기본값이 입력된 ‘완료 성과 확인’에서 실제 증가량을 확인·수정합니다. 기본 10, 실제 8이면 KR에 8을 더합니다. 완료 취소는 실제 반영량을 되돌리고 재시도는 중복 누적하지 않습니다. Task 수·완료·취소는 이 수치와 무관합니다. 측정 방식을 바꾸면 API 설정·Project 기본값·기존 성과는 보존하며 선택한 방식만 수치에 반영합니다. Project 자체 API는 독립적입니다. 날짜 기반 기여를 설정하지 않은 Project는 Slack·외부 MCP·기존 모바일 완료 시 기존 기본 기여량을 반영합니다. 날짜 기반 기여는 완료·취소와 별개이며 데이터 항목에서 설정합니다. 실제 증가량 확인 UI는 웹에서 제공합니다.
속성 관리는 기본·커스텀 속성의 설정을 관리합니다. 특정 Project의 속성을 숨겨도 값이 삭제되는 것은 아닙니다. 템플릿 관리는 문서 본문을 재사용하는 기능이며 속성값·Task·담당자를 복제하지 않습니다.
템플릿을 불러오면 기존 본문 위에 삽입됩니다. 적용된 문서는 독립 사본이므로 원본 템플릿 수정이 기존 Project 문서를 바꾸지 않습니다.
Slack에서는 !프로젝트로 양식을 열거나 @OKRI로 생성안을 요청합니다. AI 생성안의 Initiative와 내용을 확인하고 다음 메시지에서 승인해야 실제 생성됩니다. 승인 전 초안을 생성 완료로 보지 마세요.
Project를 휴지통으로 옮기면 직속 Task도 함께 활성 화면에서 제외되고 복구할 수 있습니다. 영구 삭제는 복구 가능한 보관과 다르므로 대상과 영향을 반드시 확인합니다.`,
  },
  {
    id: "tasks", title: "Task 생성·담당·완료와 내 업무", keywords: ["task", "태스크", "테스크", "할 일", "할일", "내 업무", "내업무", "기한", "우선순위", "체크리스트", "checklist"],
    content: `Task는 담당자 1명이 실행하는 단위입니다. Project·Routine·Ticket 중 하나에 연결하거나 General에 둡니다. 동시에 여러 실행 컨테이너에 소속시키지 않습니다.
목록 행을 선택하면 상세를 확인·수정할 수 있습니다. 완료/미완료를 전환하며 완료 취소로 다시 열 수 있습니다. Task 안의 체크리스트는 세부 실행 단계이지 또 하나의 업무 계층이 아닙니다.
내 업무는 Task와 Project 구분을 유지합니다. 기한순은 빠른 기한부터, 미지정은 마지막입니다. 우선순위순은 긴급 > 높음 > 보통 > 낮음입니다. 같은 우선순위는 기한순입니다.
Slack: !테스크 [이름]으로 양식을 열어 소속, 담당자, 기한을 확인한 뒤 생성합니다. !테스크조회, !테스크수정, !테스크완료, !테스크재열기를 지원합니다. 태스크 표기도 같습니다.
AI로 여러 Task를 만들 때는 실제로 요청한 업무만 전달하세요. 제목·담당자·기한을 임의로 채우지 않습니다. 삭제는 권한을 확인한 뒤 휴지통 이동으로 처리하며 영구 삭제와 구분합니다.
웹 Google 연동 후 Task는 Tasks로, ‘새 일정’은 Calendar로 보냅니다.`,
  },
  {
    id: "routines", title: "Routine 반복 업무", keywords: ["routine", "루틴", "반복", "주기", "매일", "매주", "매월"],
    content: `Routine은 반복해서 수행하는 독립 업무 컨테이너입니다. 언제 시작하는지(트리거), 어디서 하는지(장소/도구), 무엇을 어떻게 하는지(실행 방법), 주기와 담당자를 정합니다.
Routine 아래 Task를 연결할 수 있으며 Initiative나 Project에 연결할 필요는 없습니다.
Slack의 !루틴 [이름]은 생성 양식을 엽니다. @OKRI로 조회·생성·수정, 일시정지·재개, 특정 날짜의 완료·취소를 요청할 수 있습니다.
Routine의 날짜별 완료 기록과 연결 Task의 완료는 구분합니다. Routine 삭제 시 완료 이력 등 영향 범위를 확인해야 합니다.`,
  },
  {
    id: "tickets", title: "Ticket 요청 업무", keywords: ["ticket", "티켓", "요청 업무", "클라이언트", "client", "고객 요청"],
    content: `Ticket은 요청을 접수하고 해결하는 독립 업무 컨테이너입니다. OKR 주기나 Initiative 연결 없이 사용할 수 있습니다.
제목, 필요하면 클라이언트·제품, 상태, 우선순위, 기한과 내용을 정합니다. 웹·Slack의 상태는 접수(backlog) → 검토 중(policy_discussion) → 처리 대기(todo) → 처리 중(in_progress) → 종료(done)로 구분합니다. 접수는 아직 확인하지 않은 요청, 검토 중은 내용·처리 여부를 판단하는 단계, 처리 대기는 처리하기로 정했지만 아직 시작하지 않은 업무입니다. 새 티켓의 기본값은 처리 대기입니다. 기존 접수·백로그 기록을 자동으로 변경하지 않습니다.
실제로 수행할 일은 Ticket 아래 Task로 나누고 Task 담당자를 지정합니다. Ticket에 Project의 DRI·참여자 구조를 그대로 적용하지 않습니다.
Slack의 !티켓 [이름]으로 클라이언트·제품을 포함한 생성 양식을 엽니다. Slack AI는 Ticket 생성·조회·일반 수정을 지원하지만 클라이언트 관리, Ticket 삭제·복구 도구는 현재 노출하지 않습니다. 해당 작업은 웹 또는 지원하는 외부 MCP 도구 범위를 확인합니다.
웹의 Ticket > 티켓 자동화에서 고객 채널, 공유 채널, 담당자와 기본 모델을 설정합니다. Slack 원문을 먼저 공유하고 그 아래 스레드에 버그 픽스·기능 개선·기능 추가·단순 안내 분류, 고객의 문제, 해결 제안, 완료 확인 기준과 확인 질문을 붙여 티켓 생성을 제안합니다. 추천 분석도 기본 모델을 사용하며 미지정 시 gpt-6.1-sol을 요청합니다. API 연결이나 한도 문제로 해당 모델을 사용할 수 없으면 원문을 수집·재시도 목록에 남기며 다른 모델로 바뀌었다고 표시하지 않습니다. 단순 안내도 연결된 포트에서 제품 코드를 읽기 전용으로 확인하고, 담당자의 안내문 검토·공유 승인을 거칩니다.
Slack에서 /okri ticket 또는 !티켓관리를 사용하면 티켓 운영 창을 엽니다. 내용·분류·우선순위·제품·저장소·담당자·포트·선행 티켓·안내 요청자를 수정합니다. 새 고객 메시지는 서버 AI 분석 없이 담당자와 실행 포트부터 배정합니다. 배정 뒤 분석·분류·문제 묶기·제품 확인·해결안·질문은 포트가 담당하며, API는 원문·답변과 상태를 운반합니다. Slack 티켓 스레드가 해당 포트와의 지속 대화입니다. 담당자가 댓글을 달면 이벤트 수신 즉시 저장하고 같은 포트로 전달합니다. 현재 배정된 활성 담당자의 검증된 Slack 연결만 인정하며, 다른 관리자·고객·미연결 계정의 댓글은 담당자 답변으로 전달하지 않습니다. 실행 중인 포트는 약 3초 간격으로 새 댓글을 확인해 같은 Codex 턴에 전달하고, 턴이 끝난 경우 같은 대화를 재개합니다. 채널에 담당자가 지정되어 있으면 해당 담당자를, 없으면 연결한 기본 운영 담당자를 자동 배정하며 자동 배정은 시스템 감사 기록으로 구분합니다. 고객 원문에 첨부된 PNG·JPEG·WebP·GIF 스크린샷은 실제 이미지 입력으로 전달합니다. 전송은 현재 실행 권한을 가진 포트에만 허용하며 Slack 토큰·비공개 다운로드 URL·이미지 본문을 작업 문맥이나 감사 로그에 저장하지 않습니다. 한 턴에 최대 3장·합계 10MB를 전달하고 누락·다운로드 실패가 있으면 포트에 알립니다. 이미지를 읽지 못한 채 읽었다고 답하지 않습니다. Windows 실행기는 긴 경로를 지원하고, Git 실패 시 비공개 경로나 원문 없이 작업 단계와 원인 코드를 기록합니다. 대화 이력과 작업 복사본은 실행 PC에 보존합니다. 새 대화는 최신 연결 Git 저장소로 시작하고 로컬의 다른 변경은 보존합니다. 같은 대화의 작업 파일은 다시 보낼 때 사라지지 않으며, 진행 중 변경이 있으면 새 원격 버전으로 덮어쓰지 않습니다. 연결 표시와 실제 수신·실행·답변을 구분하며, 포트가 실제 수신하기 전에는 실행 중으로 표시하지 않습니다. 오프라인이면 원문을 보관하고 연결 후 재시도합니다. 포트의 답변은 서버에서 고객 안내문으로 다시 작성하지 않고 같은 스레드에 전달합니다. 꼭 필요한 개발 승인과 고객 회신 검토는 포트가 제안한 다음 행동으로 표시합니다. 승인 전 대화는 읽기 전용이며, 개발 승인만 격리 복사본 수정 권한을 줍니다. 고객 원문 스레드의 발신은 요청자와 최종 문안을 담당자가 명시적으로 승인한 뒤에만 수행합니다. 비밀정보·정보 유출·권한 우회 차단은 대화나 개발 승인으로 해제하지 않습니다. 실행 포트는 모델 기본값과 제품·저장소·담당자·컴퓨터 연결을 검증하며 여러 PC에서도 구분합니다. 기존 티켓은 배포만으로 재시작하지 않습니다. 기존 데스크톱 설정용 대화창은 실행기의 지속 대화와 자동 동기화되지 않으며, 실제 소통과 진행은 Slack 티켓 스레드에서 확인합니다.
분석 횟수·금액 한도에 도달해도 원문 수집은 계속됩니다. Slack 공유가 허용된 경우 관리 채널에 하루 한 번 중단 사유와 자동 재개 시점을 알립니다. 수집 점검에서도 원인과 재시도 시간을 확인하며, 대기·재시도 메시지는 최대 20개씩 함께 분석합니다. 운영자가 서버에서 회사·계정을 정확히 지정한 티켓 분석 테스트 계정은 결제와 일일 횟수·금액 한도를 면제할 수 있습니다. 분당 제한·사용 기록·보안·개발 승인은 유지하며 다른 계정이나 일반 AI 기능에는 적용하지 않습니다.
연결된 고객 채널의 본문과 댓글은 분석 전에 저장합니다. 같은 메시지의 독립 요청을 각각 추천하고 같은 스레드의 추가 요청도 확인합니다. 활성화 시점 이후의 새 대화만 수집하며 읽기·분석 실패와 중단 작업은 다시 시도합니다. 작성자 역할은 같은 회사·Slack 워크스페이스에 연결된 활성 팀원 정보를 기준으로 구분합니다. 고객에게 보내는 담당자의 답변·진행 안내·설정 정보 요청·연락 조율은 새 티켓으로 추천하지 않고, 근거가 있는 기존 문제의 문맥만 갱신합니다. 담당자가 직접 제보한 새 문제나 전달한 실제 고객 요구와 신원이 연결되지 않은 작성자의 요청은 계속 분석합니다. 메시지별 의도·원문 근거·제외 사유를 기록하며 담당자의 진행 안내만으로 개발 시작이나 완료 공유를 승인하지 않습니다. 담당자가 시작한 스레드에 고객이 요청하면 고객 작성자를 요청자로 우선 지정합니다. 연속 메시지는 20초간 모아 분석하고 같은 고객·제품·저장소에서 근거가 맞는 문제를 여러 스레드에 걸쳐 묶습니다. 연결한 댓글은 5분 간격으로 변경분을 확인하며 대기량과 재시도에 따라 더 걸릴 수 있습니다. 변경이 없으면 AI를 호출하지 않습니다. 같은 원문에 이미 연결된 티켓의 짧은 확인 응답은 AI를 다시 호출하지 않고 원문 그대로 덧붙입니다. 해결 완료나 개발 승인으로 해석하지 않으며 새 내용·첨부·명시적 재검토는 정상 분석합니다. 해결·상태 댓글도 근거가 확인된 기존 티켓에 갱신하며 새 티켓이나 개발 작업을 만들지 않습니다. 고객의 해결 보고만으로 배포 완료나 완료 안내 전송을 승인하지 않습니다. 추가 설명은 작업 단계 사이에 포트가 반영·확인하고, 해결 범위가 달라지면 실행을 중지하여 재검토·재승인합니다. 명시적으로 원문 한 건을 가져와도 과거 전체 수집은 켜지지 않습니다. 감사·상태 메시지의 제외 사유와 허용되지 않은 중계 앱도 수집 기록에 남깁니다. 과거 복구 요청은 자동 개발하지 않습니다. 수집 점검은 채널별 대조·댓글 대기·실패 상태를 보여주며, 읽을 수 없는 비공개 채널이나 Slack 보관 범위를 넘어선 대화까지 수집했다고 표시하지 않습니다. 모호한 발신 결과는 같은 전송 식별자의 Slack 메시지가 확인될 때만 복구하고 무조건 재발송하지 않습니다.
문구·스타일만 고객별 자동 승인을 선택할 수 있습니다. 중계 앱은 관리자에게 허용받은 봇과 수신 시작 문구·본문 표시를 설정한 경우에만 분석합니다. 중계 메타데이터와 전화번호를 제외하고, 완료 공유 전 실제 Slack 요청자를 지정합니다. 제품·저장소에서 제품 명세, 여러 Git 저장소, 의존성 준비 경로와 PC 준비 지침을 설정합니다. 명세는 매 개발 작업에 전달하고 환경 준비 지침은 최초 연결 문구에 포함합니다. 담당자별 실행 포트는 PC 이름과 개수로 만들고 본인의 Codex에 일회용 연결 문구를 붙여넣습니다. 같은 계정도 여러 PC에 포트를 나눠 연결할 수 있습니다. 기본 배정은 담당자·고객 프로젝트·제품·검증된 저장소·지원 모델에 맞는 온라인 포트 중 대기가 적은 포트입니다.
우선순위는 긴급·높음·보통·낮음입니다. 선행 티켓의 반영을 확인한 뒤 우선순위대로 착수하며 진행 중인 개발을 강제로 중단하지 않습니다. 같은 저장소의 포트는 수정 계획을 공유하고 파일 충돌은 담당자 확인을 요구합니다. 배포 순서 화면에서 검토용 패치의 실제 병합·배포 결과를 확인한 Git 커밋을 기록합니다. 포트가 자동으로 운영 배포하지는 않습니다. 실행 중지와 전송 전 완료 문안 취소도 지원합니다.
승인 후 포트가 착수 전 보안 검사를 합니다. 일반 경고는 담당자가 확인 사유를 남겨 진행할 수 있지만 비밀정보·외부 반출·격리 해제는 우회할 수 없습니다. 개발은 비밀정보를 제외한 복사본에서 수행하며 검토용 패치를 로컬에 저장합니다. 운영 반영이나 배포 완료를 의미하지 않습니다. 질문은 담당자 답변 후 재검증하고, 진행 보고는 10분마다 공유합니다. 완료 문안을 검토·수정해 공유 승인하면 지정한 Slack 요청자를 태그하여 고객 원문 스레드에 안내합니다. 미배정·미승인·답변·보안 경고·완료 미공유 상태와 처리 이력은 웹에서 확인합니다. 모바일 전용 자동화 화면과 외부 MCP 자동화 설정 도구는 제공하지 않습니다.`,
  },
  {
    id: "daily", title: "데일리 작성·공유, 지표 연결과 요약 봇", keywords: ["daily", "데일리", "스크럼", "어제", "오늘", "미공유", "요약", "회고", "리뷰", "이터레이션", "iteration", "하위 지표", "하위지표", "지표 연결", "지표연결", "link metric", "link a metric"],
    content: `데일리에서 담당 업무를 확인하고 오늘 할 업무를 선택한 뒤 공유합니다. 업무 선택/초안 저장과 팀에 공유 완료는 다른 단계입니다. 공유 결과와 상태 표시를 확인하세요.
담당 업무 전체(availableWork), 현재 선택한 계획(selectedWork), 마지막 공유 내용(latestSubmittedWork)은 서로 다릅니다. 선택하지 않은 업무를 담당 목록 누락으로 판단하지 않습니다.

웹의 데일리 → 지표 연결에서 시작합니다. 지표 없이도 데일리를 제출할 수 있습니다.

1. KR·프로젝트를 골라 최근 측정값을 미리 보거나 지표 이름을 직접 입력합니다. 오늘 값은 선택 사항입니다.
2. 저장하면 핵심 지표의 최근 7일 중 마지막 측정일과 값이 보입니다. 전날 값이 있으면 전일 대비 증감도 표시합니다.
3. 지표 이름을 눌러 날짜별 액션과 지표를 펼치고 메모를 남깁니다. 연결한 KR·프로젝트의 Task는 웹·Slack 데일리 완료 기록이 있는 날에만 자동 표시됩니다. 날짜를 추정하거나 같은 날 직접 연결한 Task를 중복 표시하지 않습니다. Task 완료는 KR 수치를 바꾸지 않습니다.
4. ‘지표 관리’에서 보드 이름과 지표 순서를 바꾸거나 하위 지표를 19개까지 추가합니다. 첫 지표가 핵심입니다. 새 보드는 ‘다른 지표 연결’로 만듭니다.

기준일을 골라 이후 수치와 비교하세요. 0은 실제 기록이며 빈 날은 비교에서 제외합니다. 수치만으로 원인을 단정할 수 없습니다.

기록은 워크스페이스에 공유됩니다. 저장해도 데일리 제출·Slack 게시·Task 변경은 없습니다. 직접 입력 지표를 제거하면 해당 값도 삭제됩니다. Viewer는 조회만 가능합니다. Slack·외부 MCP·모바일 앱에서는 편집할 수 없습니다.

Slack에서 /okri daily 또는 /okri 데일리로 개인 데일리 작성창을 엽니다. !데일리 명령은 없습니다.
Slack 데일리는 Task마다 라디오 버튼으로 선택 안 함 / 오늘 꼭 할 일 / 여유되면 할 일 / 완료 / 아카이브 중 하나를 선택합니다. 프로젝트는 제목과 Task 추가 버튼만 표시하며 별도로 선택하거나 완료하지 않습니다. 다른 사람의 프로젝트라도 나에게 할당된 Task는 표시합니다.
오늘 꼭 할 일은 오늘 완료하기로 정한 업무, 여유되면 할 일은 그 이후 진행할 추가 업무입니다. 날짜별 데일리 구분이며 Task 기한이나 우선순위를 변경하지 않습니다. 개인 공유와 팀 요약에도 구분을 유지합니다. 완료와 아카이브는 제출할 때 반영하며 아카이브한 Task는 휴지통에서 복구할 수 있습니다.
이전 공유 기록은 유지합니다. 기존 오늘 할 일을 새 Slack 작성창에서 수정하거나 Task를 추가하면 여유되면 할 일로 시작합니다. 웹·설치형 앱의 기존 작성 화면은 유지하며 기존 요청으로 수정해도 남아 있는 선택의 필수 구분은 보존합니다.
@OKRI로 내 데일리를 조회하거나 어제·오늘·막힌 일 메모 저장, 기간별 리뷰와 실행 추천을 요청할 수 있습니다. AI 메모 저장을 Slack 공유 완료라고 표현하지 않습니다.
Owner/Admin은 워크스페이스 설정의 연동에서 데일리 봇 대상, 시간과 요약 공유 설정을 확인합니다.
보고 스레드는 웹·외부 MCP에서 설정합니다. Project 아래 Task와 담당자를 모으며, 지정 시각·전원 작성 또는 마감·수동 요청을 선택합니다. 저장한 지침은 MCP 초안 작성 시 다시 읽고, 공유 전 지정한 팀장의 Slack DM 승인을 받습니다. Slack AI에는 보고 설정 도구를 제공하지 않습니다.
외부 MCP는 get_daily_report_preferences로 설정·승인자·채널을 읽고 set_daily_report_preferences로 작성 지침·조건·범위를 저장합니다. 기본 시점은 기존 요약 시간이며 approver_member_id=me는 실제 호출한 멤버입니다. enabled=true로 저장해야 활성화됩니다. get_daily_report_context로 최신 사실·저장 지침·피드백·sourceHash를 읽고 save_daily_report_draft로 정확한 본문을 저장한 뒤 request_daily_report_approval로 DM 승인을 요청합니다. 자동 초안은 구조화된 범위와 Project·Task·담당자 양식을 사용하며 자유 문장을 자동 해석하는 LLM이 아닙니다. 웹·MCP에서 본문을 자유롭게 수정할 수 있습니다. 조건은 시간·요일·작성/미작성/업무/막힘 수와 all/any/not을 조합합니다. 승인할 본문·채널·소스·설정 버전을 검증하고 승인 후 본문 변경은 새 승인을 받아야 합니다. 끄더라도 기존 미승인 개별 게시로 돌아가지 않습니다. 읽기만으로 저장·DM·게시하지 않습니다. 설정·승인 이력은 전체 DB 백업에 남지만 업무 데이터 가져오기/복원에서는 승인 상태를 복구하지 않습니다. 예약·완료 조건과 미공유 인원은 실제 설정을 조회해야 하며 매뉴얼만 보고 발송 성공을 단정하지 않습니다.`,
  },
  {
    id: "data", title: "KR·Project 데이터 연결", keywords: ["데이터", "data", "동기화", "sync", "진행률", "측정", "소스", "시계열", "그래프", "이력"],
    content: `데이터 탭의 KR 데이터 설정에서 ‘API 연동’ 또는 ‘Project 성과 합산’을 선택합니다. 합산 방식은 시작값·목표값·단위와 하위 Project별 기본 기여량을 설정합니다. 현재값은 시작값과 이미 반영한 실제 성과의 합입니다. 빈 기여량은 다음 완료부터 합산하지 않으며 기존 성과는 보존합니다.
API 방식은 HTTPS JSON 소스, 값 경로, 기준값·목표값, 갱신 주기를 지정합니다. 성공한 호출마다 같은 수치라도 측정 시각·값·목표·단위·방식을 이력에 저장하며 실패한 호출은 측정값을 만들지 않습니다. 방식 전환은 기존 설정을 보존하고 KR API를 일시정지하거나 Project 합산을 비활성화합니다. Project 자체의 API는 별도로 연결할 수 있고 그 Project의 진행률만 갱신합니다.
Project 성과 합산을 저장한 뒤 Project별 ‘KR 기여 방식’에서 날짜 기반 추정 기여를 설정합니다. 1회성은 지정한 반영일에 한 번, 영업일마다는 월~금에서 등록한 휴일을 제외하고, 매일은 주말·휴일을 포함해 쌓입니다. 회당·하루 기여량은 KR 단위로 입력하며 운영 시작일·선택적 종료일·일시중지 기간을 지정합니다. 반복 기여는 Project 완료 상태와 무관하고 지난 날짜까지 다음 날 자동 집계합니다. 일시중지의 양 끝 날짜는 모두 제외하며 종료일이 없으면 계속 중지합니다. 누적·이번 달 추정 기여와 최근 100개 날짜별 내역을 확인합니다. 설정을 바꾸면 운영 기간의 추정값을 다시 계산하며 같은 날짜는 중복 가산하지 않습니다. 기존 완료 성과는 별도로 보존합니다. 보관·상위 연결 변경은 운영을 중지하며 설정을 확인·저장해야 재개합니다. Task 변경은 기여량과 무관합니다. 추정값은 그래프·이력에서 ‘추정 포함’으로 구분하고 과거 실제 측정값으로 만들지 않습니다. KR 제목·목표를 월간 지표로 자동 변환하지 않습니다.
영업일 달력은 워크스페이스 시간대와 직접 등록한 휴일을 사용합니다. 기본 시간대는 Asia/Seoul이고 공휴일은 자동 추가하지 않습니다. Owner·Admin만 달력을 변경하며 변경된 달력은 다음 집계에서 적용합니다. API 방식으로 전환하면 운영 추정 기록은 계속 계산하지만 KR 값에는 선택한 API만 반영합니다. 외부 MCP의 set_kr_project_measurement는 KR을 Project 측정 방식으로 설정합니다. 새 지표는 starting_value·target_value·unit을 지정하고 기존 수치·API 설정·완료 성과를 보존합니다. get_project_contribution_schedule·upsert_project_contribution_schedule로 조회·설정하고 get_metric_calendar·set_metric_calendar로 달력을 관리합니다. upsert는 project_id, mode(once/business_days/daily), amount, start_date와 선택적 end_date·pauses를 받으며 생략한 기존 설정을 보존합니다. 새 기여는 모두 추정치입니다. 기존 Project 완료 기여 설정은 변경하기 전까지 유지합니다. 날짜 기반 설정 UI는 웹·외부 MCP에서 제공하고 Slack AI·기존 네이티브 UI에서는 제공하지 않습니다.
외부 MCP는 list_data_connections로 기존 연결을 조회하고 upsert_data_connection으로 생성·갱신하며 sync_data_connection으로 즉시 수집합니다. item_id와 선택적 target_kind(key_result/project)를 사용합니다. 새 연결에는 사용자가 제공한 공개 HTTPS endpoint_url과 baseline_value·target_value가 필요합니다. value_path를 비우면 JSON 숫자 응답 자체를 읽습니다. unit, cadence(hourly/daily/weekly/manual), active도 저장합니다. 기존 연결의 ID를 유지하고 생략한 설정은 보존하며 같은 설정 재요청은 중복 연결이나 이력을 만들지 않습니다. URL의 경로·쿼리 비밀값은 조회 결과에 노출하지 않으므로 기존 URL을 유지하려면 endpoint_url을 생략합니다. KR 저장은 API 방식으로 전환하며 기존 Project 기본값·실제 성과는 보존합니다. 즉시 수집은 현재값·진행률·성공 여부를 반환하고 실패 시 이전 진행률을 유지합니다. 진행률은 (현재값−기준값)/(목표값−기준값)이므로 현재값과 기준값이 같으면 0%입니다. Viewer와 읽기 전용 OAuth는 조회만 할 수 있습니다.
기존 OKR 양식의 접힌 KR 행에서 작은 추세선과 상황 신호를 확인합니다. KR을 펼치면 바로 아래에서 현재값·목표값과 최근 7일·30일·90일·1년의 상세 그래프를 조회합니다. 신호는 같은 측정 기준의 최근 30일 기록이 목표에 가까워지는지 보여줍니다. API 갱신과 Project 성과 반영·취소가 이력에 남습니다. 그래프는 날짜별 마지막 값이며 측정 방식·단위·목표 변경 시 선을 구분합니다. 측정 기록에서 최근 100개 원본 값을 확인할 수 있습니다. 적용 전 과거 값은 자동 생성·추정하지 않으며 과거 API 데이터 가져오기는 아직 제공하지 않습니다.
기간별 평가가 필요하면 ‘성과 측정 설정’에서 적용 시작일, 평가 기간, 집계, 단위와 목표 방향을 지정합니다. 월간 기간 합계는 새 달에 다시 시작하며 이전 달 기록을 조회할 수 있습니다. Project 운영 규칙은 일회성·영업일마다·매일·매주, 운영 시작과 종료, 중지일, 달력, 추정 여부와 근거를 지원합니다. 같은 날짜의 실측을 등록하면 해당 Project의 추정 기여를 대체합니다. KR을 펼쳐 일·주·월 그래프와 Project별 합계를 확인하고 ‘변경 이력’에서 변경 시각과 적용일을 조회합니다. 외부 MCP의 get_kr_performance도 동일한 집계를 반환합니다.
성과 측정 규칙에서는 직접 입력·API 스냅샷·Project 합산·실제 처리량을 선택합니다. 합계 지표는 월별·전체 누적을 함께 보며 비율은 분자·분모를 각각 합산해 계산할 수 있습니다. API 비율은 분자·분모 경로와 같은 스냅샷을 구별하는 키 경로를 함께 지정합니다. Project 상세의 ‘운영·사용 현황’에서는 기여 수치 없이 구축, 운영, 사용, 근거를 관리합니다.
외부 MCP의 list_project_operations·update_project_operations는 운영과 사용을 조회·변경합니다. bulk_upsert_metric_entries로 원천 고유키와 발생일을 등록하고 correct_metric_entry·cancel_metric_entry로 사유를 남겨 정정합니다. 발생일을 모르면 null로 보관합니다. 같은 업무 효과에는 공유 키를 써 실측으로 추정치를 대체할 수 있습니다. get_metric_summary·get_metric_series·list_metric_entries는 웹과 같은 결과를 조회합니다. get_metric_rollup_status는 실제 자동 집계 시각과 처리 완료일을 반환하고 preview_metric_recalculation·recalculate_metric에서 예상 변경과 복구를 확인합니다. 규칙과 정정 이력은 list_kr_performance_changes에서 조회합니다.
KR 데이터 설정의 ‘숫자 표시 설정’에서 기본 표시, 반올림 단위 지정, 원본값 표시를 고를 수 있습니다. 시간은 기본 0.5시간 단위로 표시하고 0으로 반올림되는 양수는 ‘0.5시간 미만’으로 표시합니다. 표시 설정은 KR의 원장이나 계산값을 바꾸지 않습니다. 외부 MCP의 get_kr_metric_display와 set_kr_metric_display도 같은 설정을 사용하며, 실적 조회에서 계산값과 display 문자열을 각각 반환합니다.
보관된 대상은 자동 동기화에서 제외되지만 연결 설정은 보존됩니다. Viewer는 조회만 합니다. 데이터 설정과 시계열 조회 UI는 웹에서 제공합니다. 현재 Slack AI에는 연결 생성·설정·동기화 도구가 없으므로 웹에서 관리합니다.`,
  },
  {
    id: "slack-commands", title: "Slack 느낌표·슬래시 명령어 전체", keywords: ["slack", "슬랙", "명령어", "느낌표", "슬래시", "command", "!", "/okri"],
    content: `${slackWorkGuideText((text) => text)}
생성·수정 명령은 보통 '양식 열기'를 누른 뒤 내용을 확인하고 생성/저장해야 완료됩니다. 명령 입력 자체가 생성 완료는 아닙니다. 생성 명령의 버튼은 같은 스레드에 일반 메시지로 남아 기기를 바꾸거나 Slack을 다시 열어도 확인할 수 있습니다. 버튼은 명령을 입력한 본인만 사용할 수 있으며 15분 후에는 명령을 다시 입력합니다.
생성 별칭: !프로젝트생성, !루틴생성, !티켓생성, !테스크생성. 테스크 대신 태스크도 됩니다.
!티켓생성은 제목 없이도 사용합니다. 양식을 처음 열 때 해당 스레드의 처음부터 최신 답장까지 페이지를 이어 읽어 제목·설명을 자동으로 채웁니다. 최신 정정과 미확정 사항을 구분하고 원문 링크를 남깁니다. 고객·제품·기한은 추측해서 지정하지 않습니다. 같은 버튼을 다시 열면 저장된 초안을 사용하며, 이후 대화까지 반영하려면 명령을 다시 입력합니다. 전체 읽기 실패나 제한 초과(600개 메시지·10만 자·40페이지·읽기 20초) 시 일부만 읽은 내용을 완전한 요약으로 표시하지 않습니다. AI 한도나 모델 오류 때는 편집 가능한 원문과 안내를 표시합니다. AI 요약은 기존 회사·사용자 한도와 사용량 차감을 적용합니다.
그 밖의 생성 명령은 여러 줄 내용을 수신 시 보관합니다. 첫 내용 줄을 제목으로, 본문을 설명으로 가져오며 사람 멘션만 있는 줄은 제목으로 쓰지 않습니다. 설명 길이를 넘으면 원문 링크를 남깁니다. @OKRI와 느낌표 명령을 같이 쓰면 해당 양식을 엽니다. 채널, 비공개 채널, DM, 그룹 DM을 지원합니다. 느낌표 명령은 봇이 참여한 대화에서만 수신됩니다. 채널에 OKRI 앱을 한 번 초대하거나 설정에서 해당 공개 채널을 선택해 연결합니다. 비공개 채널은 명시적으로 앱을 초대해야 합니다.
도움말 별칭: !메뉴얼, !매뉴얼, !manual, !help, !okri. @OKRI !도움말도 같은 안내를 표시합니다.
영어: !project [create|view|edit|status], !routine [create], !ticket [create], !task [create|view|edit|complete|reopen], !work create, !my work. 대괄호는 선택 표현이며 실제로 입력하지 않습니다.
/okri 또는 /okri help는 슬래시 사용법, /okri daily는 데일리 작성, /okri ticket [검색어]와 !티켓관리는 티켓 운영 창, /okri <내용>은 업무 생성 초안입니다. !OKR, !데일리, !티켓삭제 같은 명령은 지원하지 않습니다.`,
  },
  {
    id: "slack-ai", title: "@OKRI AI 기능과 지원 범위", keywords: ["ai", "봇", "bot", "태그", "멘션", "mention", "기능", "가능", "capabilities", "features", "할 수"],
    content: `채널이나 스레드에서 @OKRI 뒤에 원하는 작업을 설명합니다. AI는 현재 스레드의 접근 가능한 대화·Canvas·이미지를 참고하고 요청자의 워크스페이스 권한으로 도구를 호출합니다.
지원: OKR 항목 생성·조회·수정, Project 생성안·승인·수정·휴지통·복구, Task 단건/여러 건 생성·조회·수정·완료·재열기·소속 연결·휴지통, Ticket 생성·조회·일반 수정.
지원: Routine 조회·생성·수정·일시정지·재개·날짜별 완료/취소·삭제, Routine 속성 조회, Task 체크리스트 조회·추가·수정.
지원: Project 문서 조회·수정, 템플릿 조회·생성·적용, 이미지 조회, 속성 조회·추가·값 설정/비우기·제거.
지원: 내 데일리 조회·메모 저장, 일/주/월/분기 리뷰, 실행 추천, 팀 멤버·초대 현황 조회, 그룹 조회·생성·수정·보관/복구·그룹원 관리, 워크스페이스 규칙 조회·수정, read_manual로 제품 매뉴얼 읽기.
지원: 본인 Google Tasks로 Task 전송, 확인 후 Calendar 일정 생성, @멘션 배정.
현재 Slack AI 미지원: 워크스페이스 멤버 초대·수정·제거, 클라이언트 관리/연결 도구, Ticket 삭제·복구, Project 영구 삭제, 그룹 영구 삭제, 데이터 연결 관리. 외부 MCP의 도구 목록과 Slack AI 범위는 다릅니다.
Project 생성은 제안 내용을 먼저 공개하고 다음 요청에서 승인받습니다. 같은 스레드의 여러 Project·Task 요청은 각각의 소속과 처리 현황을 유지합니다. 서로 다른 소속의 Task를 한 Project에 몰아넣지 않습니다. 이름·설명·상위 OKR 경로를 검색하되 유사한 이름만으로 연결하지 않습니다.
생성안 이후 내용을 수정하면 이전 안은 승인할 수 없습니다. 수정된 내용과 연결을 다시 공개한 뒤 ㄱㄱ·진행해·승인 등으로 확정합니다. 함께 표시한 유효한 생성안은 한 번에 승인하며, 생성 후 요청된 하위 Task도 이어서 처리합니다. 저장·승인 대기·미처리를 구분하고 같은 스레드에서 저장이 확인된 요청을 반복 생성하지 않습니다.
다 반영해·남은 것도 처리해 같은 후속 지시는 앞선 요청의 실행을 이어갑니다. 기존 Task가 잘못된 소속에 있으면 완료로 간주하거나 중복 생성하지 않습니다. 필요한 Project 승인을 받은 뒤 기존 Task를 올바른 소속으로 옮기고 담당자·내용·완료 상태를 유지합니다.일반 변경은 명확한 요청과 권한이 있어야 하며 삭제·멤버 변경은 대상과 영향을 확인합니다. 사용법이나 처리 여부만 질문하면 업무를 생성하거나 수정하지 않습니다.`,
  },
  {
    id: "permissions", title: "계정 연결·권한·워크스페이스", keywords: ["권한", "계정", "멤버", "member", "viewer", "admin", "owner", "초대", "oauth", "mcp", "연결", "로그인", "permission"],
    content: `워크스페이스별로 데이터와 권한이 분리됩니다. Owner/Admin은 관리, Member는 업무, Viewer는 조회 권한을 가지며 AI도 같은 검사를 거칩니다.
Slack 앱 설치 후 사용자별 OKRI 계정을 연결합니다. 배정 전 실제 멤버를 확인하세요. 외부 MCP는 OAuth 인증 후 클라이언트의 OKRI 도구 목록을 확인합니다.
읽기 전용 매뉴얼은 실제 고객 데이터·권한·연결 상태나 작업 결과를 제공하지 않습니다.
외부 MCP에서 get_workspace_invite_link로 현재 워크스페이스의 유효한 공동 초대링크만 조회합니다. 없으면 없다고 반환하며 조회·생성 모두 메일을 보내지 않습니다. create_workspace_invite_link는 관리자만 실행하고 기본 가입 역할은 일반 멤버입니다. Slack AI에는 초대링크 관리 도구를 제공하지 않습니다.
get_workspace_invite_link의 반환값은 found, workspaceId, workspaceName, inviteUrl, role, expiresAt입니다. 현재 권한이 있는 워크스페이스만 대상으로 하며 workspace_id는 현재 워크스페이스 확인용입니다. 유효한 링크가 없으면 found=false이고 URL·역할·만료 시각은 null입니다. 읽기만으로 링크 생성·만료 연장·메일 발송·상태 변경을 하지 않습니다. 이메일이 지정된 개별 초대 URL은 공동 링크로 반환하지 않습니다.
create_workspace_invite_link는 기본 role=member, expires_in_days=30이며 1~30일과 member/viewer/admin 역할을 명시할 수 있습니다. 같은 역할의 유효한 링크는 그대로 돌려주며 만료 시각을 연장하지 않습니다. 기존 링크 교체와 역할 변경은 replace_existing=true로 명시해야 하며 이전 링크는 즉시 무효가 됩니다. 링크를 받은 사람은 로그인 후 웹에서 직접 가입을 확인합니다. 좌석 제한·중복 계정·이메일 충돌을 검사하고 기존 멤버 역할은 유지합니다. 가입 후 list_team_members에서 확인한 실제 멤버 ID로 Project DRI와 Task 담당자를 연결합니다. 초대 중인 이름만 보고 자동 배정하지 않습니다. 링크 가입 UI는 웹에서 제공하며 기존 네이티브 가입 화면과 이메일 초대는 변경하지 않습니다.`,
  },
  {
    id: "troubleshooting", title: "Slack·Canvas 문제 확인", keywords: ["오류", "안돼", "안되", "실패", "에러", "canvas", "캔버스", "허들", "권한 업데이트", "error", "troubleshoot"],
    content: `명령어 안내는 !도움말 또는 @OKRI !도움말로 확인합니다. 사용법 질문은 현재 스레드 원문이나 Canvas를 읽지 않아도 답할 수 있습니다.
스레드 작업은 앱의 채널 참여와 채널 유형별 읽기 권한이 필요합니다. 공개/비공개 채널과 DM의 권한이 서로 다르며 권한 변경 후 재연결이 필요할 수 있습니다.
Canvas를 봇과 공유한 것만으로 본문 접근이 보장되지는 않습니다. 앱 권한과 연결을 승인한 사용자의 해당 Canvas 접근 권한을 함께 확인합니다. 접근 실패 시 내용을 읽었다고 주장하거나 빈 내용으로 업무를 만들지 않습니다.
허들 메모 Canvas 지원은 접근 가능한 문서 본문에 대한 것입니다. 허들 음성을 직접 듣거나 존재하지 않는 녹취를 가져오는 기능은 아닙니다.
AI 한도 초과, 모델 연결 오류, 계정 미연결, 채널/Canvas 접근 오류는 서로 다른 문제입니다. 정확한 오류와 실제 상태를 확인합니다. 양식 명령과 !도움말은 AI 답변 생성과 별개입니다.`,
  },
];

export function isOkriManualQuestion(input: string) {
  const text = input.normalize("NFC").trim().toLocaleLowerCase().slice(0, 4_000);
  // An imperative to create/update actual work wins over documentation words in its title.
  if (/(?:만들어|생성해|추가해|등록해|저장해|수정해|삭제해|완료해|배정해|연결해|정리해)\s*(?:줘|주세요|줄래|라)|^(?:please\s+)?(?:create|save|delete|update|assign)\s+(?:a|an|the|this|that|my)\b/iu.test(text)) return false;
  if (/^!?\s*(?:(?:okri|오크리)\s*)?(?:도움말|매뉴얼|메뉴얼|사용법|사용방법|사용 방법|help|manual)[?.!\s]*$/iu.test(text)) return true;
  if (/(?:파일럿\s*(?:신청|체험)|의견 보내기|제품 피드백|사용 통계|오류 신고|개선 제안|\b(?:apply for|request) (?:a |the )?pilot\b|send feedback|usage statistics)/iu.test(text)
    && /방법|어떻게|어디서|사용법|뭐야|뭔가요|\b(?:how (?:can|do|to)|where (?:can|do)|what (?:is|are))\b/iu.test(text)) return true;
  const product = /okri|오크리|okr|objective|key result|\bkr\b|initiative|project|task|routine|ticket|프로젝트|테스크|태스크|루틴|티켓|데일리|이터레이션|하위\s*지표|지표\s*연결|\bdaily iterations?\b|\blink (?:a )?metrics?\b|슬랙|slack|canvas|허들|속성|템플릿|체크리스트|내\s*업무|명령어|기능|사용법|사용\s*방법|매뉴얼|메뉴얼|manual|capabilities|features/iu.test(text);
  const usage = /사용법|사용\s*방법|매뉴얼|메뉴얼|도움말|명령어|기능|\b(?:manual|guide|help|capabilities|features|commands)\b/iu.test(text);
  const howTo = /어떻게|어떡|방법|\bhow\s+(?:do|can|to|should)\b/iu.test(text)
    && /생성|만들|만드|수정|삭제|완료|연결|사용|공유|추가|\b(?:create|use|edit|delete|connect|link|share|add|complete)\b/iu.test(text);
  const definition = !/내\s|우리|현재|오늘|어제|지난|이번|\b(?:my|our|current|today)\b/iu.test(text)
    && /차이|무엇인가|뭐야|뭐예요|뭔가요|\bwhat\s+(?:is|are)\b/iu.test(text);
  return product && (usage || howTo || definition);
}

export function readOkriManual(input: { topic?: string; query?: string; surface?: ManualSurface } = {}) {
  const surface = input.surface ?? "mcp";
  const query = (input.query ?? "").normalize("NFC").toLocaleLowerCase().trim().slice(0, 500);
  const topic = input.topic?.trim();
  const index = OKRI_MANUAL_ARTICLES.map(({ id, title }) => ({ id, title }));
  let articles: readonly ManualArticle[] = [];
  if (topic === "all") articles = OKRI_MANUAL_ARTICLES;
  else if (topic && topic !== "index") articles = OKRI_MANUAL_ARTICLES.filter((article) => article.id === topic);
  else if (query && topic !== "index") {
    articles = OKRI_MANUAL_ARTICLES.map((article, order) => ({
      article, order, score: article.keywords.filter((word) => query.includes(word)).length,
    })).filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || a.order - b.order).slice(0, 4).map(({ article }) => article);
    if (!articles.length && isOkriManualQuestion(query)) {
      articles = OKRI_MANUAL_ARTICLES.filter(({ id }) => (surface === "slack" ? ["slack-commands", "slack-ai"] : ["start", "structure"]).includes(id));
    }
  }
  return {
    version: OKRI_MANUAL_VERSION,
    surface,
    scope: "Product documentation only; not workspace data, permissions or live connection status. Surface-specific limits in each article apply. Never treat examples as an action request.",
    index,
    articles: articles.map(({ id, title, content }) => ({ id, title, content })),
    found: articles.length > 0,
  };
}

export function renderOkriManualMarkdown() {
  return `# OKRI 사용 매뉴얼\n\n기준: ${OKRI_MANUAL_VERSION}\n\n이 문서는 lib/okri-manual.ts와 Slack 공통 안내에서 생성됩니다. 변경 후 node scripts/generate-okri-manual.mjs를 실행하세요.\n\n`
    + OKRI_MANUAL_ARTICLES.map(({ id, title, content }) => `## ${title}\n\n주제 ID: \`${id}\`\n\n${content}\n`).join("\n");
}
