// 서버 docs/spec/s25-ics-feed.md 1절(feat/ics-feed). 주소 원문은 POST 응답에만 온다.

export interface CalendarFeed {
  readonly enabled: boolean;
  readonly prefix: string | null;
  readonly createdAt: string | null;
}

export interface CreatedCalendarFeed {
  readonly url: string;
  /** 같은 토큰 + `?scope=team`. 팀 일정 토글은 화면 표시 전용이다(D25-2). */
  readonly teamUrl: string;
  readonly prefix: string;
  readonly createdAt: string;
}

/** 캐시에 두는 상태. 주소 원문은 버린다. */
export const feedState = ({
  prefix,
  createdAt,
}: CreatedCalendarFeed): CalendarFeed => ({
  enabled: true,
  prefix,
  createdAt,
});

export const disabledFeed: CalendarFeed = {
  enabled: false,
  prefix: null,
  createdAt: null,
};
