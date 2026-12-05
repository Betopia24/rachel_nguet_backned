import { Router } from "express";
import { auth } from "../../middleware/auth";
import { uploadImage } from "../../middleware/fileUpload";
import { validateRequest } from "../../middleware/validateRequest";
import { ModerationController } from "./moderation.controller";
import { ModerationValidation } from "./moderation.validation";

const router = Router();

// 1. Check whether a prompt is allowed (no 18+ / sexual / nude content)
router.post(
  "/check-prompt",
  auth("user", "admin"),
  validateRequest(ModerationValidation.checkPromptValidationSchema),
  ModerationController.checkPrompt
);

// 2. Check whether an image is allowed (multipart field "image")
router.post(
  "/check-image",
  auth("user", "admin"),
  uploadImage.single("image"),
  ModerationController.checkImage
);

export const moderationRoutes = router;
