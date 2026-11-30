import { memo } from "react";
import { Link } from "react-router-dom";
import type {
  AiBatchLightRunItem,
  AiBatchLightRunItemStatus,
} from "@/pages/products/types";

const STATUS_LABELS: Record<AiBatchLightRunItemStatus, string> = {
  success: "成功",
  failed: "失敗",
  skipped: "スキップ",
  pending: "未完了",
};

const STATUS_STYLES: Record<AiBatchLightRunItemStatus, string> = {
  success: "text-primary-700",
  failed: "text-amber-700",
  skipped: "text-foreground-500",
  pending: "text-foreground-400",
};

interface AiBatchLightResultRowProps {
  row: AiBatchLightRunItem;
}

/**
 * 実行履歴ダイアログ内のライト版明細1行。
 * 商品自身の status を優先して分類した成功・失敗・スキップと理由を表示する。
 */
function AiBatchLightResultRow({ row }: AiBatchLightResultRowProps) {
  const name = row.product_name.trim();
  const showReason =
    (row.status === "failed" || row.status === "skipped") && row.reason !== "";

  return (
    <div className="flex items-start gap-3 border-b border-background-200/70 px-6 py-2.5 transition-colors last:border-b-0 hover:bg-background-50">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p
            className={`min-w-0 max-w-full truncate text-[13px] font-medium leading-snug ${
              name ? "text-foreground-900" : "text-foreground-400"
            }`}
          >
            {name || "商品名未入力"}
          </p>
          <span className="admin-numeric shrink-0 text-[11px] leading-none text-foreground-400">
            {row.product_id}
          </span>
        </div>
        {showReason && (
          <p
            className={`mt-1 line-clamp-2 break-words text-[11px] leading-relaxed ${
              row.status === "failed" ? "text-amber-800" : "text-foreground-600"
            }`}
          >
            {row.reason}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 pt-0.5">
        <span
          className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium leading-none ${
            STATUS_STYLES[row.status]
          }`}
        >
          {row.status === "pending" && (
            <i className="ri-loader-4-line flex h-3 w-3 animate-spin items-center justify-center text-[12px]"></i>
          )}
          {STATUS_LABELS[row.status]}
        </span>
        {row.product_id && (
          <Link
            to={`/products/${row.product_id}`}
            className="inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap text-[11px] leading-none text-foreground-500 transition-colors hover:text-primary-700 hover:underline"
          >
            商品を開く
            <i className="ri-arrow-right-s-line flex h-3 w-3 items-center justify-center text-[12px]"></i>
          </Link>
        )}
      </div>
    </div>
  );
}

export default memo(AiBatchLightResultRow);