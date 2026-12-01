import { useState } from "react";
import ProductSearchField from "@/pages/products/components/ProductSearchField";
import MobileFilterSheet from "@/components/feature/MobileFilterSheet";
import type { StorageSortKey } from "@/pages/pokeka/lib/rawStorage";

export type PriceFilterValue = "all" | "priced" | "unpriced";

export type StorageSortValue = StorageSortKey;

interface StorageFilterBarProps {
  searchValue: string;
  onSearchChange: (next: string) => void;
  /** 検索の確定（検索ボタン・Enter）。入力中は呼ばれない。 */
  onSearchSubmit: () => void;
  /** 検索のクリア（その場で未検索＝全件表示に戻す） */
  onSearchClear: () => void;
  boxValue: string;
  boxOptions: string[];
  onBoxChange: (next: string) => void;
  authorValue: string;
  authorOptions: string[];
  onAuthorChange: (next: string) => void;
  priceValue: PriceFilterValue;
  onPriceChange: (next: PriceFilterValue) => void;
  /** 参考価格の判定に使える商品別情報があるか（無い場合は価格フィルターを無効化） */
  priceFilterAvailable: boolean;
  sortValue: StorageSortValue;
  onSortChange: (next: StorageSortValue) => void;
  disabled?: boolean;
  onClear: () => void;
  /**
   * グレードありタブ用。保管場所（箱番）と作家はストレージ区分の項目のため出さない。
   * 並び順は「既定順（箱番・枝番）」の代わりに商品名順を既定として扱う。
   */
  gradesOnly?: boolean;
}

// 検索欄・セレクトは全画面共通（.bis-field: 高さ40px・角丸8px・枠線1px・文字14px）。
// 幅だけを各項目で指定する。
const FIELD_CLASS = "bis-field";

const LABEL_CLASS =
  "shrink-0 whitespace-nowrap text-[12px] leading-none text-foreground-500";

const SHEET_LABEL_CLASS =
  "mb-1 block text-[12px] leading-none text-foreground-500";

const GROUP_CLASS = "flex min-w-0 shrink-0 items-center gap-1.5";

const PRICE_OPTIONS: Array<{ value: PriceFilterValue; label: string }> = [
  { value: "all", label: "すべて" },
  { value: "priced", label: "価格あり" },
  { value: "unpriced", label: "価格なし" },
];

// 既定順＝保管場所（箱番・枝番）の順。
// 価格は一覧に出している参考価格で並べ、未取得の商品は昇順・降順どちらでも末尾に置く。
const SORT_OPTIONS: Array<{ value: StorageSortValue; label: string }> = [
  { value: "position", label: "既定順" },
  { value: "name", label: "商品名" },
  { value: "price_desc", label: "参考価格 高い順" },
  { value: "price_asc", label: "参考価格 安い順" },
  { value: "created_desc", label: "登録 新しい順" },
  { value: "created_asc", label: "登録 古い順" },
];

/**
 * ストレージタブの検索・絞り込み。
 *
 * 検索は取得済みの旧裏ストレージ商品（タブ内の全件）を対象にした画面側の絞り込みで、
 * 商品名・商品ID・認証番号に一致するものを表示する。新しい検索APIは呼ばない。
 * 箱番は storage_location の1階層目、作家と参考価格はライト版AIの商品別情報がある
 * 場合のみ有効。いずれも表示対象の絞り込みだけで、商品データは更新しない。
 *
 * PC（768px以上）は検索＋絞り込み＋並び順を1行に並べる。
 * スマートフォン（767px以下）は検索欄を横幅いっぱいに置き、
 * 箱番・作家・参考価格は「絞り込み」パネルにまとめる（並び順は常時表示）。
 */
export default function StorageFilterBar({
  searchValue,
  onSearchChange,
  onSearchSubmit,
  onSearchClear,
  boxValue,
  boxOptions,
  onBoxChange,
  authorValue,
  authorOptions,
  onAuthorChange,
  priceValue,
  onPriceChange,
  priceFilterAvailable,
  sortValue,
  onSortChange,
  disabled = false,
  onClear,
  gradesOnly = false,
}: StorageFilterBarProps) {
  const authorDisabled = disabled || authorOptions.length === 0;
  const priceDisabled = disabled || !priceFilterAvailable;
  const isFiltered =
    searchValue !== "" ||
    (!gradesOnly && (boxValue !== "" || authorValue !== "")) ||
    priceValue !== "all";
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const activeFilterCount = [
    !gradesOnly && boxValue,
    !gradesOnly && authorValue,
    priceValue === "all" ? "" : priceValue,
  ].filter((entry) => entry !== "").length;
  const sortOptions = gradesOnly
    ? SORT_OPTIONS.filter((option) => option.value !== "position")
    : SORT_OPTIONS;

  const boxSelect = (className: string, id?: string) => (
    <select
      id={id}
      value={boxValue}
      disabled={disabled || boxOptions.length === 0}
      onChange={(event) => onBoxChange(event.target.value)}
      aria-label="箱番で絞り込み"
      className={className}
    >
      <option value="">すべて</option>
      {boxOptions.map((box) => (
        <option key={box} value={box}>
          {box}
        </option>
      ))}
    </select>
  );

  const authorSelect = (className: string, id?: string) => (
    <select
      id={id}
      value={authorValue}
      disabled={authorDisabled}
      onChange={(event) => onAuthorChange(event.target.value)}
      aria-label="作家で絞り込み"
      className={className}
    >
      <option value="">すべて</option>
      {authorOptions.map((author) => (
        <option key={author} value={author}>
          {author}
        </option>
      ))}
    </select>
  );

  const priceSelect = (className: string, id?: string) => (
    <select
      id={id}
      value={priceValue}
      disabled={priceDisabled}
      onChange={(event) =>
        onPriceChange(event.target.value as PriceFilterValue)
      }
      aria-label="参考価格で絞り込み"
      className={className}
    >
      {PRICE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  const sortSelect = (className: string, id?: string) => (
    <select
      id={id}
      value={sortValue}
      disabled={disabled}
      onChange={(event) =>
        onSortChange(event.target.value as StorageSortValue)
      }
      aria-label="並び順"
      className={className}
    >
      {sortOptions.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* 検索は最も広い領域を占め、残りは内容に合った固定幅で並べる */}
        <div className="w-full min-w-0 md:w-auto md:min-w-[240px] md:flex-1">
          <ProductSearchField
            value={searchValue}
            onChange={onSearchChange}
            onSubmit={onSearchSubmit}
            onClear={onSearchClear}
            placeholder="カード名・商品ID・認証番号で検索"
            ariaLabel="カード名・商品ID・認証番号で検索"
            disabled={disabled}
          />
        </div>

        {/* スマートフォン: 絞り込みはパネル、並び順は常時表示 */}
        <button
          type="button"
          onClick={() => setIsSheetOpen(true)}
          disabled={disabled}
          aria-expanded={isSheetOpen}
          className="bis-btn bis-btn-secondary flex-1 md:hidden"
        >
          <i className="ri-filter-3-line"></i>
          絞り込み
          {activeFilterCount > 0 && (
            <span className="admin-numeric font-semibold">
              {activeFilterCount}
            </span>
          )}
        </button>
        <div className="flex min-w-0 items-center gap-1.5 md:hidden">
          <span className={LABEL_CLASS}>並び順</span>
          {sortSelect(`${FIELD_CLASS} w-[132px] cursor-pointer`)}
        </div>

        {/* PC: 絞り込みと並び順を1行に並べる */}
        <div className="hidden w-full flex-wrap items-center gap-2.5 md:flex md:w-auto">
          {!gradesOnly && (
            <>
              <div className={GROUP_CLASS}>
                <label htmlFor="pokeka-box-filter" className={LABEL_CLASS}>
                  箱番
                </label>
                {boxSelect(
                  `${FIELD_CLASS} w-[84px] cursor-pointer`,
                  "pokeka-box-filter"
                )}
              </div>

              <div className={GROUP_CLASS}>
                <label htmlFor="pokeka-author-filter" className={LABEL_CLASS}>
                  作家
                </label>
                {authorSelect(
                  `${FIELD_CLASS} w-[120px] cursor-pointer`,
                  "pokeka-author-filter"
                )}
              </div>
            </>
          )}

          <div className={GROUP_CLASS}>
            <label htmlFor="pokeka-price-filter" className={LABEL_CLASS}>
              参考価格
            </label>
            {priceSelect(
              `${FIELD_CLASS} w-[96px] cursor-pointer`,
              "pokeka-price-filter"
            )}
          </div>

          <div className={GROUP_CLASS}>
            <label htmlFor="pokeka-sort" className={LABEL_CLASS}>
              並び順
            </label>
            {sortSelect(
              `${FIELD_CLASS} w-[132px] cursor-pointer`,
              "pokeka-sort"
            )}
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={onClear}
              disabled={disabled}
              className="bis-btn bis-btn-sm bis-btn-ghost ml-auto"
            >
              条件をクリア
            </button>
          )}
        </div>
      </div>

      <MobileFilterSheet
        open={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        activeCount={activeFilterCount}
        onClear={onClear}
      >
        {!gradesOnly && (
          <>
            <label className="block">
              <span className={SHEET_LABEL_CLASS}>箱番</span>
              {boxSelect("bis-field w-full cursor-pointer")}
            </label>
            <label className="block">
              <span className={SHEET_LABEL_CLASS}>作家</span>
              {authorSelect("bis-field w-full cursor-pointer")}
            </label>
          </>
        )}
        <label className="block">
          <span className={SHEET_LABEL_CLASS}>参考価格</span>
          {priceSelect("bis-field w-full cursor-pointer")}
        </label>
      </MobileFilterSheet>
    </div>
  );
}