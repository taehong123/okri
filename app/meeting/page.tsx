import type { Metadata } from "next";
import { PUBLIC_APP_URL } from "@/lib/brand";
import Meeting from "./meeting";

const title = "회의록을 담당자별 할 일로 정리하기 | OKRI";
const description = "짧은 회의 메모로 담당자와 기한을 정리하는 예시를 보고 ChatGPT·Claude용 요청 문구를 복사하세요. 새 팀은 카드 없이 편집자 5명까지 무료입니다.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: new URL("/meeting", PUBLIC_APP_URL).toString() },
  openGraph: { title, description, url: "/meeting", locale: "ko_KR" },
  twitter: { card: "summary", title, description },
};
export default function Page() { return <Meeting />; }
