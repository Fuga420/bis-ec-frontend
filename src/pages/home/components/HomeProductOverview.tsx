import { Link } from "react-router-dom";
import type {
  HomeAttentionCount,
  HomeDataState,
  HomeProductSummary,
} from "@/pages/home/hooks/useHomeSummary";

interface HomeProductOverviewProps {
  productState: HomeDataState;
  products: HomeProductSummary;
  /** 在庫あり／売却済みの件数（ホームの在庫状況と同じ取得結果） */
  attention: HomeAttentionCount[];
  onReload: () => void;
}

function formatCount(value: number): string {
  return value.toLocaleString("ja-JP");
}

function findCount(attention: HomeAttentionCount[], key: string): number | null {
  return attention.find((metric) => metric.key === key)?.count ?? null;
}

/**
 * 上段の主要KPI。
 *
 * 商品総数・在庫あり・売却済みを、横並びの数値だけで示す。
 * 3つは同じ集計範囲（有効・非テストの全件）で数えており、
 * 在庫あり／売却済みは在庫状況と同じ取得結果を共有している。
 * 下書き・公開中は削除せず、KPIの補助情報として一段下に整理する。
 * 値を取得できなかった項目は 0 で補完せず「—」で示す。
 */
export default function HomeProductOverview({
  productState,
  products,
  attention,
  onReload,
}: HomeProductOverviewProps) {
  const inStock = findCount(attention, "in_stock");
  const sold = findCount(attention, "sold");

  const metrics: Array<{
    key: string;
    label: string;
    value: number | null;
  }> = [
    { key: "total", label: "商品総数", value: products.total },
    { key: "in_stock", label: "在庫あり", value: inStock },
    { key: "sold", label: "売却済み", value: sold },
  ];

  const allUnavailable = metrics.every((metric) => metric.value === null);

  if (allUnavailable) {
    if (productState === "loading") {
      return <p className="text-[12px] text-foreground-500">取得中</p>;
    }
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

  return (
    <div>
      {/* スマートフォン: 商品総数・在庫ありを2列、売却済みを次の行に配置する。
          タブレット以上: 従来どおり3列の横並び（罫線は sm 以上のみ）。
          数値の文字サイズ・取得件数の定義は変更しない。 */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-background-200">
        {metrics.map((metric, index) => {
          const isSold = index === 2;
          return (
            <Link
              key={metric.key}
              to="/products"
              className={`group flex cursor-pointer rounded-md transition-colors hover:bg-background-50 ${
                isSold
                  ? "col-span-2 flex-row items-baseline justify-between gap-3 sm:col-span-1 sm:block"
                  : "flex-col gap-1.5"
              } ${index === 0 ? "sm:pr-3" : "sm:px-3"}`}
            >
              <span className="text-[12px] font-medium leading-none text-foreground-500">
                {metric.label}
              </span>
              <span className="admin-numeric text-[24px] font-semibold leading-none text-foreground-950 sm:mt-2 md:text-[28px]">
                {metric.value === null ? "—" : formatCount(metric.value)}
              </span>
            </Link>
          );
        })}
      </div>

      {/* 下書き・公開中は補助情報として一段下に整理する */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-background-200 pt-3">
        <span className="flex items-baseline gap-1.5 text-[12px] text-foreground-500">
          下書き
          <span className="admin-numeric font-medium text-foreground-700">
            {products.draft === null ? "—" : formatCount(products.draft)}
          </span>
        </span>
        <span className="flex items-baseline gap-1.5 text-[12px] text-foreground-500">
          公開中
          <span className="admin-numeric font-medium text-foreground-700">
            {products.published === null ? "—" : formatCount(products.published)}
          </span>
        </span>
      </div>
    </div>
  );
}