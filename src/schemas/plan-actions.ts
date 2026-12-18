import { z } from "zod";

const featureSchema = z.record(z.string(), z.boolean());
const limitSchema = z.record(z.string(), z.number().int().min(0));

export const planInputSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(50),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  features: featureSchema,
  limits: limitSchema,
  is_active: z.boolean().default(true),
  is_default: z.boolean().default(false),
  display_order: z.number().int().min(0).default(0),
});

export type PlanInput = z.infer<typeof planInputSchema>;

const featureBaseSchema = z.object({
  label: z.string().trim().min(1, "El label es obligatorio").max(120),
  description: z.string().trim().min(1, "La descripción es obligatoria").max(500),
  kind: z.enum(["boolean", "limit"]),
  group: z.string().trim().min(1, "El grupo es obligatorio").max(80),
  default: z.union([z.boolean(), z.number().int().min(0)]),
  is_active: z.boolean().default(true),
  display_order: z.number().int().min(0).default(0),
});

export const createFeatureSchema = featureBaseSchema
  .extend({
    key: z
      .string()
      .trim()
      .regex(
        /^[a-z][a-zA-Z0-9]*$/,
        "La key debe empezar en minúscula y ser alfanumérica",
      )
      .max(80),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "boolean" && typeof value.default !== "boolean") {
      ctx.addIssue({
        code: "custom",
        path: ["default"],
        message: "El default debe ser booleano.",
      });
    }
    if (value.kind === "limit" && typeof value.default !== "number") {
      ctx.addIssue({
        code: "custom",
        path: ["default"],
        message: "El default debe ser numérico.",
      });
    }
  });

export const updateFeatureSchema = featureBaseSchema
  .partial()
  .superRefine((value, ctx) => {
    if (value.kind === undefined) return;
    if (value.default === undefined) return;
    if (value.kind === "boolean" && typeof value.default !== "boolean") {
      ctx.addIssue({
        code: "custom",
        path: ["default"],
        message: "El default debe ser booleano.",
      });
    }
    if (value.kind === "limit" && typeof value.default !== "number") {
      ctx.addIssue({
        code: "custom",
        path: ["default"],
        message: "El default debe ser numérico.",
      });
    }
  });

export type CreateFeatureInput = z.infer<typeof createFeatureSchema>;
export type UpdateFeatureInput = z.infer<typeof updateFeatureSchema>;
