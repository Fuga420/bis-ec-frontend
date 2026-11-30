import { useEffect, useState } from "react";
import ProductSearchField from "./ProductSearchField";
import MobileFilterSheet from "@/components/feature/MobileFilterSheet";
import {
  CATEGORY_LABELS,
  PUBLISH_STATUS_LABELS,
  INVENTORY_STATUS_LABELS,
} from "@/pages/products/types";

export interface ProductFilterValue {
  search: string;
  category: string;
  publishStatus: string;
  inventoryStatus: string;
  // 取込モードでの絞り込み（空＝すべての商品）。旧裏ストレージ商品は category が空欄のため、
  // カテゴリではなく取込モード（import_mode）で判定する。
  importMode: string;
}

interface ProductFilterBarProps {
  value: ProductFilterValue;
  onChange: (next: ProductFilterValue) => void;
  disabled?: boolean;
}

type FilterOption = { value: string; label: string };

const CATEGORY_OPTIONS: FilterOption[] = [
  { value: "", label: "すべてのカテゴリ" },
  ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

// 表示ラベルは日本語ラベル、内部値は生のステータス値。
// 実在するステータスのみを選択肢にする（架空のステータスは作らない）。
const PUBLISH_OPTIONS: FilterOption[] = [
  { value: "", label: "すべての公開状態" },
  ...Object.entries(PUBLISH_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

const INVENTORY_OPTIONS: FilterOption[] = [
  { value: "", label: "すべての在庫状態" },
  ...Object.entries(INVENTORY_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

// 取込モードの絞り込み。旧裏ストレージ（ポケカ素地）取込で登録された商品だけを表示する。
// 空（すべての商品）では import_mode パラメータを送らない＝従来どおり全件。
const IMPORT_MODE_OPTIONS: FilterOption[] = [
  { value: "", label: "すべての商品" },
  { value: "pokeca_raw_storage", label: "旧裏ストレージ" },
];

const FIELD_LABEL_CLASS =
  "mb-1 block text-[12px] leading-none text-foreground-500";

// レイアウト方針:
// - PC（768px以上）: 検索欄＋カテゴリ・公開状態・在庫状態のセレクトを横並び。
// - スマートフォン（767px以下）: 検索欄を横幅いっぱいに置き、
//   セレクトは「絞り込み」ボタンから開くパネルにまとめる（横並びでは置かない）。
// - 使用頻度の低い取込モードは、PCでは「その他の条件」の中に置く。
export default function ProductFilterBar({
  value,
  onChange,
  disabled = false,
}: ProductFilterBarProps) {
  const hasFilter =
    value.search.trim() !== "" ||
    value.category !== "" ||
    value.publishStatus !== "" ||
    value.inventoryStatus !== "" ||
    value.importMode !== "";
  const hasOtherFilter = value.importMode !== "";
  // 折りたたみ内の条件が適用中の状態で開いたまま始める（適用中の条件を見えなくしない）。
  const [isOtherOpen, setIsOtherOpen] = useState(hasOtherFilter);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  // 検索欄の入力値（確定前）。入力中は一覧を絞り込まず、検索ボタン／Enter で確定する。
  // 条件クリアや復元で確定値が変わったときは、入力欄もその値へ合わせる。
  const [searchDraft, setSearchDraft] = useState(value.search);
  useEffect(() => {
    setSearchDraft(value.search);
  }, [value.search]);

  const submitSearch = () => {
    onChange({ ...value, search: searchDraft.trim() });
  };

  // 検索のクリアは、その場で未検索（全件表示）に戻す
  const clearSearch = () => {
    setSearchDraft("");
    onChange({ ...value, search: "" });
  };

  // 検索以外の適用中の条件数（スマホの「絞り込み」ボタンに添える）
  const activeFilterCount = [
    value.category,
    value.publishStatus,
    value.inventoryStatus,
    value.importMode,
  ].filter((entry) => entry !== "").length;

  const clearAll = () =>
    onChange({
      search: "",
      category: "",
      publishStatus: "",
      inventoryStatus: "",
      importMode: "",
    });

  // 各セレクト共通の見た目（.bis-field: 高さ40px・角丸8px・枠線1px・文字14px）。
  const selectClass = "bis-field w-full min-w-0 md:w-[172px]";

  const renderSelect = (
    ariaLabel: string,
    current: string,
    onSelect: (next: string) => void,
    options: FilterOption[],
    className: string
  ) => (
    <select
      value={current}
      disabled={disabled}
      onChange={(event) => onSelect(event.target.value)}
      aria-label={ariaLabel}
      className={className}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="mb-4 w-full">
      <div className="flex flex-wrap items-center gap-2">
        {/* 検索欄：操作群の中で最も広い入力欄。広い画面では最大420pxで頭打ちにする */}
        <div className="w-full min-w-0 md:w-[340px] xl:w-[420px]">
          <ProductSearchField
            value={searchDraft}
            onChange={setSearchDraft}
            onSubmit={submitSearch}
            onClear={clearSearch}
            placeholder="商品名・商品ID・ブランドで検索"
            ariaLabel="商品を検索"
            disabled={disabled}
          />
        </div>

        {/* スマートフォン: セレクトを常時並べず、パネルから開く */}
        <button
          type="button"
          onClick={() => setIsSheetOpen(true)}
          disabled={disabled}
          aria-expanded={isSheetOpen}
          className="bis-btn bis-btn-secondary w-full md:hidden"
        >
          <i className="ri-filter-3-line"></i>
          絞り込み
          {activeFilterCount > 0 && (
            <span className="admin-numeric font-semibold">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* PC: よく使う条件（カテゴリ・公開状態・在庫状態） */}
        <div className="hidden w-full flex-wrap items-center gap-2 md:flex md:w-auto">
          {renderSelect(
            "カテゴリで絞り込み",
            value.category,
            (next) => onChange({ ...value, category: next }),
            CATEGORY_OPTIONS,
            selectClass
          )}
          {renderSelect(
            "公開状態で絞り込み",
            value.publishStatus,
            (next) => onChange({ ...value, publishStatus: next }),
            PUBLISH_OPTIONS,
            selectClass
          )}
          {renderSelect(
            "在庫状態で絞り込み",
            value.inventoryStatus,
            (next) => onChange({ ...value, inventoryStatus: next }),
            INVENTORY_OPTIONS,
            selectClass
          )}

          {/* 使用頻度の低い条件は折りたたむ。適用中は見出しで分かるようにする */}
          <button
            type="button"
            onClick={() => setIsOtherOpen((prev) => !prev)}
            disabled={disabled}
            aria-expanded={isOtherOpen}
            aria-controls="product-filter-other"
            className="bis-btn bis-btn-ghost"
          >
            {hasOtherFilter ? "その他の条件（適用中）" : "その他の条件"}
          </button>

          {/* 条件クリアは操作群の末尾に控えめに置く（横へ押し広げない） */}
          {hasFilter && (
            <button
              type="button"
              onClick={clearAll}
              disabled={disabled}
              aria-label="検索・フィルターの条件をすべてクリア"
              className="bis-btn bis-btn-ghost"
            >
              条件をクリア
            </button>
          )}
        </div>
      </div>

      {/* その他の条件（取込モード）。PCのみ折りたたみで表示する。
          絞り込みはAPI側で行うため、選択変更で1ページ目に戻す。 */}
      {isOtherOpen && (
        <div
          id="product-filter-other"
          className="mt-2 hidden flex-wrap items-center gap-2 md:flex"
        >
          {renderSelect(
            "取込モードで絞り込み",
            value.importMode,
            (next) => onChange({ ...value, importMode: next }),
            IMPORT_MODE_OPTIONS,
            selectClass
          )}
        </div>
      )}

      {/* スマートフォン: 絞り込みパネル（既存の条件をそのまま並べる） */}
      <MobileFilterSheet
        open={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        activeCount={activeFilterCount}
        onClear={clearAll}
      >
        <label className="block">
          <span className={FIELD_LABEL_CLASS}>カテゴリ</span>
          {renderSelect(
            "カテゴリで絞り込み",
            value.category,
            (next) => onChange({ ...value, category: next }),
            CATEGORY_OPTIONS,
            "bis-field w-full"
          )}
        </label>
        <label className="block">
          <span className={FIELD_LABEL_CLASS}>公開状態</span>
          {renderSelect(
            "公開状態で絞り込み",
            value.publishStatus,
            (next) => onChange({ ...value, publishStatus: next }),
            PUBLISH_OPTIONS,
            "bis-field w-full"
          )}
        </label>
        <label className="block">
          <span className={FIELD_LABEL_CLASS}>在庫状態</span>
          {renderSelect(
            "在庫状態で絞り込み",
            value.inventoryStatus,
            (next) => onChange({ ...value, inventoryStatus: next }),
            INVENTORY_OPTIONS,
            "bis-field w-full"
          )}
        </label>
        <label className="block">
          <span className={FIELD_LABEL_CLASS}>取込モード</span>
          {renderSelect(
            "取込モードで絞り込み",
            value.importMode,
            (next) => onChange({ ...value, importMode: next }),
            IMPORT_MODE_OPTIONS,
            "bis-field w-full"
          )}
        </label>
      </MobileFilterSheet>
    </div>
  );
}