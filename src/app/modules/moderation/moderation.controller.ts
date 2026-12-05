import { Request, Response } from "express";
import { AppError } from "../../error/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { ModerationService } from "./moderation.service";

/**
 * Pre-check a prompt before generating (lets the app warn the user instantly).
 * The generate endpoints ALWAYS run the same check again on the server.
 */
const checkPrompt = catchAsync(async (req: Request, res: Response) => {
  const result = await ModerationService.checkText(req.body.prompt);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.allowed ? "Prompt is allowed." : ModerationService.USER_MESSAGE,
    data: {
      allowed: result.allowed,
      categories: result.categories,
    },
  });
});

/** Pre-check an image (multipart field "image") before uploading / animating it. */
const checkImage = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new AppError("Please provide an image file to check.", 400);
  }
  const result = await ModerationService.checkImageBuffer(req.file.buffer, req.file.mimetype);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.allowed ? "Image is allowed." : ModerationService.USER_IMAGE_MESSAGE,
    data: {
      allowed: result.allowed,
      categories: result.categories,
      // false when OPENAI_API_KEY is not configured: the image was not actually checked.
      checked: !result.aiSkipped,
    },
  });
});

export const ModerationController = {
  checkPrompt,
  checkImage,
};
