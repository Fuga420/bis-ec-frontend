import {
  formatBulkActionSummary,
  type BulkActionSummary,
} from "@/pages/products/lib/bulkActionSummary";

interface BulkActionResultSummaryBarProps {
  summary: BulkActionSummary | null;
  /** 利用者が自分で消すまで表示を残す */
  onDismiss: () => void;
}

/**
 * 一括操作の結果要約（一括公開・一括アーカイブ共通）。
 *
 * 結果モーダルを見逃しても確認できるよう、モーダルを閉じた後も
 * 画面上部に1行で残す。閉じる操作は利用者が明示的に行う。
 */
export default function BulkActionResultSummaryBar({
  summary,
  onDismiss,
}: BulkActionResultSummaryBarProps) {
  if (!summary) return null;

  const warning = summary.hasFailure;
  const text = formatBulkActionSummary(summary);

  return (
    <div className="bis-action-summary" role="status" aria-live="polite">
      <div
        className={`flex items-start gap-2.5 rounded-lg border bg-white px-3 py-2 shadow-lg ${
          warning ? "border-amber-300" : "border-primary-200"
        }`}
      >
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            warning
              ? "bg-amber-100 text-amber-700"
              : "bg-primary-100 text-primary-700"
          }`}
          aria-hidden="true"
        >
          <i
            className={`${warning ? "ri-error-warning-line" : "ri-checkbox-circle-line"} leading-none`}
          ></i>
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-foreground-950">
          {text}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="この結果表示を閉じる"
          title="閉じる"
          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground-400 transition-colors hover:bg-background-100 hover:text-foreground-800"
        >
          <i className="ri-close-line leading-none" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  );
}