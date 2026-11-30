import { Link } from "react-router-dom";
import { useBulkImportWorkStatus } from "@/components/feature/useRunningBulkImports";
import {
  BULK_IMPORT_STATUS_LABELS,
  computeJobProgress,
  type BulkImportJob,
} from "@/pages/bulk-import/lib/bulkImportJob";
import { formatJstDateTime } from "@/pages/products/lib/aiBatch";

const HISTORY_PATH = "/bulk-import/history";

function formatCount(value: number): string {
  return value.toLocaleString("ja-JP");
}

function jobDetailPath(job: BulkImportJob): string {
  return `/bulk-import/${encodeURIComponent(job.jobId)}`;
}

/**
 * ホームの「作業状況」に出す一括取込の行。
 *
 * 表示は状態の優先順位で切り替える（サイドバーの実行中表示と同じデータ・同じ更新間隔）。
 * 1. 確認待ちのジョブがあれば、件数を強調して確認画面（複数なら履歴）へ
 * 2. 実行中のジョブがあれば、進捗（処理済み / 総数と割合）を出して詳細へ
 * 3. どちらも無ければ行は残し、直近の結果と履歴への導線だけを控えめに出す
 * 確認待ちと実行中が同時にある場合は、確認待ちを上・実行中を下の2行で並べる。
 */
export default function HomeBulkImportStatusRow() {
  const { state, awaiting, running, latest } = useBulkImportWorkStatus();

  if (state !== "success") {
    return (
      <Link
        to={HISTORY_PATH}
        className="-mx-1 flex cursor-pointer flex-col gap-1.5 rounded-md px-1 py-2.5 transition-colors last:pb-0 hover:bg-background-50 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-2 sm:last:pb-0"
      >
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-[13px] font-semibold text-foreground-900">
            一括取込
          </p>
          <p className="break-words text-[12px] text-foreground-500">
            {state === "error" ? "状態を取得できませんでした" : "取得中"}
          </p>
        </div>
        <span className="shrink-0 cursor-pointer whitespace-nowrap self-end rounded-md px-2 py-1 text-[12px] font-medium text-foreground-600 sm:self-auto">
          履歴
        </span>
      </Link>
    );
  }

  const pendingCount = awaiting.length;
  const pendingJob = awaiting[0] ?? null;
  const runningJob = running[0] ?? null;
  const progress = runningJob ? computeJobProgress(runningJob) : null;

  return (
    <>
      {pendingCount > 0 && pendingJob && (
        <Link
          to={pendingCount === 1 ? jobDetailPath(pendingJob) : HISTORY_PATH}
          title={
            pendingCount === 1
              ? "取込の確認画面を開く"
              : "確認待ちの取込履歴を開く"
          }
          className="-mx-1 flex cursor-pointer flex-col gap-1.5 rounded-md bg-amber-50 px-1 py-2.5 transition-colors last:pb-0 hover:bg-amber-100/70 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-2 sm:last:pb-0"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-[13px] font-semibold text-foreground-900">
              一括取込
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-medium leading-none text-amber-900">
              <i className="ri-alert-line text-[11px]"></i>
              要確認
            </span>
            <p className="break-words text-[12px] text-amber-900">
              仕分け結果を確認すると商品が作られます
            </p>
          </div>
          <p className="flex shrink-0 items-baseline gap-1.5 self-end sm:self-auto">
            <span className="text-[12px] font-medium text-amber-800">
              確認待ち
            </span>
            <span className="admin-numeric text-[17px] font-semibold leading-none text-amber-900">
              {formatCount(pendingCount)}
            </span>
            <span className="text-[12px] text-amber-800">件</span>
            <i className="ri-arrow-right-s-line text-[14px] text-amber-700"></i>
          </p>
        </Link>
      )}

      {running && runningJob && progress && (
        <Link
          to={
            running.length === 1 ? jobDetailPath(runningJob) : HISTORY_PATH
          }
          title={
            running.length === 1
              ? "取込の詳細を開く"
              : "実行中の取込履歴を開く"
          }
          className="-mx-1 flex cursor-pointer flex-col gap-1.5 rounded-md px-1 py-2.5 transition-colors last:pb-0 hover:bg-background-50 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-2 sm:last:pb-0"
        >
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="text-[13px] font-semibold text-foreground-900">
              一括取込
            </p>
            <p className="break-words text-[12px] text-foreground-500">
              {running.length > 1
                ? `実行中 ${formatCount(running.length)}件`
                : "実行中"}
            </p>
          </div>
          <p className="flex shrink-0 items-baseline gap-1.5 self-end sm:self-auto">
            {progress.hasPercent ? (
              <>
                <span className="admin-numeric whitespace-nowrap text-[12px] tabular-nums text-foreground-600">
                  {formatCount(progress.processed)} /{" "}
                  {formatCount(progress.total)}
                </span>
                <span className="admin-numeric whitespace-nowrap text-[13px] font-semibold text-foreground-900">
                  {progress.percent}%
                </span>
              </>
            ) : (
              <span className="whitespace-nowrap text-[12px] font-semibold text-foreground-800">
                実行中
              </span>
            )}
          </p>
        </Link>
      )}

      {pendingCount === 0 && running.length === 0 && (
        <Link
          to={HISTORY_PATH}
          title="一括取込の履歴を開く"
          className="-mx-1 flex cursor-pointer flex-col gap-1.5 rounded-md px-1 py-2.5 transition-colors last:pb-0 hover:bg-background-50 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-2 sm:last:pb-0"
        >
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="text-[13px] font-semibold text-foreground-900">
              一括取込
            </p>
            <p className="break-words text-[12px] text-foreground-500">
              {latest
                ? `最終実行 ${formatJstDateTime(latest.createdAt, {
                    withSuffix: false,
                  })} ・ ${BULK_IMPORT_STATUS_LABELS[latest.status]}`
                : "実行履歴はまだありません"}
            </p>
          </div>
          <span className="shrink-0 cursor-pointer whitespace-nowrap self-end rounded-md px-2 py-1 text-[12px] font-medium text-foreground-600 sm:self-auto">
            履歴
          </span>
        </Link>
      )}
    </>
  );
}