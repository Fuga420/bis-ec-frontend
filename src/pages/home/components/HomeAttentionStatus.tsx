import { Link } from "react-router-dom";
import type {
  HomeAttentionCount,
  HomeDataState,
} from "@/pages/home/hooks/useHomeSummary";
import { formatHomeCount } from "@/pages/home/lib/homeData";

interface HomeAttentionStatusProps {
  state: HomeDataState;
  attention: HomeAttentionCount[];
  /** 商品総数（構成比の算出用。取得できない場合は null） */
  total: number | null;
  onReload: () => void;
}

function findCount(
  attention: HomeAttentionCount[],
  key: string
): number | null {
  return attention.find((metric) => metric.key === key)?.count ?? null;
}

/**
 * 構成比の小数表示。1% 未満の僅かな値が「0.0%」と出て
 * 0件に見えるのを避けるため、0.05% 未満は「<0.1%」とする。
 */
function formatRatio(count: number, base: number): string {
  const value = (count / base) * 100;
  if (value > 0 && value < 0.05) return "<0.1%";
  return `${value.toFixed(1)}%`;
}

/**
 * 在庫状況。既存の在庫状態（在庫あり・売却済み）で数えられる件数だけを出す。
 *
 * これは「要対応件数」ではなく、在庫の内訳を示す情報として扱う
 * （色付きの警告表現は使わない）。
 * 0件は「0件」、数えられない項目は「—」と表示し、両者を混同しない。
 * 構成比の割合は、商品総数（在庫あり・売却済みと同じ集計範囲）を分母に出す。
 * 在庫あり・売却済み以外の状態が存在し得るため、2項目で無理に 100% にしない
 * （残りはバーの地の部分として残る）。
 */
export default function HomeAttentionStatus({
  state,
  attention,
  total,
  onReload,
}: HomeAttentionStatusProps) {
  if (state === "loading") {
    return <p className="text-[12px] text-foreground-500">取得中</p>;
  }

  if (state === "error") {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] text-foreground-500">取得できませんでした</p>
        <button
          type="button"
          onClick={onReload}
          className="shrink-0 cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[12px] font-medium text-foreground-600 transition-colors hover:bg-background-100 hover:text-foreground-900"
        >
          再読み込み
        </button>
      </div>
    );
  }

  const inStock = findCount(attention, "in_stock");
  const sold = findCount(attention, "sold");

  // 分母は商品総数。総数が取れない、または内訳の合計を下回る場合だけ
  // 内訳の合計を使い、棒がはみ出さないようにする。
  const breakdown = (inStock ?? 0) + (sold ?? 0);
  const barBase =
    total !== null && total > 0 && total >= breakdown ? total : breakdown;

  const inStockCount = inStock ?? 0;
  const soldCount = sold ?? 0;
  const showBar =
    barBase > 0 &&
    inStock !== null &&
    sold !== null &&
    (inStockCount > 0 || soldCount > 0);

  const inStockPercent = showBar ? (inStockCount / barBase) * 100 : 0;
  const soldPercent = showBar ? (soldCount / barBase) * 100 : 0;

  return (
    <div>
      {showBar && (
        <div
          className="flex h-2 w-full overflow-hidden rounded-full bg-background-200"
          aria-hidden="true"
        >
          <span
            className="block h-full bg-foreground-700"
            style={{ width: `${inStockPercent}%` }}
          />
          <span
            className="block h-full bg-foreground-400"
            style={{ width: `${soldPercent}%` }}
          />
        </div>
      )}

      <ul className={`divide-y divide-background-200${showBar ? " mt-3" : ""}`}>
        {attention.map((metric) => {
          const ratio =
            showBar && metric.count !== null
              ? formatRatio(metric.count, barBase)
              : null;
          return (
            <li key={metric.key}>
              <Link
                to="/products"
                className="-mx-1 flex cursor-pointer items-center justify-between gap-4 rounded-md px-1 py-2.5 transition-colors hover:bg-background-50"
              >
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate text-[13px] text-foreground-700">
                    {metric.label}
                  </span>
                  {ratio !== null && (
                    <span className="admin-numeric shrink-0 text-[12px] text-foreground-400">
                      {ratio}
                    </span>
                  )}
                </span>
                <span
                  className="flex shrink-0 items-baseline gap-1.5"
                  title={
                    metric.count === null
                      ? "件数を取得できませんでした"
                      : undefined
                  }
                >
                  <span className="admin-numeric text-[16px] font-semibold leading-none text-foreground-950">
                    {metric.count === null ? "—" : formatHomeCount(metric.count)}
                  </span>
                  {metric.count !== null && (
                    <span className="text-[12px] leading-none text-foreground-500">
                      件
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}