import { Link } from "react-router-dom";
import {
  computeJobProgress,
  isJobRunning,
  type BulkImportJob,
} from "../lib/bulkImportJob";

interface BulkImportNextActionBannerProps {
  job: BulkImportJob;
  /** 仕分け結果（クラスタ確認）を開いて、その位置まで移動する */
  onReviewClusters: () => void;
  /** 確定後の結果カード（作成した商品）まで移動する */
  onShowCreatedProducts: () => void;
  /** 読み取れなかったファイル（アイテム一覧）まで移動する */
  onShowFailedItems: () => void;
}

type BannerVariant = "running" | "confirm" | "completed" | "partial" | "failed";

interface BannerStyle {
  label: string;
  title: string;
  body: string;
  icon: string;
  iconWrapClass: string;
  spinning?: boolean;
}

/** 状態ごとの案内文。専門用語は避け、やることを1〜2文で示す。 */
const STYLES: Record<BannerVariant, BannerStyle> = {
  running: {
    label: "進行状況",
    title: "処理中です",
    body: "カードの読み取りと仕分けをしています。終わるまでこのままお待ちください。",
    icon: "ri-loader-4-line",
    iconWrapClass: "bg-background-100 text-foreground-600",
    spinning: true,
  },
  confirm: {
    label: "次にやること",
    title: "読み取りが終わりました",
    body: "次は、カードの種類ごとに仕分けした内容の確認です。名前・価格・シリーズ名などを確認して、登録する種類を選んでください。",
    icon: "ri-list-check-2",
    iconWrapClass: "bg-amber-100 text-amber-800",
  },
  completed: {
    label: "完了",
    title: "登録が完了しました",
    body: "作成された商品は下書きとして保存されています。内容を確認してから公開してください。",
    icon: "ri-checkbox-circle-line",
    iconWrapClass: "bg-primary-100 text-primary-700",
  },
  partial: {
    label: "要対応",
    title: "一部のファイルを読み取れませんでした",
    body: "読み取れた分は登録できます（または登録済みです）。読み取れなかったファイルは下の一覧で確認できます。",
    icon: "ri-error-warning-line",
    iconWrapClass: "bg-amber-100 text-amber-800",
  },
  failed: {
    label: "エラー",
    title: "処理に失敗しました",
    body: "エラー内容を確認してください。必要に応じて、もう一度お試しください。",
    icon: "ri-close-circle-line",
    iconWrapClass: "bg-amber-100 text-amber-800",
  },
};

function resolveVariant(job: BulkImportJob): BannerVariant | null {
  if (isJobRunning(job.status)) return "running";
  if (job.status === "awaiting_confirmation") {
    // 確認できるグループが無い場合は案内する先が無いため表示しない。
    return job.clusters.length > 0 ? "confirm" : null;
  }
  if (job.status === "completed") return "completed";
  if (job.status === "partially_failed") return "partial";
  if (job.status === "failed") return "failed";
  return null;
}

/** ジョブの状態に応じて「今の状態」と「次にやること」を画面上部で案内する。 */
export default function BulkImportNextActionBanner({
  job,
  onReviewClusters,
  onShowCreatedProducts,
  onShowFailedItems,
}: BulkImportNextActionBannerProps) {
  const variant = resolveVariant(job);
  if (!variant) return null;

  const style = STYLES[variant];
  const progress = computeJobProgress(job);
  const failedItems = job.items
    .filter((item) => /fail|error/i.test(item.status))
    .slice(0, 4);
  const hasClusters = job.clusters.length > 0;

  return (
    <div className="ui-card rounded-lg px-4 py-3.5 md:px-5 md:py-4">
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.iconWrapClass}`}
        >
          <i
            className={`${style.icon} ${
              style.spinning ? "animate-spin" : ""
            } flex h-4 w-4 items-center justify-center text-[16px]`}
          ></i>
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium leading-none text-foreground-500">
            {style.label}
          </p>
          <p className="mt-1.5 text-[13.5px] font-semibold leading-snug text-foreground-950">
            {style.title}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-foreground-700">
            {style.body}
          </p>

          {variant === "running" && (
            <div className="mt-2.5 max-w-md">
              <div className="flex items-baseline justify-between gap-2">
                <p className="admin-numeric text-[11.5px] text-foreground-700">
                  処理済み{" "}
                  <span className="font-semibold text-foreground-950">
                    {progress.processed.toLocaleString("ja-JP")}
                  </span>{" "}
                  / {progress.total.toLocaleString("ja-JP")} 件
                </p>
                {progress.hasPercent && (
                  <p className="admin-numeric text-[12px] font-semibold leading-none text-foreground-900">
                    {progress.percent}%
                  </p>
                )}
              </div>
              <div
                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-background-200"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.hasPercent ? progress.percent : undefined}
                aria-label="取込の進捗"
              >
                {progress.hasPercent ? (
                  <div
                    className="h-full rounded-full bg-primary-500 transition-[width] duration-300"
                    style={{ width: `${progress.percent}%` }}
                  ></div>
                ) : (
                  <div className="indeterminate-progress-bar h-full w-1/3 rounded-full bg-primary-500"></div>
                )}
              </div>
            </div>
          )}

          {variant === "failed" && failedItems.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1 rounded-md bg-amber-50 px-2.5 py-2">
              {failedItems.map((item, index) => (
                <li
                  key={item.itemId || `${item.fileName}-${index}`}
                  className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11.5px] leading-relaxed text-amber-800"
                >
                  <span className="min-w-0 break-words font-mono">
                    {item.fileName || "（ファイル名なし）"}
                  </span>
                  {item.reason && (
                    <span className="min-w-0 break-words text-[11px]">
                      {item.reason}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {variant === "confirm" && (
            <div className="mt-3">
              <button
                type="button"
                onClick={onReviewClusters}
                className="bis-btn bis-btn-primary"
              >
                <i className="ri-arrow-down-line"></i>
                仕分け結果を確認する
              </button>
            </div>
          )}

          {variant === "completed" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {hasClusters ? (
                <button
                  type="button"
                  onClick={onShowCreatedProducts}
                  className="bis-btn bis-btn-primary bis-btn-sm"
                >
                  <i className="ri-arrow-down-line"></i>
                  作成した商品を見る
                </button>
              ) : null}
              <Link to="/products" className="bis-btn bis-btn-secondary bis-btn-sm">
                <i className="ri-arrow-right-line"></i>
                商品一覧を開く
              </Link>
            </div>
          )}

          {variant === "partial" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onShowFailedItems}
                className="bis-btn bis-btn-secondary bis-btn-sm"
              >
                <i className="ri-arrow-down-line"></i>
                読み取れなかったファイルを見る
              </button>
              {hasClusters && (
                <button
                  type="button"
                  onClick={onShowCreatedProducts}
                  className="bis-btn bis-btn-ghost bis-btn-sm"
                >
                  仕分け結果を見る
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}