export const TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";
export function dateValue(value: string): Date {
  return new Date(
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value)
      ? value
      : `${value.replace(" ", "T")}+05:30`,
  );
}
export const epoch = (value: string) => dateValue(value).getTime();
export function dateLabel(
  value: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TIMEZONE,
    ...options,
  }).format(dateValue(value));
}
export const timeLabel = (value: string) =>
  dateLabel(value, { hour: "numeric", minute: "2-digit" });
export function registrationState(
  event: {
    status: string;
    starts_at: string;
    ends_at: string;
    registration_opens_at: string;
    registration_closes_at: string;
    capacity: number;
  },
  count: number,
  clock = Date.now(),
) {
  if (event.status === "cancelled") return "Cancelled";
  if (event.status === "draft") return "Draft";
  if (event.status === "completed" || epoch(event.ends_at) < clock)
    return "Completed";
  if (epoch(event.starts_at) <= clock) return "In progress";
  if (epoch(event.registration_opens_at) > clock) return "Opens soon";
  if (epoch(event.registration_closes_at) < clock) return "Registration closed";
  if (count >= event.capacity) return "Full";
  return "Registration open";
}
