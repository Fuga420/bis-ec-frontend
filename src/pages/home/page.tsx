import AdminShell from "@/components/feature/AdminShell";
import { useOperatingMode } from "@/context/OperatingModeProvider";
import HomeAttentionStatus from "./components/HomeAttentionStatus";
import HomeCategoryStats from "./components/HomeCategoryStats";
import HomeDateLabel from "./components/HomeDateLabel";
import HomeProductOverview from "./components/HomeProductOverview";
import HomeQuickAccess from "./components/HomeQuickAccess";
import HomeRecentProducts from "./components/HomeRecentProducts";
import HomeSection from "./components/HomeSection";
import HomeWorkStatus from "./components/HomeWorkStatus";
import { useHomeSummary } from "./hooks/useHomeSummary";

export default function HomePage() {
  const { isTestMode } = useOperatingMode();
  const summary = useHomeSummary(isTestMode);

  // 最近の商品は、全体の登録日時順を保証できたときだけ表示する
  // （取得できない・順序を保証できない場合はセクションごと出さない）。
  const showRecentProducts =
    summary.recentState === "success" && summary.recentProducts.length > 0;

  return (
    <AdminShell
      pageTitle="ホーム"
      mainClassName="page-fade mx-auto w-full max-w-[1200px] px-4 py-4 md:px-6 md:py-5 lg:px-8"
    >
      <div className="flex w-full flex-col gap-4 lg:gap-3">
        <HomeDateLabel />

        {/* 1. 主要KPI（商品総数・在庫あり・売却済み） */}
        <HomeSection title="主要指標">
          <HomeProductOverview
            productState={summary.productState}
            products={summary.products}
            attention={summary.attention}
            onReload={summary.reloadProducts}
          />
        </HomeSection>

        {/* 実売金額・販売日時を全件で取得できるAPIが無いため、売上推移グラフは表示しない
            （架空のグラフや空の大きなカードは置かない）。 */}

        {/* 2. カテゴリ別商品・在庫状況 */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-3">
          <HomeSection title="カテゴリ別商品">
            <HomeCategoryStats
              state={summary.categoryState}
              categories={summary.categories}
              onReload={summary.reloadProducts}
            />
          </HomeSection>

          <HomeSection title="在庫状況">
            <HomeAttentionStatus
              state={summary.attentionState}
              attention={summary.attention}
              total={summary.products.total}
              onReload={summary.reloadProducts}
            />
          </HomeSection>
        </div>

        {/* 3. 作業状況 */}
        <HomeSection title="作業状況">
          <HomeWorkStatus
            documentState={summary.documentState}
            documents={summary.documents}
            onReloadDocuments={summary.reloadDocuments}
          />
        </HomeSection>

        {/* 4. 最近の商品 */}
        {showRecentProducts && (
          <HomeSection title="最近の商品">
            <HomeRecentProducts products={summary.recentProducts} />
          </HomeSection>
        )}

        {/* 5. クイックアクセス */}
        <HomeSection title="クイックアクセス">
          <HomeQuickAccess />
        </HomeSection>
      </div>
    </AdminShell>
  );
}