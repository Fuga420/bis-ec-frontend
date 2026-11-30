import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AdminShell from "@/components/feature/AdminShell";
import { useOperatingMode, useOperatingModeLock } from "@/context/OperatingModeProvider";
import ProductListSkeleton from "@/pages/products/components/ProductListSkeleton";
import ProductLoadErrorState from "@/pages/products/components/ProductLoadErrorState";
import ProductPagination from "@/pages/products/components/ProductPagination";
import ProductSelectionBar from "@/pages/products/components/ProductSelectionBar";
import ProductBulkActionButtons from "@/pages/products/components/ProductBulkActionButtons";
import ProductBulkDialogs from "@/pages/products/components/ProductBulkDialogs";
import { useProductSelection } from "@/pages/products/hooks/useProductSelection";
import { useProductBulkActions } from "@/pages/products/hooks/useProductBulkActions";
import { type ProductSortKey } from "@/pages/products/lib/sort";
import { PURCHASE_PRICE_SORT_OPTIONS } from "@/pages/products/lib/purchasePriceSort";
import {
  buildChromeHeartsOrigin,
  buildChromeHeartsQueryString,
  buildProductDetailLinkState,
  readChromeHeartsQuery,
} from "@/lib/productOrigin";
import {
  CHROME_HEARTS_BRAND,
} from "@/pages/chrome-hearts/lib/chromeHearts";
import ChromeHeartsFilterBar from "@/pages/chrome-hearts/components/ChromeHeartsFilterBar";
import ChromeHeartsProductRow from "@/pages/chrome-hearts/components/ChromeHeartsProductRow";
import { CHROME_HEARTS_COL } from "@/pages/chrome-hearts/components/chromeHeartsTableColumns";
import { useChromeHeartsProductList } from "@/pages/chrome-hearts/hooks/useChromeHeartsProductList";

/**
 * Chrome Hearts専用ページ（/chrome-hearts）。
 *
 * 商品マスターは共通のまま、既存の一覧APIに「ブランド名 = Chrome Hearts」の検索語を
 * 固定で併用して、Chrome Hearts に該当する商品だけを表示する専用ビュー。
 * 新しい商品マスター・カテゴリ・API は作らない。
 * 検索・種別・公開状態・在庫状態・並び順・ページ番号は既存APIのパラメータだけで行い、
 * 商品行からは既存の商品詳細（/products/:id）へ遷移する。
 */
export default function ChromeHeartsPage() {
  const { isTestMode } = useOperatingMode();
  const [searchParams, setSearchParams] = useSearchParams();
  const [reloadKey, setReloadKey] = useState(0);

  // 商品詳細から戻ってきたときなど、URLに一覧の状態が入っている場合はその条件で開く。
  const [initialQuery] = useState(() => readChromeHeartsQuery(searchParams));

  // 検索欄の入力値（確定前）。入力中は検索を実行しない。
  const [search, setSearch] = useState(initialQuery.search);
  // 検索ボタン・Enterで確定した検索語。一覧の取得条件はこの値だけを使う。
  const [appliedSearch, setAppliedSearch] = useState(
    initialQuery.search.trim()
  );
  const [category, setCategory] = useState(initialQuery.category);
  const [publishStatus, setPublishStatus] = useState(
    initialQuery.publishStatus
  );
  const [inventoryStatus, setInventoryStatus] = useState(
    initialQuery.inventoryStatus
  );
  const [sortKey, setSortKey] = useState<ProductSortKey>(initialQuery.sort);
  const [page, setPage] = useState(initialQuery.page);

  // 条件が変わったら1ページ目に戻す。
  // 初回表示（URLから復元したページ番号）はそのまま使うため、初回だけは何もしない。
  const didMountRef = useRef(false);
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    setPage(1);
  }, [
    appliedSearch,
    category,
    publishStatus,
    inventoryStatus,
    sortKey,
    isTestMode,
  ]);

  const { loadState, products, count, totalPages } =
    useChromeHeartsProductList({
      search: appliedSearch,
      category,
      publishStatus,
      inventoryStatus,
      sortKey,
      page,
      isTestMode,
      reloadKey,
    });

  // 複数選択（商品一覧と同じ保持方法）。
  const selection = useProductSelection(products);
  const bulk = useProductBulkActions({
    selectedProducts: selection.selectedProducts,
    isTestMode,
    clearSelection: selection.clearSelection,
    onReload: () => setReloadKey((key) => key + 1),
  });
  useOperatingModeLock(bulk.isAnyBulkBusy);

  // 件数が減った等で表示中のページが存在しない場合は最終ページに収める。
  useEffect(() => {
    if (loadState !== "success") return;
    const maxPage = Math.max(1, totalPages);
    if (page > maxPage) setPage(maxPage);
  }, [loadState, totalPages, page]);

  // 表示中の条件をURLに反映する（戻る操作・再読み込みでも同じ一覧に戻れるようにする）。
  // 取得処理自体は変えないため、履歴は増やさず replace で置き換える。
  useEffect(() => {
    const next = buildChromeHeartsQueryString({
      search: appliedSearch,
      category,
      publishStatus,
      inventoryStatus,
      sort: sortKey,
      page,
    });
    if (next === searchParams.toString()) return;
    setSearchParams(next, { replace: true });
  }, [
    appliedSearch,
    category,
    publishStatus,
    inventoryStatus,
    sortKey,
    page,
    searchParams,
    setSearchParams,
  ]);

  // 商品詳細へ渡す遷移元（パンくず・戻り先の復元に使う）。
  const detailLinkState = useMemo(
    () =>
      buildProductDetailLinkState(
        buildChromeHeartsOrigin({
          search: appliedSearch,
          category,
          publishStatus,
          inventoryStatus,
          sort: sortKey,
          page,
        })
      ),
    [
      appliedSearch,
      category,
      publishStatus,
      inventoryStatus,
      sortKey,
      page,
    ]
  );

  const hasFilter =
    appliedSearch !== "" ||
    category !== "" ||
    publishStatus !== "" ||
    inventoryStatus !== "";
  const showSkeleton = loadState === "loading" && products.length === 0;

  const clearFilters = () => {
    setSearch("");
    setAppliedSearch("");
    setCategory("");
    setPublishStatus("");
    setInventoryStatus("");
    setPage(1);
    selection.clearSelection();
  };

  // 検索の確定（検索ボタン・Enter）。入力中は条件を変えない。
  const handleSearchSubmit = () => {
    setAppliedSearch(search.trim());
    setPage(1);
    selection.clearSelection();
  };

  // 検索のクリアは、その場で未検索（全件表示）に戻す。
  const handleSearchClear = () => {
    setSearch("");
    setAppliedSearch("");
    setPage(1);
    selection.clearSelection();
  };

  const handleFilterChange = (apply: () => void) => {
    apply();
    setPage(1);
    selection.clearSelection();
  };

  return (
    <AdminShell
      pageTitle={CHROME_HEARTS_BRAND}
      mainClassName="page-fade w-full px-4 py-4 md:px-6 md:py-5 lg:px-8"
    >
      {isTestMode && (
        <p className="mb-2 text-[11px] leading-none text-foreground-400">
          テスト商品を表示中
        </p>
      )}

      <ChromeHeartsFilterBar
        search={search}
        onSearchChange={setSearch}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={handleSearchClear}
        category={category}
        onCategoryChange={(next) => handleFilterChange(() => setCategory(next))}
        publishStatus={publishStatus}
        onPublishStatusChange={(next) =>
          handleFilterChange(() => setPublishStatus(next))
        }
        inventoryStatus={inventoryStatus}
        onInventoryStatusChange={(next) =>
          handleFilterChange(() => setInventoryStatus(next))
        }
        onClear={clearFilters}
        disabled={showSkeleton || bulk.isAnyBulkBusy}
      />

      {loadState === "error" ? (
        <ProductLoadErrorState
          title="商品を取得できませんでした"
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : showSkeleton ? (
        <ProductListSkeleton />
      ) : (
        <>
          {/* 件数と並び替えを同じ操作行にまとめる（左：件数・ページ / 右：並び替え） */}
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="admin-meta text-foreground-500">
              該当{" "}
              <span className="admin-numeric font-semibold text-foreground-950">
                {count}
              </span>{" "}
              件
              {totalPages > 1 && (
                <span className="ml-1 text-foreground-400">
                  （{page} / {totalPages} ページ）
                </span>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {/* スマートフォンは列見出しを出さないため、全選択をここに置く */}
              <button
                type="button"
                onClick={selection.toggleSelectAll}
                disabled={bulk.isAnyBulkBusy || products.length === 0}
                aria-pressed={selection.isAllPageSelected}
                className="bis-btn bis-btn-sm bis-btn-ghost md:hidden"
              >
                {selection.isAllPageSelected ? "選択を解除" : "全選択"}
              </button>
              <label
                htmlFor="chrome-hearts-sort"
                className="whitespace-nowrap text-xs text-foreground-500"
              >
                並び替え
              </label>
              <select
                id="chrome-hearts-sort"
                value={sortKey}
                disabled={bulk.isAnyBulkBusy}
                onChange={(e) =>
                  handleFilterChange(() =>
                    setSortKey(e.target.value as ProductSortKey)
                  )
                }
                aria-label="商品の並び替え"
                className="bis-field min-w-0 flex-1 sm:flex-none sm:w-[176px]"
              >
                {PURCHASE_PRICE_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 一括操作バー（1件以上選択したときだけ表示） */}
          <ProductSelectionBar
            selectedCount={selection.selectedCount}
            disabled={bulk.isAnyBulkBusy}
            onClearSelection={selection.clearSelection}
          >
            <ProductBulkActionButtons bulk={bulk} isTestMode={isTestMode} />
          </ProductSelectionBar>

          {products.length === 0 ? (
            <div className="ui-card flex flex-col items-center justify-center rounded-lg px-6 py-12 text-center">
              <p className="text-sm font-medium text-foreground-700">
                {hasFilter
                  ? "条件に一致する商品がありません"
                  : "商品がありません"}
              </p>
              {hasFilter ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="bis-btn bis-btn-sm bis-btn-secondary mt-3 whitespace-nowrap"
                >
                  条件をクリア
                </button>
              ) : (
                // 0件の理由を取り違えないよう、対象判定の条件だけを短く添える。
                <p className="mt-2 max-w-[420px] text-[12px] leading-[1.6] text-foreground-400">
                  対象はブランド名が「{CHROME_HEARTS_BRAND}」の商品です。ブランド未登録の商品は表示されません。
                </p>
              )}
            </div>
          ) : (
            <div className="ui-card overflow-hidden rounded-lg">
              {/* 列見出し（行と同じ列幅を使い、文字の開始位置を揃える）。
                  狭い画面では公開状態 → 種別 → 仕入価格の順に列を落とし、横スクロールを出さない。 */}
              <div className="hidden items-center border-b border-background-200 md:flex">
                <div className="flex w-9 shrink-0 items-center justify-center">
                  <label className="product-checkbox">
                    <input
                      ref={selection.selectAllRef}
                      type="checkbox"
                      checked={selection.isAllPageSelected}
                      disabled={bulk.isAnyBulkBusy}
                      onChange={selection.toggleSelectAll}
                      aria-label="全選択"
                    />
                    <span className="product-checkbox-box" aria-hidden="true">
                      <i
                        className={
                          selection.isPagePartlySelected
                            ? "ri-subtract-line"
                            : "ri-check-line"
                        }
                      ></i>
                    </span>
                  </label>
                </div>
                <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-1.5">
                <span
                  className={`text-[11px] font-medium text-foreground-500 ${CHROME_HEARTS_COL.image}`}
                >
                  画像
                </span>
                <span className="min-w-0 flex-1 text-[11px] font-medium text-foreground-500">
                  商品
                </span>
                <span
                  className={`text-right text-[11px] font-medium text-foreground-500 ${CHROME_HEARTS_COL.type}`}
                >
                  種別
                </span>
                <span
                  className={`text-right text-[11px] font-medium text-foreground-500 ${CHROME_HEARTS_COL.purchase}`}
                >
                  仕入価格
                </span>
                <span
                  className={`text-right text-[11px] font-medium text-foreground-500 ${CHROME_HEARTS_COL.price}`}
                >
                  販売価格
                </span>
                <span
                  className={`hidden text-right text-[11px] font-medium text-foreground-500 lg:block ${CHROME_HEARTS_COL.publish}`}
                >
                  公開状態
                </span>
                <span
                  className={`text-right text-[11px] font-medium text-foreground-500 ${CHROME_HEARTS_COL.inventory}`}
                >
                  在庫状態
                </span>
                </div>
              </div>

              {products.map((product) => (
                <ChromeHeartsProductRow
                  key={product.product_id}
                  product={product}
                  detailLinkState={detailLinkState}
                  isSelected={selection.selectedIds.has(product.product_id)}
                  selectDisabled={bulk.isAnyBulkBusy}
                  onToggleSelect={selection.toggleSelect}
                />
              ))}
            </div>
          )}

          <ProductPagination
            page={page}
            totalPages={totalPages}
            count={count}
            showSummary={false}
            disabled={bulk.isAnyBulkBusy}
            onPageChange={(next) => {
              setPage(next);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />

          {/* スマホでは一括操作バーが画面下部に固定されるため、一覧の最後が隠れないよう余白を確保する */}
          {selection.hasSelection && (
            <div className="h-24 md:hidden" aria-hidden="true"></div>
          )}
        </>
      )}

      <ProductBulkDialogs bulk={bulk} isTestMode={isTestMode} />
    </AdminShell>
  );
}