export const REPORT_REASONS = [
  { value: "SEXUAL_CONTENT", label: "Sexual or explicit content" },
  { value: "VIOLENCE", label: "Violent or graphic content" },
  { value: "HATE_OR_HARASSMENT", label: "Hateful or harassing content" },
  { value: "ILLEGAL_ACTIVITY", label: "Illegal or dangerous activity" },
  { value: "COPYRIGHT", label: "Copyright or intellectual property" },
  { value: "MISINFORMATION", label: "Misleading or false content" },
  { value: "SPAM", label: "Spam" },
  { value: "OTHER", label: "Something else" },
] as const;

export type TReportReason = (typeof REPORT_REASONS)[number]["value"];
export type TReportStatus = "PENDING" | "REVIEWED" | "ACTION_TAKEN" | "DISMISSED";
export type TMediaType = "IMAGE" | "VIDEO" | "MUSIC" | "AUDIO";

export interface ICreateReportPayload {
  /** Saved design being reported (preferred). */
  designId?: string;
  /** For content that was never saved to My Designs. */
  mediaUrl?: string;
  mediaType?: TMediaType;
  thumbnailUrl?: string;
  prompt?: string;
  generationId?: string;
  reason: TReportReason;
  details?: string;
}

export interface IUpdateReportPayload {
  status: TReportStatus;
  adminNote?: string;
  /** Also delete the reported design (and its files) when taking action. */
  removeContent?: boolean;
}

export interface IReportFilterOptions {
  status?: string;
  reason?: string;
  mediaType?: string;
  page?: number | string;
  limit?: number | string;
}
