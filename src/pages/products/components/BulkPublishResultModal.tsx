import {
  BULK_PUBLISH_RESULT_ORDER,
  BULK_PUBLISH_STATUS_LABELS,
  BULK_PUBLISH_STATUS_STYLES,
  countBulkResults,
} from "@/pages/products/lib/bulkPublish";
import type { BulkPublishResultItem } from "@/pages/products/types";

interface BulkPublishResultModalProps {
  results: BulkPublishResultItem[] | null;
  onClose: () => void;
}

/**
 * 一括公開の結果モーダル（商品一覧・カテゴリ別一覧で共通）。
 * 件数の内訳と商品別の理由を表示するだけで、再実行やデータ更新は行わない。
 */
export default function BulkPublishResultModal({
  results,
  onClose,
}: BulkPublishResultModalProps) {
  if (!results) return null;
  const counts = countBulkResults(results);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg border border-background-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <i className="ri-file-list-3-line w-5 h-5 flex items-center justify-center text-primary-600"></i>
          <h3 className="text-[16px] font-semibold leading-[1.4] text-foreground-950">
            一括公開の結果
          </h3>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {BULK_PUBLISH_RESULT_ORDER.map((status) => (
            <div
              key={status}
              className="rounded-md bg-background-100 px-3 py-2 text-center"
            >
              <p className="text-[12px] text-foreground-500">
                {BULK_PUBLISH_STATUS_LABELS[status]}
              </p>
              <p className="admin-numeric text-[15px] font-semibold text-foreground-950">
                {counts[status]} 件
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-md border border-background-200">
          {results.map((item) => (
            <div
              key={item.product_id}
              className="flex items-start gap-3 border-b border-background-200 px-3 py-2.5 last:border-b-0"
            >
              <span
                className={`mt-0.5 inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-md px-2 text-[12px] font-medium leading-none ${
                  BULK_PUBLISH_STATUS_STYLES[item.status]
                }`}
              >
                {BULK_PUBLISH_STATUS_LABELS[item.status]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground-950">
                  {item.product_name}
                </p>
                <p className="admin-numeric truncate text-[12px] text-foreground-500">
                  {item.product_id}
                </p>
                {item.reason && (
                  <p className="mt-0.5 text-xs text-foreground-600">
                    {item.reason}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bis-btn bis-btn-primary"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}