import { Link } from "react-router-dom";
import type {
  HomeCategoryCount,
  HomeDataState,
} from "@/pages/home/hooks/useHomeSummary";
import { formatHomeCount } from "@/pages/home/lib/homeData";

interface HomeCategoryStatsProps {
  state: HomeDataState;
  categories: HomeCategoryCount[];
  onReload: () => void;
}

/**
 * カテゴリ別商品。各カテゴリの一覧ページと同じ条件で数えた件数を、
 * カテゴリ名からの導線つきで並べる。
 * 取得できなかったカテゴリは 0 件ではなく「—」で示す（推測値は出さない）。
 *
 * 件数の下の細い棒は、4カテゴリ中の最大件数を基準にした相対比較だけを示す。
 * カテゴリには重複所属があり得るため、商品総数に対する構成比としては扱わない。
 */
export default function HomeCategoryStats({
  state,
  categories,
  onReload,
}: HomeCategoryStatsProps) {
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

  const knownCounts = categories
    .map((category) => category.count)
    .filter((count): count is number => count !== null);
  const maxCount = knownCounts.length > 0 ? Math.max(...knownCounts) : 0;

  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-4">
      {categories.map((category) => {
        const percent =
          maxCount > 0 && category.count !== null
            ? (category.count / maxCount) * 100
            : 0;
        return (
          <li key={category.key} className="min-w-0">
            <Link
              to={category.to}
              className="-mx-1 flex h-full cursor-pointer flex-col rounded-md px-1 py-1 transition-colors hover:bg-background-50"
            >
              {/* 幅の狭い画面でも隣の列にはみ出さないよう、折り返して収める */}
              <span
                title={category.label}
                className="break-words text-[12px] font-medium leading-[1.35] text-foreground-500"
              >
                {category.label}
              </span>
              <span
                className="mt-2 flex min-w-0 items-baseline gap-1"
                title={
                  category.count === null
                    ? "件数を取得できませんでした"
                    : undefined
                }
              >
                <span className="admin-numeric text-[22px] font-semibold leading-none text-foreground-950">
                  {category.count === null
                    ? "—"
                    : formatHomeCount(category.count)}
                </span>
                {category.count !== null && (
                  <span className="text-[12px] leading-none text-foreground-400">
                    件
                  </span>
                )}
              </span>
              {/* ラベルの行数が変わっても棒の位置が揃うよう、下端に寄せる */}
              <span className="mt-auto block pt-2" aria-hidden="true">
                <span className="block h-[3px] w-full overflow-hidden rounded-full bg-background-200">
                  <span
                    className="block h-full rounded-full bg-foreground-500"
                    style={{ width: `${percent}%` }}
                  />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}