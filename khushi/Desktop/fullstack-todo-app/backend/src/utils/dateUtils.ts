import { TaskRecurrence } from "../models/task";

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY_REGEX.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function formatUtcDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayDateOnly(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getNextDueDate(
  currentDueDate: string | null,
  recurrence: TaskRecurrence
): string | null {
  if (recurrence === "none") return currentDueDate;

  const baseDateStr =
    currentDueDate && isValidDateOnly(currentDueDate)
      ? currentDueDate
      : getTodayDateOnly();

  const [year, month, day] = baseDateStr.split("-").map(Number);

  if (recurrence === "daily") {
    const next = new Date(Date.UTC(year, month - 1, day + 1));
    return formatUtcDateOnly(next);
  }

  if (recurrence === "weekly") {
    const next = new Date(Date.UTC(year, month - 1, day + 7));
    return formatUtcDateOnly(next);
  }

  if (recurrence === "monthly") {
    const targetMonthIndex = month; // 0-indexed next month is `month`
    const targetYear = year + Math.floor(targetMonthIndex / 12);
    const normalizedMonth = targetMonthIndex % 12;
    const daysInTargetMonth = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0)
    ).getUTCDate();
    const clampedDay = Math.min(day, daysInTargetMonth);
    const next = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));
    return formatUtcDateOnly(next);
  }

  return currentDueDate;
}
