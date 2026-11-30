import { AppError } from "../../error/AppError";
import { prisma } from "../../lib/prisma";
import { DesignService } from "../design/design.service";
import {
  ICreateReportPayload,
  IReportFilterOptions,
  IUpdateReportPayload,
  REPORT_REASONS,
} from "./report.interface";

const MAX_REPORTS_PER_HOUR = 20;

const paginate = (page?: number | string, limit?: number | string) => {
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 20));
  return { page: p, limit: l, skip: (p - 1) * l };
};

/** Public list of report reasons, so the app can build the report dialog from the server. */
const getReasons = () => REPORT_REASONS;

/**
 * 1. Report an AI-generated image / video / music / audio.
 */
const createReport = async (reporterId: string, payload: ICreateReportPayload) => {
  const recentCount = await prisma.report.count({
    where: { reporterId, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recentCount >= MAX_REPORTS_PER_HOUR) {
    throw new AppError(
      "You have submitted too many reports in a short time. Please try again later.",
      429,
      "TOO_MANY_REPORTS"
    );
  }

  // Build the content snapshot. For saved designs it always comes from our own record,
  // never from the request, so a report can't be forged to point at someone else's URL.
  let snapshot: {
    designId: string | null;
    generationId: string | null;
    mediaType: any;
    contentUrl: string;
    thumbnailUrl: string | null;
    prompt: string | null;
  };

  if (payload.designId) {
    const design = await prisma.design.findUnique({ where: { id: payload.designId } });
    if (!design) {
      throw new AppError(
        "The reported content was not found. It may have already been removed.",
        404,
        "CONTENT_NOT_FOUND"
      );
    }
    snapshot = {
      designId: design.id,
      generationId: design.generationId ?? null,
      mediaType: design.mediaType,
      contentUrl: design.imageUrl,
      thumbnailUrl: design.thumbnailUrl ?? null,
      prompt: design.prompt ?? null,
    };
  } else {
    snapshot = {
      designId: null,
      generationId: payload.generationId ?? null,
      mediaType: payload.mediaType!,
      contentUrl: payload.mediaUrl!,
      thumbnailUrl: payload.thumbnailUrl ?? null,
      prompt: payload.prompt ?? null,
    };
  }

  // Same user reporting the same content again while it's still pending → no duplicates.
  const duplicate = await prisma.report.findFirst({
    where: {
      reporterId,
      status: "PENDING",
      ...(snapshot.designId ? { designId: snapshot.designId } : { contentUrl: snapshot.contentUrl }),
    },
  });
  if (duplicate) {
    throw new AppError(
      "You have already reported this content. Our team is reviewing it.",
      409,
      "ALREADY_REPORTED"
    );
  }

  const report = await prisma.report.create({
    data: {
      reporterId,
      ...snapshot,
      reason: payload.reason,
      details: payload.details || null,
    },
  });

  console.warn(
    `🚩 [Report]: ${report.id} ${report.reason} ${report.mediaType} reported by ${reporterId} (design: ${report.designId ?? "unsaved"})`
  );

  return report;
};

/**
 * 2. Reports submitted by the logged-in user.
 */
const getMyReports = async (userId: string, filters: IReportFilterOptions) => {
  const { page, limit, skip } = paginate(filters.page, filters.limit);
  const where = { reporterId: userId };

  const [data, total] = await Promise.all([
    prisma.report.findMany({ where, orderBy: { createdAt: "desc" }, skip, take: limit }),
    prisma.report.count({ where }),
  ]);

  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

/**
 * 3. Admin: list all reports (filter by status / reason / media type).
 */
const getAllReports = async (filters: IReportFilterOptions) => {
  const { page, limit, skip } = paginate(filters.page, filters.limit);
  const where: any = {};
  if (filters.status) where.status = String(filters.status).toUpperCase();
  if (filters.reason) where.reason = String(filters.reason).toUpperCase();
  if (filters.mediaType) where.mediaType = String(filters.mediaType).toUpperCase();

  const [data, total, pending] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: { reporter: { select: { id: true, name: true, email: true } } },
    }),
    prisma.report.count({ where }),
    prisma.report.count({ where: { status: "PENDING" } }),
  ]);

  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    stats: { pending },
  };
};

/**
 * 4. Admin: single report with reporter details.
 */
const getReportById = async (reportId: string) => {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: { reporter: { select: { id: true, name: true, email: true } } },
  });
  if (!report) throw new AppError("Report not found.", 404, "REPORT_NOT_FOUND");
  return report;
};

/**
 * 5. Admin: review a report. Optionally remove the reported content.
 */
const updateReport = async (
  adminId: string,
  adminRole: string,
  reportId: string,
  payload: IUpdateReportPayload
) => {
  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report) throw new AppError("Report not found.", 404, "REPORT_NOT_FOUND");

  let contentRemoved = false;
  if (payload.removeContent && report.designId) {
    try {
      await DesignService.deleteDesign(adminId, adminRole, report.designId);
      contentRemoved = true;
    } catch (err: any) {
      // Already deleted by the owner → nothing left to remove.
      if (err?.statusCode !== 404) throw err;
    }
  }

  const updated = await prisma.report.update({
    where: { id: reportId },
    data: {
      status: payload.status,
      adminNote: payload.adminNote ?? report.adminNote,
      reviewedById: adminId,
      reviewedAt: new Date(),
    },
  });

  return { ...updated, contentRemoved };
};

export const ReportService = {
  getReasons,
  createReport,
  getMyReports,
  getAllReports,
  getReportById,
  updateReport,
};
