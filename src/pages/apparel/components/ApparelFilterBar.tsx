import { useState } from "react";
import ProductSearchField from "@/pages/products/components/ProductSearchField";
import MobileFilterSheet from "@/components/feature/MobileFilterSheet";
import {
  INVENTORY_STATUS_LABELS,
  PUBLISH_STATUS_LABELS,
} from "@/pages/products/types";

interface ApparelFilterBarProps {
  search: string;
  onSearchChange: (next: string) => void;
  /** 検索の確定（検索ボタン・Enter）。入力中は呼ばれない。 */
  onSearchSubmit: () => void;
  /** 検索のクリア（その場で未検索＝全件表示に戻す） */
  onSearchClear: () => void;
  publishStatus: string;
  onPublishStatusChange: (next: string) => void;
  inventoryStatus: string;
  onInventoryStatusChange: (next: string) => void;
  onClear: () => void;
  disabled?: boolean;
}

type FilterOption = { value: string; label: string };

// 公開状態・在庫状態は既存データに実在する値だけを選択肢にする。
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

const FIELD_LABEL_CLASS = "mb-1 block text-[12px] leading-none text-foreground-500";

/**
 * Apparelページの検索・絞り込み。
 *
 * 商品種別はこのページでは固定（アパレル）のため選択肢にしない。
 * ブランド・サイズ・カラーは既存の一覧APIに絞り込みパラメータが無く、
 * 一覧の応答からも候補を確定できないため、実装していない
 * （動作しないフィルターやダミーの選択肢は置かない）。
 *
 * PC（768px以上）は検索欄＋公開状態・在庫状態のセレクトを横並びにし、
 * スマートフォン（767px以下）は検索欄を横幅いっぱいに置き、
 * セレクトは「絞り込み」ボタンから開くパネルにまとめる。
 */
export default function ApparelFilterBar({
  search,
  onSearchChange,
  onSearchSubmit,
  onSearchClear,
  publishStatus,
  onPublishStatusChange,
  inventoryStatus,
  onInventoryStatusChange,
  onClear,
  disabled = false,
}: ApparelFilterBarProps) {
  const hasFilter =
    search.trim() !== "" || publishStatus !== "" || inventoryStatus !== "";
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const activeFilterCount = [publishStatus, inventoryStatus].filter(
    (entry) => entry !== ""
  ).length;
  const selectClass = "bis-field min-w-0 w-full md:w-[168px]";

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
    <div className="mb-3 w-full">
      <div className="flex flex-wrap items-center gap-2">
        {/* 検索欄：商品名・商品ID・ブランドは既存APIの検索対象 */}
        <div className="w-full min-w-0 md:w-auto md:min-w-[240px] md:flex-1 lg:max-w-[480px]">
          <ProductSearchField
            value={search}
            onChange={onSearchChange}
            onSubmit={onSearchSubmit}
            onClear={onSearchClear}
            placeholder="商品名・商品IDで検索"
            ariaLabel="Apparelの商品を検索"
            disabled={disabled}
          />
        </div>

        {/* スマートフォン: セレクトは常時並べず、パネルから開く */}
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

        <div className="hidden w-full flex-wrap items-center gap-2 md:flex md:w-auto">
          {renderSelect(
            "公開状態で絞り込み",
            publishStatus,
            onPublishStatusChange,
            PUBLISH_OPTIONS,
            selectClass
          )}
          {renderSelect(
            "在庫状態で絞り込み",
            inventoryStatus,
            onInventoryStatusChange,
            INVENTORY_OPTIONS,
            selectClass
          )}

          {hasFilter && (
            <button
              type="button"
              onClick={onClear}
              disabled={disabled}
              className="bis-btn bis-btn-ghost whitespace-nowrap md:ml-auto"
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
        <label className="block">
          <span className={FIELD_LABEL_CLASS}>公開状態</span>
          {renderSelect(
            "公開状態で絞り込み",
            publishStatus,
            onPublishStatusChange,
            PUBLISH_OPTIONS,
            "bis-field w-full"
          )}
        </label>
        <label className="block">
          <span className={FIELD_LABEL_CLASS}>在庫状態</span>
          {renderSelect(
            "在庫状態で絞り込み",
            inventoryStatus,
            onInventoryStatusChange,
            INVENTORY_OPTIONS,
            "bis-field w-full"
          )}
        </label>
      </MobileFilterSheet>
    </div>
  );
}