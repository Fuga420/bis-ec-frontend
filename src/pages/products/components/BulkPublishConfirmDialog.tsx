import type { BulkPlan } from "@/pages/products/lib/bulkPublish";

interface BulkPublishConfirmDialogProps {
  open: boolean;
  count: number;
  plan: BulkPlan;
  withPaymentLink: boolean;
  onWithPaymentLinkChange: (next: boolean) => void;
  isProcessing: boolean;
  progress: { done: number; total: number };
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * 一括公開の確認ダイアログ（商品一覧・カテゴリ別一覧で共通）。
 * 処理内容・件数の内訳・注意事項は従来の文言のまま、表示だけを共通化している。
 */
export default function BulkPublishConfirmDialog({
  open,
  count,
  plan,
  withPaymentLink,
  onWithPaymentLinkChange,
  isProcessing,
  progress,
  onCancel,
  onConfirm,
}: BulkPublishConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bis-modal-panel w-full max-w-lg rounded-lg border border-background-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <i className="ri-upload-2-line w-5 h-5 flex items-center justify-center text-primary-600"></i>
          <h3 className="text-[16px] font-semibold leading-[1.4] text-foreground-950">
            一括公開の確認
          </h3>
        </div>
        <p className="mt-3 text-sm text-foreground-700">
          選択中の <span className="font-bold">{count}</span>{" "}
          件を処理します。内容を確認してください。
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="rounded-md bg-background-100 px-3 py-2">
            <p className="text-[12px] text-foreground-500">Square商品を作成</p>
            <p className="admin-numeric text-[15px] font-semibold text-foreground-950">
              {plan.squareCreate} 件
            </p>
          </div>
          <div className="rounded-md bg-background-100 px-3 py-2">
            <p className="text-[12px] text-foreground-500">公開対象</p>
            <p className="admin-numeric text-[15px] font-semibold text-foreground-950">
              {plan.publish} 件
            </p>
          </div>
          <div className="rounded-md bg-background-100 px-3 py-2">
            <p className="text-[12px] text-foreground-500">
              決済リンクのみ生成対象
            </p>
            <p className="admin-numeric text-[15px] font-semibold text-foreground-950">
              {plan.linkOnly} 件
            </p>
          </div>
          <div className="rounded-md bg-background-100 px-3 py-2">
            <p className="text-[12px] text-foreground-500">
              処理不要（完了済み）
            </p>
            <p className="admin-numeric text-[15px] font-semibold text-foreground-950">
              {plan.completed} 件
            </p>
          </div>
          <div className="rounded-md bg-background-100 px-3 py-2">
            <p className="text-[12px] text-foreground-500">スキップ対象</p>
            <p className="admin-numeric text-[15px] font-semibold text-foreground-950">
              {plan.skipped} 件
            </p>
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={withPaymentLink}
            onChange={(event) => onWithPaymentLinkChange(event.target.checked)}
            disabled={isProcessing}
            className="h-4 w-4 cursor-pointer accent-primary-500 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <span className="text-sm font-medium text-foreground-800">
            Square決済リンクも同時に生成する
          </span>
        </label>

        <p className="mt-3 flex items-start gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
          <i className="ri-information-line mt-0.5 w-4 h-4 flex items-center justify-center"></i>
          Square未連携の商品は、公開前にSquare本番へ新規作成します（連携済みの商品は既存IDを再利用し、重複作成しません）。Square商品の作成に失敗した商品は、公開・決済リンク生成を行わず理由を表示します。Square連携済み商品は、公開時にSquare側の在庫も販売可能状態（在庫1）へ同期されます。
        </p>

        {isProcessing && (
          <div className="mt-3 rounded-md bg-background-100 px-3 py-2">
            <div className="flex items-center gap-2">
              <i className="ri-loader-4-line animate-spin w-4 h-4 flex items-center justify-center text-primary-600"></i>
              <span className="text-xs font-bold text-foreground-700">
                処理中 {progress.done} / {progress.total}件
              </span>
            </div>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="bis-btn bis-btn-secondary"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className="bis-btn bis-btn-primary"
          >
            {isProcessing ? (
              <>
                <i className="ri-loader-4-line animate-spin w-4 h-4 flex items-center justify-center"></i>
                処理中...
              </>
            ) : (
              "実行する"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}