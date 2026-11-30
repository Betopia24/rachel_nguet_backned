import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { ReportService } from "./report.service";

const getReasons = catchAsync(async (req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report reasons retrieved successfully",
    data: ReportService.getReasons(),
  });
});

const createReport = catchAsync(async (req: Request, res: Response) => {
  const result = await ReportService.createReport(req.user!.id, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Thank you. Your report has been submitted and our team will review it.",
    data: result,
  });
});

const getMyReports = catchAsync(async (req: Request, res: Response) => {
  const result = await ReportService.getMyReports(req.user!.id, req.query);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Your reports retrieved successfully",
    data: result.data,
    metaData: result.meta,
  });
});

const getAllReports = catchAsync(async (req: Request, res: Response) => {
  const result = await ReportService.getAllReports(req.query);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Reports retrieved successfully",
    data: result.data,
    metaData: result.meta,
    stats: result.stats,
  });
});

const getReportById = catchAsync(async (req: Request, res: Response) => {
  const result = await ReportService.getReportById(req.params.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report retrieved successfully",
    data: result,
  });
});

const updateReport = catchAsync(async (req: Request, res: Response) => {
  const admin = req.user!;
  const result = await ReportService.updateReport(admin.id, admin.role, req.params.id, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Report updated successfully",
    data: result,
  });
});

export const ReportController = {
  getReasons,
  createReport,
  getMyReports,
  getAllReports,
  getReportById,
  updateReport,
};
