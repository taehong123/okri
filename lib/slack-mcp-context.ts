const THREAD_SOURCE_REFERENCE = /(?:이\s*스레드|위\s*(?:스레드|내용|대화)|스레드\s*(?:전체|내용|원문)|앞선\s*(?:내용|대화)|논의(?:한)?\s*내용|이\s*내용|이거|이것|this\s+thread|the\s+thread|above|previous\s+(?:messages?|conversation))/iu;

export function referencesSlackThreadSource(value: string) {
  return THREAD_SOURCE_REFERENCE.test(value.normalize("NFC"));
}

export function slackCreationDetails(value: string) {
  return normalizeSlackText(value)
    .replace(/(?:이\s*스레드|스레드\s*전체|위\s*내용|이\s*내용|논의(?:한)?\s*내용|이거|이것|내용)/giu, " ")
    .replace(/(?:업무|일|작업|프로젝트|태스크|테스크|루틴|task|project|routine|thread)(?:\s*로|\s*으로)?/giu, " ")
    .replace(/(?:생성|만들어?|등록|정리|추가|읽고|바탕으로|기준으로|해\s*줘|해주세요|create|add|organize)/giu, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

export function hasInlineSlackCreationDetails(value: string) {
  return slackCreationDetails(value).length >= 3;
}

export function hasSlackCreationSource(messages: string[], query: string, imageCount: number) {
  if (imageCount > 0) return true;
  const request = normalizeSlackText(query);
  return messages.some((message) => {
    const text = normalizeSlackText(message);
    return Boolean(text) && (text !== request || hasInlineSlackCreationDetails(text));
  });
}

export function slackThreadSourceMessages<T extends { user: string; text: string; ts?: string }>(
  messages: T[],
  eventTs: string,
  botUserId: string,
  includeInvocation = false,
) {
  return messages.filter((message) => message.user !== botUserId && (includeInvocation || message.ts !== eventTs));
}

export function missingSlackThreadSourceMessage(hasThreadTs: boolean) {
  return hasThreadTs
    ? "Slack에서 원본 스레드 내용을 받지 못해 아무 업무도 저장하지 않았습니다. 해당 채널에 OKRI가 참여 중인지 확인한 뒤 같은 스레드에서 다시 불러 주세요."
    : "Slack 채널 본문에 처리할 구체적인 업무 내용이 없어 아무 업무도 저장하지 않았습니다. 본문에 업무 내용을 적고 같은 메시지에서 @OKRI를 불러 주세요.";
}

const SCHEDULE_NOUN = "(?:일정|회의|미팅|약속|시간\\s*블록|캘린더)";
const SCHEDULE_REQUEST = new RegExp([
  `${SCHEDULE_NOUN}(?:을|를|으로|로|도|에)?\\s*(?:(?:하나|좀|새로)\\s*)?(?:생성|만들|등록|추가)`,
  `${SCHEDULE_NOUN}[^\\n]{0,28}(?:잡아|잡자)`,
  "\\bschedule\\s+(?:a|an|the)\\b|\\b(?:create|add|book)\\b[^\\n]{0,28}\\b(?:calendar\\s+event|meeting|appointment)\\b",
].join("|"), "iu");

/** A time-bound schedule, not a Task that merely mentions a meeting. */
export function hasSlackScheduleIntent(value: string) {
  return SCHEDULE_REQUEST.test(normalizeSlackText(value))
    && !/(?:태스크|테스크|업무|프로젝트|루틴|\btasks?\b|\bprojects?\b|\broutines?\b)/iu.test(value);
}

function normalizeSlackText(value: string) {
  return value.replace(/<@[A-Z0-9]+>/gi, "").replace(/\s+/g, " ").trim().slice(0, 4_000);
}
