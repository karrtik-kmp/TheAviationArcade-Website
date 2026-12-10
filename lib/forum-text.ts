/** Forum limits and labels shared by the server and the browser (contract 0.53.0, B-4). No imports: keeps the client bundle small. */

export const COMMENT_MAX = 2000;
export const APPEAL_MAX = 1000;
export const NOTE_MAX = 500;
/** Lengths are code points after NFC, as the backend counts them (client rule 4). */
export const textLength = (value: string) => [...value.normalize("NFC")].length;

export const REPORT_REASONS = ["spam", "abuse", "off_topic", "inappropriate", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
/** Our wording, PROVISIONAL until Josh confirms or renames the reasons (user ruling U-4, 2026-12-10). */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam",
  abuse: "Abuse or harassment",
  off_topic: "Off topic",
  inappropriate: "Inappropriate content",
  other: "Something else",
};

/** B-5: no Callsign, no posting. The member claims one inline (ruling 2026-12-10, "Yes, let it") or in the app. */
export const CALLSIGN_REQUIRED = "Choose a Callsign to join the discussion. Other members see it next to your comments.";
export const CALLSIGN_APP = "You can also choose your Callsign in the Airplane Games app.";
/** The backend's format after trimming (contract 0.34.0): 3 to 16 ASCII letters or digits, stored upper case. */
export const CALLSIGN_PATTERN = /^[A-Za-z0-9]{3,16}$/;
export const CALLSIGN_FORMAT = "Use 3 to 16 letters or digits, with no spaces or symbols.";
