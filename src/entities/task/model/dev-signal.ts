// 단계 2 개발 신호(서버 docs/spec/s2-dev-signals.md). merge 뒤 자동 완료는 서버가 한다(s26).
export type CiStatus = "SUCCESS" | "FAILURE" | "NEUTRAL" | "NONE";
export type ReviewSignal =
  "CHANGES_REQUESTED" | "REQUESTED" | "APPROVED" | "NONE";

export type DevSignal = {
  readonly ci: CiStatus;
  readonly review: ReviewSignal;
  readonly merged: boolean;
  readonly openPullRequests: number;
};

export const ciLabels: Readonly<Record<CiStatus, string>> = {
  SUCCESS: "CI 통과",
  FAILURE: "CI 실패",
  NEUTRAL: "CI 중립",
  NONE: "CI 결과 없음",
};

export const reviewLabels: Readonly<Record<ReviewSignal, string>> = {
  CHANGES_REQUESTED: "변경 요청",
  REQUESTED: "리뷰 대기",
  APPROVED: "승인",
  NONE: "리뷰 없음",
};

/** merge된 PR이 있는데 업무가 아직 완료가 아니면 "완료로 옮기기"를 제안한다(닫는 PR이 아니거나 설정이 꺼져 자동 완료되지 않은 경우). */
export const suggestsDone = (merged: boolean, status: string) =>
  merged && status !== "DONE";
