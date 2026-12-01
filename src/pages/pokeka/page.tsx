import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AdminShell from "@/components/feature/AdminShell";
import {
  useOperatingMode,
  useOperatingModeLock,
} from "@/context/OperatingModeProvider";
import ProductPagination from "@/pages/products/components/ProductPagination";
import ProductLoadErrorState from "@/pages/products/components/ProductLoadErrorState";
import PokecaLightResultModal from "@/pages/products/components/PokecaLightResultModal";
import ProductSelectionBar from "@/pages/products/components/ProductSelectionBar";
import ProductBulkActionButtons from "@/pages/products/components/ProductBulkActionButtons";
import ProductBulkDialogs from "@/pages/products/components/ProductBulkDialogs";
import { useProductSelection } from "@/pages/products/hooks/useProductSelection";
import { useProductBulkActions } from "@/pages/products/hooks/useProductBulkActions";
import { usePokecaRawStorageAi } from "@/pages/products/hooks/usePokecaRawStorageAi";
import type { PokecaLightWorkerState } from "@/pages/products/lib/pokecaRawStorageAi";
import PokekaTabs from "./components/PokekaTabs";
import GradedProductTable from "./components/GradedProductTable";
import type { PokekaGradeKey } from "./lib/gradeTabs";
import PokecaLightAiPanel, {
  type PokecaLightStatusView,
} from "./components/PokecaLightAiPanel";
import PokecaLightProgressBar from "./components/PokecaLightProgressBar";
import StorageFilterBar, {
  type PriceFilterValue,
  type StorageSortValue,
} from "./components/StorageFilterBar";
import StorageProductTable from "./components/StorageProductTable";
import PokecaLightRunDialog from "./components/PokecaLightRunDialog";
import StorageSubTabs from "./components/StorageSubTabs";
import { usePokekaRawStorageList } from "./hooks/usePokekaRawStorageList";
import { useGalleryFeaturedToggle } from "./hooks/useGalleryFeaturedToggle";
import {
  buildPokekaOrigin,
  buildPokekaQueryString,
  buildProductDetailLinkState,
  readPokekaQuery,
} from "@/lib/productOrigin";
import {
  buildLightCoverage,
  buildLightInfoMap,
  collectBoxOptions,
  countByIllustrator,
  parseStoragePosition,
  resolveReferencePrice,
  sortStorageProducts,
} from "./lib/rawStorage";
import {
  filterProductsByScope,
  type StorageScopeKey,
} from "./lib/storageScopes";
import {
  isGradedPokecaProduct,
  readCertificationNumber,
} from "./lib/gradeClassification";

// 一覧の1ページあたり件数（商品一覧と同じ密度に揃える）。
const PAGE_SIZE = 50;

// ライト版AIパネルに出す「現在の処理状態」。
// 表示は既存のジョブ状態（idle / running / completed / failed）だけに対応させ、
// 進捗件数は実行中のみ実データから渡す。
function describeLightStatus(
  worker: PokecaLightWorkerState | null | undefined
): PokecaLightStatusView {
  if (!worker) return { label: "待機中", tone: "idle" };
  if (worker.status === "running") {
    return {
      label: "処理中",
      tone: "running",
      processed: worker.processedCount,
      total: worker.totalCount,
    };
  }
  if (worker.status === "failed") {
    return {
      label: worker.successCount > 0 ? "一部失敗" : "失敗",
      tone: "failed",
    };
  }
  if (worker.status === "completed") return { label: "完了", tone: "done" };
  return { label: "待機中", tone: "idle" };
}

export default function PokekaPage() {
  const { isTestMode } = useOperatingMode();
  const [searchParams, setSearchParams] = useSearchParams();

  // 商品詳細のパンくずから戻ってきたときなど、URLに一覧の状態が入っている場合は
  // その条件（タブ・区分・絞り込み・ページ番号）で開く。
  // 直接アクセス（パラメータなし）は従来どおりの初期表示になる。
  const [initialQuery] = useState(() => readPokekaQuery(searchParams));

  const [tab, setTab] = useState<PokekaGradeKey>(initialQuery.tab);
  // ストレージ内の区分。初期表示は既存の旧裏ストレージ一覧（「旧裏」）。
  const [storageScope, setStorageScope] =
    useState<StorageScopeKey>(initialQuery.scope);
  const [reloadKey, setReloadKey] = useState(0);

  // ポケカのストレージ商品（旧裏・現行）を全件取得し、
  // 画面側で50件ずつページ表示する（商品一覧と同じ方式）。
  const { loadState, items, errorMessage } = usePokekaRawStorageList({
    isTestMode,
    reloadKey,
  });

  // ライト版AIの開始・進捗（画面を開き直しても、別デバイスで開いても進行中ジョブを表示する）
  const pokecaLight = usePokecaRawStorageAi({
    isTestMode,
    onFinished: () => setReloadKey((k) => k + 1),
    // 実行中ジョブが無いときも GET status を追従し、/products 等で開始された実行も
    // このパネルの状態表示・結果確認に反映する（20秒間隔・表示中のみ）。
    idleFollowMs: 20000,
  });

  // ギャラリー掲載の行内スイッチ。一覧を再読み込みせず、その行の値だけを更新する。
  const gallery = useGalleryFeaturedToggle();

  // グレードあり／なしの分類。一覧APIの pokemon_card だけで判定する（推測しない）。
  // グレードあり = grading_status が graded / authenticated の商品。
  const gradedItems = useMemo(
    () => items.filter((product) => isGradedPokecaProduct(product)),
    [items]
  );
  const ungradedItems = useMemo(
    () => items.filter((product) => !isGradedPokecaProduct(product)),
    [items]
  );

  // グレードなしタブの区分ごとの表示対象。判定は storageScopes.ts に集約している。
  // 「旧裏」＝旧裏ストレージ、「現行」＝数量管理商品、「すべて」＝その合計。
  const scopeItems = useMemo(
    () => filterProductsByScope(ungradedItems, storageScope),
    [ungradedItems, storageScope]
  );

  const isGradedTab = tab === "graded";
  // 一覧の土台。グレードありタブはグレードあり商品、なしタブは区分で絞った商品。
  const listItems = isGradedTab ? gradedItems : scopeItems;

  const lightItems = pokecaLight.worker?.items;
  const infoMap = useMemo(() => buildLightInfoMap(lightItems), [lightItems]);
  const lightStatus = describeLightStatus(pokecaLight.worker);

  // 表示できる実行結果が本当にあるか（実行中・完了・失敗のいずれかのジョブ）。
  // 商品別の明細がまだ返っていない実行中ジョブでも「結果を見る」を開けるようにする。
  const rawLightWorker = pokecaLight.worker;
  const hasLightResult = Boolean(
    rawLightWorker &&
      (rawLightWorker.status !== "idle" ||
        rawLightWorker.isActive ||
        rawLightWorker.items.length > 0 ||
        rawLightWorker.failures.length > 0 ||
        rawLightWorker.totalCount > 0)
  );

  // 検索は取得済みの商品（この区分の全件）に対する画面側の絞り込み。
  // 新しい検索APIは呼ばず、商品名・商品ID・認証番号の部分一致で判定する。
  // 認証番号は鑑定情報（pokemon_card）がある商品だけを対象にし、無い商品は
  // 従来どおり商品名・商品IDだけで判定する。
  const [searchQuery, setSearchQuery] = useState(initialQuery.search);
  // 確定した検索語。絞り込みはこの値だけで行う（入力中は結果を変えない）。
  const [appliedSearch, setAppliedSearch] = useState(initialQuery.search);
  const [boxFilter, setBoxFilter] = useState(initialQuery.box);
  const [illustratorFilter, setIllustratorFilter] = useState(
    initialQuery.author
  );
  const [priceFilter, setPriceFilter] = useState<PriceFilterValue>(
    initialQuery.price
  );
  // 並び順。既定は箱番・枝番の順（従来の一覧順）。
  // 商品詳細から戻ったときは、URLに残っている並び順を復元する。
  const [sortValue, setSortValue] = useState<StorageSortValue>(
    // グレードありタブには保管場所の順序が無いため、既定順は商品名順で開く。
    initialQuery.tab === "graded" && initialQuery.sort === "position"
      ? "name"
      : initialQuery.sort
  );
  const [page, setPage] = useState(initialQuery.page);
  const [isRunDialogOpen, setIsRunDialogOpen] = useState(false);
  const [isResultOpen, setIsResultOpen] = useState(false);
  // ライト版AIの操作パネル（通常画面には常設せず「AI生成」から開く）
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);

  const boxOptions = useMemo(() => collectBoxOptions(scopeItems), [scopeItems]);
  // 作家の選択肢は、商品別情報とAPIの集計値（illustrator_counts）の両方から作る。
  // 商品別情報が返らない応答でも、集計に含まれる作家を選べるようにする。
  const illustratorOptions = useMemo(() => {
    const merged = new Map<string, number>();
    countByIllustrator(infoMap).forEach(({ illustrator, count }) => {
      merged.set(illustrator, count);
    });
    (pokecaLight.worker?.illustratorCounts ?? []).forEach(
      ({ illustrator, count }) => {
        if (!merged.has(illustrator)) merged.set(illustrator, count);
      }
    );
    return Array.from(merged.entries())
      .sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja")
      )
      .map(([illustrator]) => illustrator);
  }, [infoMap, pokecaLight.worker]);

  // 参考価格の判定に使える商品があるか（候補価格または販売価格）
  const priceFilterAvailable = useMemo(
    () =>
      listItems.some(
        (product) =>
          resolveReferencePrice(product, infoMap.get(product.product_id)) !== null
      ),
    [listItems, infoMap]
  );

  // パネルの整備状況。商品別情報が無いときはAPIの集計値で表示する。
  const lightCoverage = useMemo(
    () => buildLightCoverage(pokecaLight.worker, scopeItems, infoMap),
    [pokecaLight.worker, scopeItems, infoMap]
  );

  const filtered = useMemo(() => {
    const query = appliedSearch.trim().toLowerCase();
    const box = boxFilter.trim();
    const illustrator = illustratorFilter.trim();
    return listItems.filter((product) => {
      if (query) {
        const name = (product.product_name || "").toLowerCase();
        const id = (product.product_id || "").toLowerCase();
        const certification = readCertificationNumber(product).toLowerCase();
        if (
          !name.includes(query) &&
          !id.includes(query) &&
          !(certification && certification.includes(query))
        ) {
          return false;
        }
      }
      if (
        !isGradedTab &&
        box &&
        parseStoragePosition(product.storage_location).box !== box
      ) {
        return false;
      }
      if (!isGradedTab && illustrator) {
        const info = infoMap.get(product.product_id);
        if (!info || info.illustrator !== illustrator) return false;
      }
      if (priceFilter !== "all") {
        const price = resolveReferencePrice(
          product,
          infoMap.get(product.product_id)
        );
        if (priceFilter === "priced" && price === null) return false;
        if (priceFilter === "unpriced" && price !== null) return false;
      }
      return true;
    });
  }, [
    listItems,
    isGradedTab,
    appliedSearch,
    boxFilter,
    illustratorFilter,
    priceFilter,
    infoMap,
  ]);

  const hasFilter =
    appliedSearch.trim() !== "" ||
    (!isGradedTab && (boxFilter !== "" || illustratorFilter !== "")) ||
    priceFilter !== "all";

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // 絞り込んだ結果を並べ替えてからページ分割する（取得済みデータの並べ替えのみ）。
  const sorted = useMemo(
    () => sortStorageProducts(filtered, sortValue, infoMap),
    [filtered, sortValue, infoMap]
  );
  const pageItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return sorted.slice(start, start + PAGE_SIZE);
  }, [sorted, page]);

  // 表示中のページが範囲外になったら最終ページへ収める。
  // 読み込み中は件数がまだ0件（totalPages=1）なので、URLから復元したページ番号を
  // 消してしまわないよう、取得完了後にだけ補正する。
  useEffect(() => {
    if (loadState !== "success") return;
    if (page > totalPages) setPage(totalPages);
  }, [loadState, page, totalPages]);

  // モード切替などで表示できる結果が無くなったら、結果ビューは閉じる。
  useEffect(() => {
    if (isResultOpen && !hasLightResult) setIsResultOpen(false);
  }, [isResultOpen, hasLightResult]);

  // タブ・モード・絞り込みを変えたら1ページ目に戻し、選択を解除する。
  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setAppliedSearch("");
    setBoxFilter("");
    setIllustratorFilter("");
    setPriceFilter("all");
    setPage(1);
  }, []);

  // タブを切り替えたら1ページ目に戻し、絞り込みと選択を解除する。
  // 初回表示（商品詳細のパンくずからURLの条件で戻ってきた直後）は、
  // その条件をそのまま使う。
  const handleTabChange = (next: PokekaGradeKey) => {
    if (next === tab) return;
    setTab(next);
    // グレードありタブには保管場所（既定順）が無いため、商品名順に切り替える。
    if (next === "graded" && sortValue === "position") setSortValue("name");
    setPage(1);
    selection.clearSelection();
    setSearchQuery("");
    setBoxFilter("");
    setIllustratorFilter("");
    setPriceFilter("all");
  };

  // 通常モード／テストモードが切り替わったときだけ同じリセットを行う。
  // 直前のモードを覚えて比べることで、初回表示ではリセットしない。
  const prevTestModeRef = useRef(isTestMode);
  useEffect(() => {
    if (prevTestModeRef.current === isTestMode) return;
    prevTestModeRef.current = isTestMode;
    setPage(1);
    selection.clearSelection();
    setSearchQuery("");
    setBoxFilter("");
    setIllustratorFilter("");
    setPriceFilter("all");
  }, [isTestMode]);

  // 区分を切り替えたら先頭ページに戻し、選択（＝ライト版AIの実行対象）を解除する。
  // 検索・絞り込み条件は同一の商品集合に対する条件のため、そのまま維持する。
  const handleScopeChange = (next: StorageScopeKey) => {
    if (next === storageScope) return;
    setStorageScope(next);
    setPage(1);
    selection.clearSelection();
  };

  const handleSearchChange = (next: string) => {
    setSearchQuery(next);
  };

  // 検索の確定（検索ボタン・Enter）。ここで初めて一覧を絞り込む。
  const handleSearchSubmit = () => {
    setAppliedSearch(searchQuery);
    setPage(1);
    selection.clearSelection();
  };

  // 検索のクリアは、その場で未検索（全件表示）に戻す。
  const handleSearchClear = () => {
    setSearchQuery("");
    setAppliedSearch("");
    setPage(1);
    selection.clearSelection();
  };

  const handleBoxChange = (next: string) => {
    setBoxFilter(next);
    setPage(1);
    selection.clearSelection();
  };

  const handleIllustratorChange = (next: string) => {
    setIllustratorFilter(next);
    setPage(1);
    selection.clearSelection();
  };

  const handlePriceChange = (next: PriceFilterValue) => {
    setPriceFilter(next);
    setPage(1);
    selection.clearSelection();
  };

  // 並び順は表示の見方だけの切り替えなので、選択（実行対象）は解除しない。
  const handleSortChange = (next: StorageSortValue) => {
    setSortValue(next);
    setPage(1);
  };

  // 表示中の条件（タブ・区分・絞り込み・ページ）をURLに反映する。
  // ブラウザの戻る操作や再読み込みでも同じ一覧に戻れるようにするための表示状態の保存で、
  // 商品の取得・検索・絞り込みの処理自体は変更しない（履歴を増やさないよう replace を使う）。
  useEffect(() => {
    const next = buildPokekaQueryString({
      tab,
      scope: storageScope,
      search: appliedSearch,
      box: boxFilter,
      author: illustratorFilter,
      price: priceFilter,
      sort: sortValue,
      page,
    });
    if (next === searchParams.toString()) return;
    setSearchParams(next, { replace: true });
  }, [
    tab,
    storageScope,
    appliedSearch,
    boxFilter,
    illustratorFilter,
    priceFilter,
    sortValue,
    page,
    searchParams,
    setSearchParams,
  ]);

  // 商品詳細へ渡す遷移元（パンくずと戻り先の復元に使う）。
  // 一覧の条件が変わったときだけ作り直す。
  const detailLinkState = useMemo(
    () =>
      buildProductDetailLinkState(
        buildPokekaOrigin({
          tab,
          scope: storageScope,
          search: appliedSearch,
          box: boxFilter,
          author: illustratorFilter,
          price: priceFilter,
          sort: sortValue,
          page,
        })
      ),
    [
      tab,
      storageScope,
      appliedSearch,
      boxFilter,
      illustratorFilter,
      priceFilter,
      sortValue,
      page,
    ]
  );

  // 選択・一括操作はカテゴリ別一覧の共通実装（商品一覧と同じ保持方法・同じ確認手順）を使う。
  // 選択対象の判定は従来どおり（表示中のページ単位）で、ライト版AIの実行対象も同じ選択を使う。
  const selection = useProductSelection(pageItems, pokecaLight.isStarting);
  const selectedIds = selection.selectedIds;
  const selectedProducts = selection.selectedProducts;
  const bulk = useProductBulkActions({
    selectedProducts,
    isTestMode,
    clearSelection: selection.clearSelection,
    onReload: () => setReloadKey((k) => k + 1),
  });
  // 一括処理中は通常モード／テストモードの切替をロックする（商品一覧と同じ）
  useOperatingModeLock(bulk.isAnyBulkBusy);

  // 結果モーダルのサムネイル用。取得済みの一覧から商品ID→画像URLのマップを作る。
  const imageMap = useMemo(() => {
    const map = new Map<string, string>();
    scopeItems.forEach((product) => {
      if (product.main_image_display_url) {
        map.set(product.product_id, product.main_image_display_url);
      }
    });
    return map;
  }, [scopeItems]);

  // 失敗した商品だけをライト版で再実行する（既存の開始処理を product_ids 指定で呼ぶ）。
  const handleRetryFailedLight = async (productIds: string[]) => {
    if (productIds.length === 0) return;
    await pokecaLight.start(productIds);
  };

  const handleRun = async () => {
    if (selectedProducts.length === 0) return;
    const result = await pokecaLight.start(
      selectedProducts.map((product) => product.product_id)
    );
    if (result === "failed") return;
    setIsRunDialogOpen(false);
    if (result === "started") selection.clearSelection();
  };

  const retry = () => setReloadKey((k) => k + 1);

  const isUngraded = tab === "ungraded";

  // 実行中だけ表示する進捗と、直近の実行に失敗が残っているときだけ出す控えめな導線。
  // いずれも既存のジョブ状態（worker_state）の値だけを使う。
  const lightProcessed = pokecaLight.worker?.processedCount ?? 0;
  const lightTotal = pokecaLight.worker?.totalCount ?? 0;
  const lightFailedCount = pokecaLight.worker?.failedCount ?? 0;
  const showLightFailureNotice =
    !pokecaLight.isHidden &&
    !pokecaLight.isRunning &&
    hasLightResult &&
    lightFailedCount > 0;

  // 区分ごとの表示の切り替え。
  const isAllScope = storageScope === "all";
  const isOldScope = storageScope === "old";

  const emptyTitle = hasFilter
    ? "条件に一致する商品がありません"
    : isGradedTab
      ? isTestMode
        ? "テスト商品のグレードあり商品がありません"
        : "グレードありの商品がありません"
      : isTestMode
        ? "テスト商品がありません"
        : "商品がありません";

  return (
    <AdminShell
      pageTitle="Pokémon Card"
      mainClassName="page-fade px-4 py-4 md:px-6 md:py-5 lg:px-8"
    >
      <div className="mb-3 flex flex-wrap items-end gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <PokekaTabs value={tab} onChange={handleTabChange} />
        </div>
        {isTestMode && (
          <p className="shrink-0 pb-2 text-[11px] leading-none text-foreground-400">
            テスト商品を表示中
          </p>
        )}
      </div>

      {isUngraded && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <StorageSubTabs value={storageScope} onChange={handleScopeChange} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link
              to="/bulk-import"
              className="bis-btn bis-btn-sm bis-btn-secondary"
            >
              ポケカ一括取込（スキャンPDF）
            </Link>
            {isOldScope && (
              <button
                type="button"
                onClick={() => setIsAiPanelOpen(true)}
                className="bis-btn bis-btn-sm bis-btn-secondary"
              >
                AI生成
              </button>
            )}
          </div>
        </div>
      )}

      {isGradedTab && (
        <p className="mb-3 text-[11px] leading-relaxed text-foreground-500">
          鑑定機関・グレード・認証番号が登録されている商品を表示しています。価格が未設定の商品も含みます。
        </p>
      )}

      <div className="tab-fade space-y-3">
          {isOldScope && pokecaLight.isRunning && !pokecaLight.isHidden && (
            <PokecaLightProgressBar
              processed={lightProcessed}
              total={lightTotal}
              onOpen={() => setIsAiPanelOpen(true)}
            />
          )}

          {isOldScope && showLightFailureNotice && (
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[11px] leading-none">
              <span className="whitespace-nowrap text-amber-700">
                失敗 {lightFailedCount.toLocaleString("ja-JP")}件
              </span>
              <button
                type="button"
                onClick={() => setIsResultOpen(true)}
                className="cursor-pointer whitespace-nowrap text-foreground-500 underline-offset-2 transition-colors hover:text-foreground-900 hover:underline"
              >
                結果を見る
              </button>
            </div>
          )}

          <StorageFilterBar
            searchValue={searchQuery}
            onSearchChange={handleSearchChange}
            onSearchSubmit={handleSearchSubmit}
            onSearchClear={handleSearchClear}
            boxValue={boxFilter}
            boxOptions={boxOptions}
            onBoxChange={handleBoxChange}
            authorValue={illustratorFilter}
            authorOptions={illustratorOptions}
            onAuthorChange={handleIllustratorChange}
            priceValue={priceFilter}
            onPriceChange={handlePriceChange}
            priceFilterAvailable={priceFilterAvailable}
            sortValue={sortValue}
            onSortChange={handleSortChange}
            disabled={loadState === "loading"}
            onClear={clearFilters}
            gradesOnly={isGradedTab}
          />

          <div className="flex flex-wrap items-center gap-2">
            {/* 件数は取得できたときだけ数値で出す。
                取得中・取得失敗の 0 件を「対象0件」と取り違えないようにする。 */}
            {loadState === "success" ? (
              <p className="admin-meta text-foreground-500">
                {isAllScope ? "表示対象 " : "該当 "}
                <span className="admin-numeric font-semibold text-foreground-950">
                  {filtered.length.toLocaleString("ja-JP")}
                </span>{" "}
                件
                {totalPages > 1 && (
                  <span className="ml-1 text-foreground-400">
                    （{page} / {totalPages} ページ）
                  </span>
                )}
              </p>
            ) : (
              <p className="admin-meta text-foreground-500">
                {loadState === "loading"
                  ? "読み込み中"
                  : "件数を取得できませんでした"}
              </p>
            )}
          </div>

          {loadState === "error" && <ProductLoadErrorState onRetry={retry} />}

          {loadState === "loading" && listItems.length === 0 && (
            <div className="ui-card space-y-2 rounded-lg p-4">
              {Array.from({ length: 8 }, (_, index) => (
                <div
                  key={index}
                  className="product-skeleton-block h-16 w-full rounded-md"
                ></div>
              ))}
            </div>
          )}

          {loadState === "success" && filtered.length === 0 && (
            <div className="ui-card flex flex-col items-center justify-center rounded-lg px-6 py-12 text-center">
              <p className="text-sm font-medium text-foreground-700">
                {emptyTitle}
              </p>
              {hasFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 inline-flex h-9 cursor-pointer items-center whitespace-nowrap rounded-md border border-background-300 bg-white px-3 text-[12px] font-medium text-foreground-700 transition-colors hover:bg-background-100"
                >
                  条件をクリア
                </button>
              )}
            </div>
          )}

          {filtered.length > 0 && !isGradedTab && (
            <StorageProductTable
              products={pageItems}
              infoMap={infoMap}
              selectedIds={selectedIds}
              allSelected={selection.isAllPageSelected}
              partlySelected={selection.isPagePartlySelected}
              disabled={bulk.isAnyBulkBusy || pokecaLight.isStarting}
              detailLinkState={detailLinkState}
              onToggle={selection.toggleSelect}
              onToggleAll={selection.toggleSelectAll}
              selectAllRef={selection.selectAllRef}
            />
          )}

          {filtered.length > 0 && isGradedTab && (
            <GradedProductTable
              products={pageItems}
              infoMap={infoMap}
              selectedIds={selectedIds}
              allSelected={selection.isAllPageSelected}
              partlySelected={selection.isPagePartlySelected}
              disabled={bulk.isAnyBulkBusy || pokecaLight.isStarting}
              detailLinkState={detailLinkState}
              gallery={gallery}
              onToggle={selection.toggleSelect}
              onToggleAll={selection.toggleSelectAll}
              selectAllRef={selection.selectAllRef}
            />
          )}

          {filtered.length > 0 && (
            <ProductPagination
              page={page}
              totalPages={totalPages}
              count={filtered.length}
              disabled={bulk.isAnyBulkBusy || pokecaLight.isStarting}
              onPageChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {/* 一括操作バー（商品一覧と同じ操作。スマホは画面下部に固定） */}
          <ProductSelectionBar
            selectedCount={selection.selectedCount}
            disabled={bulk.isAnyBulkBusy || pokecaLight.isStarting}
            onClearSelection={selection.clearSelection}
          >
            <ProductBulkActionButtons
              bulk={bulk}
              isTestMode={isTestMode}
              onOpenAiPanel={
                isOldScope ? () => setIsAiPanelOpen(true) : undefined
              }
              aiLabel="AI生成"
            />
          </ProductSelectionBar>

          {/* 固定バーが一覧の最後やページ送りに重ならないよう余白を確保する */}
          {selection.hasSelection && (
            <div className="h-24 md:hidden" aria-hidden="true"></div>
          )}

          {errorMessage && loadState === "error" && (
            <p className="text-[11px] leading-relaxed text-foreground-500">
              {errorMessage}
            </p>
          )}
      </div>

      <PokecaLightAiPanel
        open={isUngraded && isOldScope && isAiPanelOpen}
        onClose={() => setIsAiPanelOpen(false)}
        products={scopeItems}
        coverage={lightCoverage}
        selectedCount={selectedProducts.length}
        isStarting={pokecaLight.isStarting}
        status={lightStatus}
        worker={pokecaLight.worker}
        noticeMessage={pokecaLight.noticeMessage}
        errorMessage={pokecaLight.errorMessage}
        onRun={() => setIsRunDialogOpen(true)}
        onOpenResult={() => setIsResultOpen(true)}
        canOpenResult={hasLightResult}
      />

      <PokecaLightRunDialog
        open={isRunDialogOpen}
        count={selectedProducts.length}
        isTestMode={isTestMode}
        isStarting={pokecaLight.isStarting}
        errorMessage={pokecaLight.errorMessage}
        onCancel={() => setIsRunDialogOpen(false)}
        onConfirm={() => void handleRun()}
      />

      <PokecaLightResultModal
        open={isResultOpen && hasLightResult}
        worker={pokecaLight.worker}
        products={scopeItems}
        imageMap={imageMap}
        isRefreshing={pokecaLight.isRefreshing}
        isStarting={pokecaLight.isStarting}
        isAutoRefreshing={pokecaLight.isRunning}
        errorMessage={pokecaLight.errorMessage}
        noticeMessage={pokecaLight.noticeMessage}
        onRefresh={() => void pokecaLight.refresh()}
        onRetryFailed={(productIds) => void handleRetryFailedLight(productIds)}
        onClose={() => setIsResultOpen(false)}
      />

      {/* 一括公開・一括AI生成・アーカイブの確認と結果（商品一覧と同じ部品） */}
      <ProductBulkDialogs bulk={bulk} isTestMode={isTestMode} />
    </AdminShell>
  );
}