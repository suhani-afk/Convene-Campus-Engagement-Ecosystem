import { z } from "zod";
import { epoch } from "./time";
const safeImage = z
  .string()
  .max(200)
  .regex(/^(?:\/api\/uploads\/[a-f0-9-]+)?$/, "Choose an uploaded image.")
  .nullable()
  .optional();
export const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().trim().toLowerCase().max(254),
  password: z.string().min(12, "Use at least 12 characters.").max(128),
  collegeId: z.string().uuid(),
});
export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(128),
});
export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  department: z.string().trim().max(100),
  studyYear: z.coerce.number().int().min(1).max(6),
  avatarUrl: safeImage,
});
export const eventSchema = z
  .object({
    organizationId: z.string().uuid(),
    title: z.string().trim().min(5).max(160),
    description: z.string().trim().min(20).max(10000),
    category: z.string().trim().min(2).max(60),
    format: z.string().trim().min(2).max(60).default("Event"),
    skills: z.string().max(1000).default(""),
    cost: z.coerce.number().int().min(0).max(100000).default(0),
    minutes: z.coerce.number().int().min(15).max(10080).default(120),
    venueId: z.string().uuid(),
    startsAt: z.string().min(10),
    endsAt: z.string().min(10),
    registrationOpensAt: z.string().min(10),
    registrationClosesAt: z.string().min(10),
    capacity: z.coerce.number().int().min(1).max(100000),
    posterUrl: safeImage,
    visibility: z.enum(["public", "college"]).default("public"),
    requirements: z.string().trim().max(1500).default(""),
    department: z.string().trim().max(100).default(""),
    minYear: z
      .union([z.literal(""), z.coerce.number().int().min(1).max(6)])
      .optional(),
    status: z.enum(["draft", "published"]).default("draft"),
  })
  .superRefine((v, c) => {
    for (const key of [
      "startsAt",
      "endsAt",
      "registrationOpensAt",
      "registrationClosesAt",
    ] as const)
      if (!Number.isFinite(epoch(v[key])))
        c.addIssue({
          code: "custom",
          path: [key],
          message: "Enter a valid date and time.",
        });
    if (epoch(v.endsAt) <= epoch(v.startsAt))
      c.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "End must be after start.",
      });
    if (
      epoch(v.registrationClosesAt) < epoch(v.registrationOpensAt) ||
      epoch(v.registrationClosesAt) > epoch(v.startsAt)
    )
      c.addIssue({
        code: "custom",
        path: ["registrationClosesAt"],
        message:
          "Registration must close after opening and before the event starts.",
      });
  });
export const preferenceSchema = z.object({
  inApp: z.boolean(),
  emailEnabled: z.boolean(),
});
export const uuid = z.string().uuid();
