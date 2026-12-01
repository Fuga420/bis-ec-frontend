import { Link } from "react-router-dom";
import BisImagePlaceholder from "@/components/base/BisImagePlaceholder";
import type {
  BulkImportCluster,
  BulkImportJob,
} from "../lib/bulkImportJob";

type ResultTone = "created" | "merged" | "held" | "failed" | "unknown";

function resolveResult(cluster: BulkImportCluster): {
  label: string;
  tone: ResultTone;
  className: string;
} {
  const statusKey = `${cluster.resultStatus} ${cluster.action}`.toLowerCase();
  if (/fail|error/.test(statusKey)) {
    return { label: "失敗", tone: "failed", className: "tone-warning" };
  }
  if (/hold|held|pending|保留/.test(statusKey)) {
    return { label: "保留", tone: "held", className: "tone-neutral" };
  }
  if (cluster.mergedIntoExisting) {
    return { label: "既存商品に統合", tone: "merged", className: "tone-ai" };
  }
  if (
    cluster.productId ||
    /creat|register|import|success|done|confirmed|complete|登録/.test(statusKey)
  ) {
    return { label: "登録済み", tone: "created", className: "tone-success" };
  }
  return { label: "結果不明", tone: "unknown", className: "tone-neutral" };
}

/** 確定後のクラスタ結果（作成した商品・保留・除外）を読み取り専用で表示する。 */
export default function ClusterResultPanel({ job }: { job: BulkImportJob }) {
  const clusters = job.clusters;
  const summary = clusters.reduce(
    (acc, cluster) => {
      const result = resolveResult(cluster);
      acc[result.tone] += 1;
      return acc;
    },
    { created: 0, merged: 0, held: 0, failed: 0, unknown: 0 } as Record<
      ResultTone,
      number
    >
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="ui-card flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-2.5">
        <p className="text-[12px] font-medium text-foreground-700">
          クラスタ結果 {clusters.length}件
        </p>
        <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-foreground-500">
          <span>
            新規作成{" "}
            <span className="admin-numeric font-semibold text-primary-700">
              {summary.created}
            </span>
          </span>
          <span>
            既存商品に統合{" "}
            <span className="admin-numeric font-semibold text-accent-900">
              {summary.merged}
            </span>
          </span>
          <span>
            保留{" "}
            <span className="admin-numeric font-semibold text-foreground-950">
              {summary.held}
            </span>
          </span>
          {summary.failed > 0 && (
            <span>
              失敗{" "}
              <span className="admin-numeric font-semibold text-amber-700">
                {summary.failed}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {clusters.map((cluster) => {
          const result = resolveResult(cluster);
          const excludedCount = cluster.items.filter((item) => item.excluded).length;
          const displayName = cluster.cardName || cluster.productName;
          const setLabel = [cluster.setSymbol, cluster.cardNumber]
            .filter(Boolean)
            .join(" ");
          return (
            <div
              key={cluster.clusterId}
              className="ui-card rounded-lg p-3.5 md:p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="h-20 w-14 shrink-0 overflow-hidden rounded border border-background-200 bg-background-50">
                  {cluster.imageUrl ? (
                    <img
                      src={cluster.imageUrl}
                      alt={cluster.cardName || "代表画像"}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <BisImagePlaceholder size="sm" className="h-full w-full" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="min-w-0 truncate text-[13px] font-semibold text-foreground-950">
                      {displayName || "（カード名なし）"}
                    </p>
                    <span className={`st-badge ${result.className}`}>
                      {result.label}
                    </span>
                    {cluster.seriesName && (
                      <span className="shrink-0 text-[11.5px] text-foreground-600">
                        {cluster.seriesName}
                      </span>
                    )}
                    {cluster.illustrator && (
                      <span className="min-w-0 truncate text-[11.5px] text-foreground-500">
                        作家名 {cluster.illustrator}
                      </span>
                    )}
                    {setLabel && (
                      <span className="admin-numeric shrink-0 text-[11.5px] text-foreground-500">
                        {setLabel}
                      </span>
                    )}
                    <span className="shrink-0 rounded border border-background-300 px-1.5 py-0.5 text-[11px] leading-none text-foreground-600">
                      {cluster.count}枚
                      {excludedCount > 0 && `（除外 ${excludedCount}）`}
                    </span>
                  </div>

                  {cluster.cardName &&
                    cluster.productName &&
                    cluster.productName !== cluster.cardName && (
                      <p className="mt-0.5 truncate text-[11.5px] text-foreground-500">
                        商品名: {cluster.productName}
                      </p>
                    )}

                  {cluster.mergedIntoExisting && (
                    <p className="mt-1 text-[11.5px] leading-relaxed text-foreground-700">
                      既存商品の在庫に {cluster.count}枚 を加算しました
                      {cluster.stockAfterMerge !== null && (
                        <>
                          {"（統合後の在庫 "}
                          <span className="admin-numeric font-semibold text-foreground-950">
                            {cluster.stockAfterMerge.toLocaleString("ja-JP")}
                          </span>
                          枚）
                        </>
                      )}
                    </p>
                  )}

                  {cluster.productId && (
                    <Link
                      to={`/products/${encodeURIComponent(cluster.productId)}`}
                      className="mt-1.5 inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-[11.5px] font-medium text-primary-700 hover:underline"
                    >
                      <i className="ri-external-link-line text-[12px]"></i>
                      {cluster.mergedIntoExisting
                        ? "統合した商品を開く"
                        : "作成した商品を開く"}
                      （ID: {cluster.productId}）
                    </Link>
                  )}

                  {cluster.boxBreakdown.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {cluster.boxBreakdown.map((box) => (
                        <span
                          key={box.label}
                          className="rounded bg-background-100 px-1.5 py-0.5 text-[11px] leading-none text-foreground-600"
                        >
                          {box.label}・{box.count}枚
                        </span>
                      ))}
                    </div>
                  )}

                  {cluster.reason && (
                    <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-800">
                      <span className="shrink-0 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium leading-none text-amber-900">
                        要確認
                      </span>
                      <span className="min-w-0 break-words">{cluster.reason}</span>
                    </p>
                  )}

                  {cluster.items.length > 0 && (
                    <details className="group mt-2">
                      <summary className="flex cursor-pointer list-none items-center gap-1 text-[11.5px] font-medium text-foreground-600 [&::-webkit-details-marker]:hidden">
                        <i className="ri-arrow-right-s-line flex h-3.5 w-3.5 items-center justify-center transition-transform group-open:rotate-90"></i>
                        アイテム（{cluster.items.length}件）
                      </summary>
                      <ul className="mt-1.5 max-h-[180px] overflow-y-auto rounded-md border border-background-200">
                        {cluster.items.map((item, index) => (
                          <li
                            key={item.itemId || `${item.fileName}-${index}`}
                            className="flex items-center gap-2 border-b border-background-200/70 px-2.5 py-1.5 last:border-b-0"
                          >
                            <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground-700">
                              {item.fileName || "（ファイル名なし）"}
                            </span>
                            {item.excluded && (
                              <span className="shrink-0 text-[11px] text-foreground-400">
                                除外
                              </span>
                            )}
                            {(item.boxNumber || item.branchNumber) && (
                              <span className="shrink-0 text-[11px] text-foreground-400">
                                {item.boxNumber}
                                {item.boxNumber && item.branchNumber ? "-" : ""}
                                {item.branchNumber}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}