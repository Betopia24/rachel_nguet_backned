import { z } from "zod";

const checkPromptValidationSchema = z.object({
  body: z.object({
    prompt: z
      .string({ required_error: "Prompt is required." })
      .trim()
      .min(1, "Prompt cannot be empty.")
      .max(10000, "Prompt is too long."),
  }),
});

export const ModerationValidation = {
  checkPromptValidationSchema,
};
