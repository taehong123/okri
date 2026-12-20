import type { Metadata } from "next";
import { PUBLIC_APP_URL } from "@/lib/brand";
import PilotDemo from "./pilot-demo";

const title = "OKRI | B2B 영업팀을 위한 45초 데일리 체험";
const description = "Slack 데일리와 영업 시트의 예시를 날짜별로 비교하고, 미팅을 늘리기 위해 팀이 해 볼 다음 액션을 골라 보세요.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: new URL("/pilot", PUBLIC_APP_URL).toString() },
  openGraph: { title, description, url: "/pilot", locale: "ko_KR" },
  twitter: { card: "summary", title, description },
};

export default function Page() {
  return <PilotDemo />;
}
