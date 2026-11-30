import { useEffect, useMemo, useState } from "react";
import { parseMinMarkupPercent } from "@/pages/products/components/AiBatchConfirmModal";
import { useAiBatch } from "@/pages/products/context/AiBatchProvider";
import { useBulkArchive } from "@/pages/products/hooks/useBulkArchive";
import { computePlan, processOneProduct } from "@/pages/products/lib/bulkPublish";
import { getProductDisplayTitle } from "@/pages/products/lib/productTitle";
import {
  buildBulkArchiveSummary,
  buildBulkPublishSummary,
  type BulkActionSummary,
} from "@/pages/products/lib/bulkActionSummary";
import type {
  AdminProduct,
  BulkPublishResultItem,
} from "@/pages/products/types";

interface UseProductBulkActionsParams {
  /** 選択中の商品（ページを跨いだ全件） */
  selectedProducts: AdminProduct[];
  isTestMode: boolean;
  /** 選択を解除する（実行後の後片付け） */
  clearSelection: () => void;
  /** 一覧を再取得する */
  onReload: () => void;
}

/**
 * カテゴリ別一覧で使う一括操作の状態。
 *
 * 商品一覧（/products）と同じ既存の処理（一括公開・一括AI生成・一括アーカイブ）を
 * 同じ順序・同じ確認手順で呼び出す。新しいAPIは追加していない。
 * 画面側は選択（useProductSelection）と組み合わせて使う。
 */
export function useProductBulkActions({
  selectedProducts,
  isTestMode,
  clearSelection,
  onReload,
}: UseProductBulkActionsParams) {
  const aiBatch = useAiBatch();
  const archive = useBulkArchive();

  const [withPaymentLink, setWithPaymentLink] = useState(true);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 });
  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
  const [bulkResults, setBulkResults] = useState<BulkPublishResultItem[] | null>(
    null
  );
  const [isArchiveConfirmOpen, setIsArchiveConfirmOpen] = useState(false);
  const [isAiConfirmOpen, setIsAiConfirmOpen] = useState(false);
  const [minMarkupPercent, setMinMarkupPercent] = useState("30");
  // 結果モーダルを閉じた後も画面上部に残す、直近の一括操作の要約
  const [summary, setSummary] = useState<BulkActionSummary | null>(null);

  // 一括アーカイブが終わったら要約を残す（逐次実行の結果が確定したタイミングで1回だけ）。
  useEffect(() => {
    if (archive.isRunning || !archive.results || !archive.counts) return;
    setSummary(buildBulkArchiveSummary(archive.counts));
  }, [archive.isRunning, archive.results, archive.counts]);

  const plan = useMemo(
    () => computePlan(selectedProducts, withPaymentLink),
    [selectedProducts, withPaymentLink]
  );

  const aiTargets = useMemo(
    () =>
      selectedProducts.map((product) => ({
        product_id: product.product_id,
        product_name: getProductDisplayTitle(product),
      })),
    [selectedProducts]
  );

  const isAnyBulkBusy = isBulkProcessing || archive.isRunning;
  const isAiStartDisabled = aiBatch.isBusy || isAnyBulkBusy;

  // --- 一括公開 ---------------------------------------------------------
  const openBulkPublishConfirm = () => setIsBulkConfirmOpen(true);
  const closeBulkPublishConfirm = () => {
    if (isBulkProcessing) return;
    setIsBulkConfirmOpen(false);
  };

  const runBulkPublish = async () => {
    if (isBulkProcessing) return;
    const targets = selectedProducts;
    setIsBulkConfirmOpen(false);
    setIsBulkProcessing(true);
    // 前回の結果が残っていると最新の処理結果と取り違えるため、開始時に消す
    setSummary(null);
    setBulkProgress({ done: 0, total: targets.length });

    const results: BulkPublishResultItem[] = [];
    // バックエンドにbatch APIは作らず、1件ずつ直列処理する
    for (let i = 0; i < targets.length; i += 1) {
      // 既存の一括公開処理をそのまま使う（処理順・判定は変更しない）
      // eslint-disable-next-line no-await-in-loop
      const result = await processOneProduct(targets[i], withPaymentLink);
      results.push(result);
      setBulkProgress({ done: i + 1, total: targets.length });
    }

    setIsBulkProcessing(false);
    setBulkResults(results);
    setSummary(buildBulkPublishSummary(results));
  };

  const closeBulkResult = () => {
    setBulkResults(null);
    clearSelection();
    onReload();
  };

  // --- 一括アーカイブ ---------------------------------------------------
  const openArchiveConfirm = () => setIsArchiveConfirmOpen(true);
  const closeArchiveConfirm = () => {
    if (archive.isRunning) return;
    setIsArchiveConfirmOpen(false);
  };

  const runBulkArchive = () => {
    if (archive.isRunning || selectedProducts.length === 0) return;
    setIsArchiveConfirmOpen(false);
    setSummary(null);
    archive.run(selectedProducts);
  };

  const closeArchiveResult = () => {
    archive.dismiss();
    clearSelection();
    onReload();
  };

  // --- 一括AI生成 -------------------------------------------------------
  const openAiBatchConfirm = () => {
    aiBatch.clearError();
    setIsAiConfirmOpen(true);
  };
  const closeAiBatchConfirm = () => setIsAiConfirmOpen(false);

  const startAiBatch = async (forceRegenerate = false) => {
    if (aiBatch.isSubmitting || aiTargets.length === 0) return;
    const percent = parseMinMarkupPercent(minMarkupPercent);
    if (percent === null) return;
    const rate = Math.round((percent / 100) * 10000) / 10000;
    const ok = await aiBatch.start(aiTargets, rate, {
      testOnly: isTestMode,
      forceRegenerate,
    });
    if (ok) {
      setIsAiConfirmOpen(false);
      clearSelection();
    }
  };

  const startScheduledAiBatch = async (
    scheduledAtIso: string,
    forceRegenerate = false
  ) => {
    if (aiBatch.isSubmitting || aiTargets.length === 0) return;
    const percent = parseMinMarkupPercent(minMarkupPercent);
    if (percent === null) return;
    const rate = Math.round((percent / 100) * 10000) / 10000;
    const ok = await aiBatch.schedule(aiTargets, scheduledAtIso, rate, {
      testOnly: isTestMode,
      forceRegenerate,
    });
    if (ok) {
      setIsAiConfirmOpen(false);
      clearSelection();
    }
  };

  return {
    aiBatch,
    archive,
    plan,
    aiTargets,
    withPaymentLink,
    setWithPaymentLink,
    isBulkProcessing,
    bulkProgress,
    isBulkConfirmOpen,
    bulkResults,
    isArchiveConfirmOpen,
    isAiConfirmOpen,
    isAnyBulkBusy,
    isAiStartDisabled,
    summary,
    dismissSummary: () => setSummary(null),
    minMarkupPercent,
    setMinMarkupPercent,
    openBulkPublishConfirm,
    closeBulkPublishConfirm,
    runBulkPublish,
    closeBulkResult,
    openArchiveConfirm,
    closeArchiveConfirm,
    runBulkArchive,
    closeArchiveResult,
    openAiBatchConfirm,
    closeAiBatchConfirm,
    startAiBatch,
    startScheduledAiBatch,
  };
}

export type ProductBulkActions = ReturnType<typeof useProductBulkActions>;