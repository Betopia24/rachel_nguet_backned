import { z } from "zod";
import { REPORT_REASONS } from "./report.interface";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id.");
const reasonValues = REPORT_REASONS.map((r) => r.value) as [string, ...string[]];

const createReportValidationSchema = z.object({
  body: z
    .object({
      designId: objectId.optional(),
      mediaUrl: z.string().url("mediaUrl must be a valid URL.").optional(),
      mediaType: z.enum(["IMAGE", "VIDEO", "MUSIC", "AUDIO"]).optional(),
      thumbnailUrl: z.string().url("thumbnailUrl must be a valid URL.").optional(),
      prompt: z.string().max(2000).optional(),
      generationId: z.string().trim().min(1).max(64).optional(),
      reason: z.enum(reasonValues, {
        errorMap: (issue) => ({
          message:
            issue.code === "invalid_type" && issue.received === "undefined"
              ? "Please select a reason for your report."
              : "Please select a valid reason for your report.",
        }),
      }),
      details: z.string().trim().max(500, "Details cannot exceed 500 characters.").optional(),
    })
    .refine((b) => !!b.designId || (!!b.mediaUrl && !!b.mediaType), {
      message: "Provide either designId, or both mediaUrl and mediaType.",
      path: ["designId"],
    }),
});

const updateReportValidationSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(["PENDING", "REVIEWED", "ACTION_TAKEN", "DISMISSED"], {
      required_error: "status is required.",
    }),
    adminNote: z.string().trim().max(1000).optional(),
    removeContent: z.boolean().optional(),
  }),
});

const reportIdValidationSchema = z.object({
  params: z.object({ id: objectId }),
});

export const ReportValidation = {
  createReportValidationSchema,
  updateReportValidationSchema,
  reportIdValidationSchema,
};
