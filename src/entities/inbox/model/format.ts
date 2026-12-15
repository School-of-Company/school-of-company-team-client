import { formatDate } from "@/shared/lib";

/** 리뷰 대기 시간: 48시간까지는 시간, 그 뒤는 일. 서버 waitHours(소수 첫째 자리)를 그대로 읽는다. */
export function waitLabel(hours: number): string {
  if (hours < 1) return "대기 1시간 미만";
  if (hours < 48) return `${Math.floor(hours)}시간 대기`;
  return `${Math.floor(hours / 24)}일 대기`;
}

/** "12월 21일까지 미룸". 날짜 문자열(YYYY-MM-DD)을 KST 날짜로 읽는다. */
export const snoozedLabel = (until: string) =>
  `${formatDate(`${until}T00:00:00+09:00`, { year: undefined })}까지 미룸`;

/** 저장소 이름만(조직 이름 뺌). */
export const repoShortName = (fullName: string) =>
  fullName.split("/").pop() ?? fullName;
