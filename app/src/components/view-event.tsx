"use client";
import { useEffect } from "react";
export function TrackEventView({ eventId }: { eventId: string }) {
  useEffect(() => {
    void fetch("/api/actions/view-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId }),
    }).catch(() => {});
  }, [eventId]);
  return null;
}
