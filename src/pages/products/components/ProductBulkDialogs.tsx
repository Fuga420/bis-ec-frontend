import { useState } from "react";
import AiBatchConfirmModal, {
  type AiBatchGenerationMode,
} from "@/pages/products/components/AiBatchConfirmModal";
import BulkArchiveConfirmModal from "@/pages/products/components/BulkArchiveConfirmModal";
import BulkArchiveResultModal from "@/pages/products/components/BulkArchiveResultModal";
import BulkPublishConfirmDialog from "@/pages/products/components/BulkPublishConfirmDialog";
import BulkPublishResultModal from "@/pages/products/components/BulkPublishResultModal";
import BulkActionResultSummaryBar from "@/pages/products/components/BulkActionResultSummaryBar";
import type { ProductBulkActions } from "@/pages/products/hooks/useProductBulkActions";

interface ProductBulkDialogsProps {
  bulk: ProductBulkActions;
  isTestMode: boolean;
  /** 画面内で完結しない追加ダイアログ（ポケカのライト版など）を出さない場合は false */
  enableAiConfirm?: boolean;
}

/**
 * カテゴリ別一覧の一括操作ダイアログ一式（商品一覧と同じ確認手順・同じ表示）。
 * 破壊的操作の確認は省略しない。
 */
export default function ProductBulkDialogs({
  bulk,
  isTestMode,
  enableAiConfirm = true,
}: ProductBulkDialogsProps) {
  const [generationMode, setGenerationMode] =
    useState<AiBatchGenerationMode>("normal");
  const count = bulk.aiTargets.length;

  // カテゴリ別一覧では通常版のみを使う（ライト版はPokémon Cardページの既存パネルで実行する）。
  // 選択商品はすべて通常商品として扱い、ライト版を選んだ場合は実行させない。
  const lightVersion = {
    status: "ready" as const,
    pokecaCount: 0,
    normalCount: count,
  };

  return (
    <>
      {/* 結果モーダルを閉じた後も、画面上部に直近の一括操作の結果を残す */}
      <BulkActionResultSummaryBar
        summary={bulk.summary}
        onDismiss={bulk.dismissSummary}
      />

      <BulkPublishConfirmDialog
        open={bulk.isBulkConfirmOpen}
        count={count}
        plan={bulk.plan}
        withPaymentLink={bulk.withPaymentLink}
        onWithPaymentLinkChange={bulk.setWithPaymentLink}
        isProcessing={bulk.isBulkProcessing}
        progress={bulk.bulkProgress}
        onCancel={bulk.closeBulkPublishConfirm}
        onConfirm={() => void bulk.runBulkPublish()}
      />

      <BulkPublishResultModal
        results={bulk.bulkResults}
        onClose={bulk.closeBulkResult}
      />

      {enableAiConfirm && (
        <AiBatchConfirmModal
          open={bulk.isAiConfirmOpen}
          count={count}
          targets={bulk.aiTargets}
          isBusy={bulk.aiBatch.isSubmitting || bulk.aiBatch.isBusy}
          errorMessage={bulk.aiBatch.errorMessage}
          minMarkupPercent={bulk.minMarkupPercent}
          onMinMarkupPercentChange={bulk.setMinMarkupPercent}
          generationMode={generationMode}
          onGenerationModeChange={setGenerationMode}
          lightVersion={lightVersion}
          onConfirmLight={() => undefined}
          onCancel={bulk.closeAiBatchConfirm}
          onConfirmImmediate={(forceRegenerate) =>
            void bulk.startAiBatch(forceRegenerate)
          }
          onConfirmSchedule={(scheduledAtIso, forceRegenerate) =>
            void bulk.startScheduledAiBatch(scheduledAtIso, forceRegenerate)
          }
          testOnly={isTestMode}
        />
      )}

      <BulkArchiveConfirmModal
        open={bulk.isArchiveConfirmOpen}
        count={count}
        isRunning={bulk.archive.isRunning}
        progress={bulk.archive.progress}
        onCancel={bulk.closeArchiveConfirm}
        onConfirm={bulk.runBulkArchive}
      />

      <BulkArchiveResultModal
        results={bulk.archive.results}
        counts={bulk.archive.counts}
        isRunning={bulk.archive.isRunning}
        progress={bulk.archive.progress}
        onRetryFailed={bulk.archive.retryFailed}
        onReverifyUnknown={bulk.archive.reverifyUnknown}
        onClose={bulk.closeArchiveResult}
      />
    </>
  );
}