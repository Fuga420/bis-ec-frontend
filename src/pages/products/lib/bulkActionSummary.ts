import type {
  BulkPublishResultItem,
  BulkPublishStatus,
} from "@/pages/products/types";

/**
 * 一括操作（一括公開・一括アーカイブ）の結果を、画面上部に残すための1行要約。
 *
 * 結果モーダルを閉じた後も「何件成功して何件失敗したか」を確認できるように、
 * モーダルと同じ集計値からこの要約を作る（集計ロジックは変えない）。
 */

export type BulkActionKind = "publish" | "archive";

export interface BulkActionSummarySegment {
  label: string;
  count: number;
}

export interface BulkActionSummary {
  kind: BulkActionKind;
  /** 「一括公開」「一括アーカイブ」 */
  label: string;
  segments: BulkActionSummarySegment[];
  total: number;
  /** 失敗・一部成功・要確認を含むか（注意色で表示する） */
  hasFailure: boolean;
}

export interface BulkArchiveSummaryCounts {
  success: number;
  failed: number;
  skipped: number;
  unknown: number;
}

const PUBLISH_LABELS: Record<BulkPublishStatus, string> = {
  success: "成功",
  partial_success: "一部成功",
  already_completed: "処理不要",
  skipped: "スキップ",
  failed: "失敗",
};

// 成功と失敗は常に表示し、それ以外は0件のときに省略する（1行の見やすさを保つ）。
function isAlwaysShown(label: string): boolean {
  return label === "成功" || label === "失敗";
}

/** 一括公開の結果一覧から要約を作る。 */
export function buildBulkPublishSummary(
  results: BulkPublishResultItem[]
): BulkActionSummary {
  const counts: Record<BulkPublishStatus, number> = {
    success: 0,
    partial_success: 0,
    already_completed: 0,
    skipped: 0,
    failed: 0,
  };
  results.forEach((item) => {
    counts[item.status] += 1;
  });

  const segments: BulkActionSummarySegment[] = (
    [
      "success",
      "partial_success",
      "already_completed",
      "skipped",
      "failed",
    ] as BulkPublishStatus[]
  )
    .map((status) => ({ label: PUBLISH_LABELS[status], count: counts[status] }))
    .filter(
      (segment) => isAlwaysShown(segment.label) || segment.count > 0
    );

  return {
    kind: "publish",
    label: "一括公開",
    segments,
    total: results.length,
    hasFailure: counts.failed > 0 || counts.partial_success > 0,
  };
}

/** 一括アーカイブの件数から要約を作る。 */
export function buildBulkArchiveSummary(
  counts: BulkArchiveSummaryCounts
): BulkActionSummary {
  const segments: BulkActionSummarySegment[] = [
    { label: "成功", count: counts.success },
    { label: "スキップ", count: counts.skipped },
    { label: "要確認", count: counts.unknown },
    { label: "失敗", count: counts.failed },
  ].filter((segment) => isAlwaysShown(segment.label) || segment.count > 0);

  return {
    kind: "archive",
    label: "一括アーカイブ",
    segments,
    total:
      counts.success + counts.failed + counts.skipped + counts.unknown,
    hasFailure: counts.failed > 0 || counts.unknown > 0,
  };
}

/** 「一括公開：成功 2件／失敗 0件」の1行テキスト。 */
export function formatBulkActionSummary(summary: BulkActionSummary): string {
  const detail = summary.segments
    .map((segment) => `${segment.label} ${segment.count}件`)
    .join("／");
  return `${summary.label}：${detail}`;
}