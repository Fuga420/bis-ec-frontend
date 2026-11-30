import type { ProductBulkActions } from "@/pages/products/hooks/useProductBulkActions";

interface ProductBulkActionButtonsProps {
  bulk: ProductBulkActions;
  isTestMode: boolean;
  /** アーカイブ済み一覧など、アーカイブ操作を出さない場合に true */
  isArchived?: boolean;
  /**
   * 既存のAI生成パネルを開く場合に指定する（Pokémon Cardのライト版など）。
   * 未指定の場合は商品一覧と同じ一括AI生成の確認ダイアログを開く。
   */
  onOpenAiPanel?: () => void;
  aiLabel?: string;
}

/**
 * 一括操作バーの中身（商品一覧と同じ操作・同じ文言・同じ順序）。
 * 実際の処理は呼び出し側（一括公開・一括AI生成・一括アーカイブ）をそのまま使う。
 */
export default function ProductBulkActionButtons({
  bulk,
  isTestMode,
  isArchived = false,
  onOpenAiPanel,
  aiLabel,
}: ProductBulkActionButtonsProps) {
  const count = bulk.aiTargets.length;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {bulk.isBulkProcessing && (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-foreground-500">
          <i className="ri-loader-4-line animate-spin text-base w-4 h-4 flex items-center justify-center"></i>
          処理中 {bulk.bulkProgress.done} / {bulk.bulkProgress.total}件
        </span>
      )}
      {bulk.archive.isRunning && (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-foreground-500">
          <i className="ri-loader-4-line animate-spin text-base w-4 h-4 flex items-center justify-center"></i>
          アーカイブ中 {bulk.archive.progress.done} / {bulk.archive.progress.total}件
        </span>
      )}

      {!isTestMode && (
        <button
          type="button"
          onClick={bulk.openBulkPublishConfirm}
          disabled={bulk.isAnyBulkBusy}
          className="bis-btn bis-btn-sm bis-btn-secondary"
        >
          {count > 1 ? "一括公開" : "公開"}
        </button>
      )}

      <button
        type="button"
        onClick={onOpenAiPanel ?? bulk.openAiBatchConfirm}
        disabled={onOpenAiPanel ? false : bulk.isAiStartDisabled}
        className="bis-btn bis-btn-sm bis-btn-secondary"
      >
        {aiLabel ?? (count > 1 ? "一括AI生成" : "AI生成")}
      </button>

      {!isArchived && (
        <button
          type="button"
          onClick={bulk.openArchiveConfirm}
          disabled={bulk.isAnyBulkBusy}
          className="bis-btn bis-btn-sm bis-btn-secondary"
        >
          {count > 1 ? "一括アーカイブ" : "アーカイブ"}
        </button>
      )}
    </div>
  );
}