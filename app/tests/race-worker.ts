import { registerForEvent, checkIn } from "../src/lib/registrations";
import type { Actor } from "../src/lib/authorization";
process.send?.({ ready: true });
process.on(
  "message",
  async (message: { actor: Actor; eventId: string; credential?: string }) => {
    try {
      const result = message.credential
        ? await checkIn(message.actor, message.eventId, message.credential)
        : await registerForEvent(message.actor, message.eventId);
      process.send?.({ ok: true, result });
    } catch (e) {
      process.send?.({
        ok: false,
        message: e instanceof Error ? e.message : "error",
      });
    } finally {
      process.disconnect();
    }
  },
);
