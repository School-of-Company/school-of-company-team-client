"use client";

import { useId, useState } from "react";
import { snoozeDates } from "@/entities/inbox";
import { formatDate } from "@/shared/lib";
import { Button, DatePicker, Dialog, Field } from "@/shared/ui";

const dayLabel = (iso: string) =>
  formatDate(`${iso}T00:00:00+09:00`, { year: undefined, weekday: "short" });

/** 미루기: 내일, 다음 주 월요일, 날짜 고르기. 고른 날 0시(KST)에 다시 보여요. */
export function SnoozeDialog({
  title,
  onPick,
  onClose,
}: {
  readonly title: string;
  readonly onPick: (until: string) => void;
  readonly onClose: () => void;
}) {
  const id = useId();
  const dates = snoozeDates();
  const [date, setDate] = useState("");
  return (
    <Dialog open onClose={onClose} title="미루기">
      <p className="mb-4 truncate text-sm text-muted" title={title}>
        {title}
      </p>
      <div className="grid gap-2">
        <Button variant="secondary" onClick={() => onPick(dates.tomorrow)}>
          내일 <span className="text-muted">{dayLabel(dates.tomorrow)}</span>
        </Button>
        <Button variant="secondary" onClick={() => onPick(dates.nextMonday)}>
          다음 주 월요일{" "}
          <span className="text-muted">{dayLabel(dates.nextMonday)}</span>
        </Button>
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (date) onPick(date);
          }}
        >
          <div className="min-w-0 flex-1">
            <Field id={id} label="날짜 고르기">
              <DatePicker
                id={id}
                label="미룰 날짜"
                value={date}
                min={dates.min}
                max={dates.max}
                onChange={setDate}
              />
            </Field>
          </div>
          <Button type="submit" disabled={!date}>
            미루기
          </Button>
        </form>
      </div>
    </Dialog>
  );
}
