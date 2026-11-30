import { Router } from "express";
import { auth } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { ReportController } from "./report.controller";
import { ReportValidation } from "./report.validation";

const router = Router();

// Reason list for the app's "Report" dialog (public)
router.get("/reasons", ReportController.getReasons);

// Report an image / video / music / audio
router.post(
  "/",
  auth("user", "admin"),
  validateRequest(ReportValidation.createReportValidationSchema),
  ReportController.createReport
);

// Reports submitted by the current user
router.get("/my", auth("user", "admin"), ReportController.getMyReports);

// ---- Admin ----
router.get("/", auth("admin"), ReportController.getAllReports);

router.get(
  "/:id",
  auth("admin"),
  validateRequest(ReportValidation.reportIdValidationSchema),
  ReportController.getReportById
);

router.patch(
  "/:id",
  auth("admin"),
  validateRequest(ReportValidation.updateReportValidationSchema),
  ReportController.updateReport
);

export const reportRoutes = router;
