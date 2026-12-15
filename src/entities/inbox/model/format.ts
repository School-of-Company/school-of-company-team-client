/** 리뷰 대기 시간: 48시간까지는 시간, 그 뒤는 일. 서버 waitHours(소수 첫째 자리)를 그대로 읽는다. */
export function waitLabel(hours: number): string {
  if (hours < 1) return "1시간 안 대기";
  if (hours < 48) return `${Math.floor(hours)}시간 대기`;
  return `${Math.floor(hours / 24)}일 대기`;
}

/** 저장소 이름만(조직 이름 뺌). */
export const repoShortName = (fullName: string) =>
  fullName.split("/").pop() ?? fullName;
