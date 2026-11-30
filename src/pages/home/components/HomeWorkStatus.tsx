import { Link } from "react-router-dom";
import { useAiBatch } from "@/pages/products/context/AiBatchProvider";
import { AI_BATCH_STATUS_LABELS } from "@/pages/products/lib/aiBatch";
import HomeBulkImportStatusRow from "@/pages/home/components/HomeBulkImportStatusRow";
import type {
  HomeDataState,
  HomeDocumentSummary,
} from "@/pages/home/hooks/useHomeSummary";

interface HomeWorkStatusProps {
  documentState: HomeDataState;
  documents: HomeDocumentSummary;
  onReloadDocuments: () => void;
}

function formatCount(value: number): string {
  return value.toLocaleString("ja-JP");
}

const RELOAD_BUTTON_CLASS =
  "shrink-0 cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[12px] font-medium text-foreground-600 transition-colors hover:bg-background-100 hover:text-foreground-900";

/**
 * 作業状況。仕入照合とAI生成を、1枚のカードの中で行として並べる。
 * 数値は既存の取得結果だけを使い、取得できない場合は
 * 件数を出さずに「仕入・書類」への導線だけを残す。
 * 取得が返らないまま読み込み表示が残り続けないよう、取得側で打ち切りを入れている。
 */
export default function HomeWorkStatus({
  documentState,
  documents,
  onReloadDocuments,
}: HomeWorkStatusProps) {
  const aiBatch = useAiBatch();
  const activeRun = aiBatch.runs.find((run) => run.is_active) ?? null;
  const latestRun = aiBatch.runs[0] ?? null;

  const currentStatus =
    activeRun?.overall_status ??
    (aiBatch.hasActiveBatch ? aiBatch.batchStatus : null);
  const isRunning = currentStatus !== null;

  // 実行中の件数は、実行履歴の集計値を優先し、無い場合だけ取得済みの内訳から数える。
  const currentCounts = activeRun
    ? `完了 ${formatCount(activeRun.completed_count)} / 対象 ${formatCount(
        activeRun.eligible_count
      )}${activeRun.failed_count > 0 ? ` ・ 失敗 ${formatCount(activeRun.failed_count)}` : ""}`
    : aiBatch.hasActiveBatch && aiBatch.countsConfirmed && aiBatch.items
      ? `完了 ${formatCount(
          aiBatch.items.filter((item) => item.status === "completed").length
        )} / 対象 ${formatCount(aiBatch.items.length)}`
      : "";

  // 過去の失敗は現在の処理とは分けて、直近の結果としてだけ示す。
  const pastFailure =
    !isRunning &&
    latestRun &&
    (latestRun.failed_count > 0 ||
      latestRun.overall_status === "failed" ||
      latestRun.overall_status === "partially_failed")
      ? latestRun.failed_count > 0
        ? `直近の実行に失敗 ${formatCount(latestRun.failed_count)} 件`
        : "直近の実行に失敗"
      : "";

  const aiSummary = isRunning
    ? currentCounts || "実行中"
    : "実行中の処理なし";

  const canShowDocumentCounts =
    documentState === "success" &&
    documents.total !== null &&
    documents.pending !== null;

  return (
    <div className="divide-y divide-background-200">
      {/* 仕入照合 */}
      {documentState === "error" ? (
        <div className="flex flex-col gap-1.5 py-2.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[13px] font-semibold text-foreground-900">
              仕入照合
            </span>
            <span className="break-words text-[12px] text-foreground-500">
              件数を取得できませんでした
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
            <Link
              to="/documents"
              className="cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[12px] font-medium text-foreground-600 transition-colors hover:bg-background-100 hover:text-foreground-900"
            >
              仕入・書類
            </Link>
            <button
              type="button"
              onClick={onReloadDocuments}
              className={RELOAD_BUTTON_CLASS}
            >
              再読み込み
            </button>
          </div>
        </div>
      ) : (
        <Link
          to="/documents"
          className="-mx-1 flex cursor-pointer flex-col gap-1.5 rounded-md px-1 py-2.5 first:pt-0 transition-colors hover:bg-background-50 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-2"
        >
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="text-[13px] font-semibold text-foreground-900">
              仕入照合
            </p>
            <p className="break-words text-[12px] text-foreground-500">
              {canShowDocumentCounts
                ? `全 ${formatCount(documents.total ?? 0)} 件`
                : "取得中"}
            </p>
          </div>
          {canShowDocumentCounts && (
            <p className="flex shrink-0 items-baseline gap-1.5 self-end sm:self-auto">
              <span className="text-[12px] text-foreground-500">未完了</span>
              <span className="admin-numeric text-[17px] font-semibold leading-none text-foreground-950">
                {formatCount(documents.pending ?? 0)}
              </span>
              <span className="text-[12px] text-foreground-500">件</span>
            </p>
          )}
        </Link>
      )}

      {/* AI生成（実行中の処理がない場合は1行に収める） */}
      <div className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-[13px] font-semibold text-foreground-900">AI生成</p>
          <p className="break-words text-[12px] text-foreground-500">{aiSummary}</p>
          {pastFailure && (
            <p className="break-words text-[12px] text-foreground-400">{pastFailure}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
          {isRunning && currentStatus && (
            <span className="whitespace-nowrap text-[13px] font-semibold text-foreground-800">
              {AI_BATCH_STATUS_LABELS[currentStatus]}
            </span>
          )}
          <button
            type="button"
            onClick={() => void aiBatch.openRunHistory()}
            className="cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[12px] font-medium text-foreground-600 transition-colors hover:bg-background-100 hover:text-foreground-900"
          >
            履歴
          </button>
        </div>
      </div>

      {/* 一括取込（確認待ち → 実行中 → 直近の結果の優先順位で表示） */}
      <HomeBulkImportStatusRow />
    </div>
  );
}