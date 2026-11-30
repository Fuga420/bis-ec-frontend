import type { RefObject } from "react";
import { Link } from "react-router-dom";
import ProductThumbnail from "@/pages/products/components/ProductThumbnail";
import {
  INVENTORY_STATUS_LABELS,
  PUBLISH_STATUS_LABELS,
  type AdminProduct,
} from "@/pages/products/types";
import {
  parseStoragePosition,
  resolveReferencePriceWithSource,
  type PokecaLightInfoMap,
} from "@/pages/pokeka/lib/rawStorage";

// 列幅は「商品情報（可変）」以外を固定し、長い商品名でも隣の列に重ならないようにする。
// 参考価格は常に表示し、保管場所と状態は狭い画面で段階的に畳む
// （狭い画面では保管場所を商品名の下の補助情報として出す）。
const COL_PRICE = "w-[100px] shrink-0 text-right";
const COL_STORAGE = "hidden w-[92px] shrink-0 lg:block";
const COL_STATUS = "hidden w-[96px] shrink-0 md:block";
const HEAD_TEXT = "text-[11px] font-medium text-foreground-500";

interface StorageProductTableProps {
  products: AdminProduct[];
  infoMap: PokecaLightInfoMap;
  selectedIds: Set<string>;
  allSelected: boolean;
  partlySelected: boolean;
  disabled?: boolean;
  /** 商品詳細へ渡す遷移元（パンくずと戻り先の復元に使う） */
  detailLinkState?: unknown;
  onToggle: (productId: string) => void;
  onToggleAll: () => void;
  selectAllRef: RefObject<HTMLInputElement | null>;
}

function formatPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "";
  return value.toLocaleString("ja-JP");
}

/**
 * ストレージ（旧裏）タブの一覧。
 * 行クリックで既存の商品詳細（/products/:id）へ移動する。
 *
 * 情報は「商品情報 / 参考価格 / 保管場所 / 状態」の4列に整理し、
 * カード番号・作家は商品情報セルの中に補助情報としてまとめる。
 * 値が無い項目は空欄のままにし、記号を並べない（データ自体は変更しない）。
 * 1画面で確認できる件数を増やすため、画像は40px・行の上下余白は最小限にしている。
 *
 * スマートフォン（767px以下）では、上段（画像・カード名・商品ID・カード番号・作家・箱番/枝番）と
 * 下段（状態・参考価格）に分けたカード表示に切り替える（PCは従来の行のまま）。
 */
export default function StorageProductTable({
  products,
  infoMap,
  selectedIds,
  allSelected,
  partlySelected,
  disabled = false,
  detailLinkState,
  onToggle,
  onToggleAll,
  selectAllRef,
}: StorageProductTableProps) {
  return (
    <div className="ui-card w-full overflow-hidden rounded-lg">
      <div className="product-table-head flex items-center border-b border-background-200 bg-white py-2">
        <div className="w-10 shrink-0 pl-1">
          {/* 表示中のページ全選択（スマホでも同じ判定・同じ操作を使う） */}
          <label className="product-checkbox">
            <input
              ref={selectAllRef}
              type="checkbox"
              checked={allSelected}
              disabled={disabled}
              onChange={onToggleAll}
              aria-label="表示中の商品を全選択"
            />
            <span className="product-checkbox-box" aria-hidden="true">
              <i className={partlySelected ? "ri-subtract-line" : "ri-check-line"}></i>
            </span>
          </label>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-3 px-2">
          <span className="w-10 shrink-0" aria-hidden="true"></span>
          <span className={`min-w-0 flex-1 ${HEAD_TEXT}`}>商品情報</span>
          <span className={`${COL_PRICE} ${HEAD_TEXT}`}>参考価格</span>
          <span className={`${COL_STORAGE} ${HEAD_TEXT}`}>保管場所</span>
          <span className={`${COL_STATUS} ${HEAD_TEXT}`}>状態</span>
        </div>
      </div>

      {products.map((product) => {
        const selected = selectedIds.has(product.product_id);
        const info = infoMap.get(product.product_id);
        const cardNumber = info?.cardNumber?.trim() ?? "";
        const author = info?.illustrator?.trim() ?? "";
        const priceInfo = resolveReferencePriceWithSource(product, info);
        const price = formatPrice(priceInfo.value);
        // 参考価格（AI候補価格）が未取得のときは、登録済みの販売価格を「販売」と添えて出す。
        const isSalePrice = priceInfo.source === "sale";
        const publishLabel =
          PUBLISH_STATUS_LABELS[product.publish_status] ??
          product.publish_status ??
          "";
        const inventoryLabel =
          INVENTORY_STATUS_LABELS[product.inventory_status] ??
          product.inventory_status ??
          "";
        const isPublished = product.publish_status === "published";
        const { box, branch } = parseStoragePosition(product.storage_location);
        const positionLabel = box ? (branch ? `${box} / ${branch}` : box) : "";
        // 数量管理商品（現行ストレージ）だけ数量を出す。1点ものの商品は従来どおり非表示。
        const quantity =
          typeof product.stock_quantity === "number" &&
          Number.isFinite(product.stock_quantity)
            ? product.stock_quantity
            : null;
        const quantityLabel =
          quantity === null ? "" : quantity.toLocaleString("ja-JP");
        const name = product.product_name || "（商品名なし）";
        // 売却済みは既存の在庫状態だけで判定する（アーカイブ・在庫0とは区別する）
        const isSold = product.inventory_status === "sold";

        return (
          <div
            key={product.product_id}
            className="border-b border-background-200 last:border-b-0"
          >
            {/* スマートフォン: カード表示 */}
            <div
              className={`product-row flex md:hidden ${
                selected ? "is-selected" : ""
              } ${isSold ? "is-sold" : ""}`}
            >
              <div className="flex w-10 shrink-0 items-start justify-center pt-2.5">
                <label className="product-checkbox">
                  <input
                    type="checkbox"
                    checked={selected}
                    disabled={disabled}
                    onChange={() => onToggle(product.product_id)}
                    aria-label={`${name} を選択`}
                  />
                  <span className="product-checkbox-box" aria-hidden="true">
                    <i className="ri-check-line"></i>
                  </span>
                </label>
              </div>

              <Link
                to={`/products/${product.product_id}`}
                state={detailLinkState}
                className="min-w-0 flex-1 cursor-pointer px-2 py-2.5 transition-colors hover:bg-background-50"
              >
                <div className="flex items-start gap-2.5">
                  <ProductThumbnail
                    src={product.main_image_display_url}
                    alt={`${name}のサムネイル`}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className="line-clamp-2 text-[13px] font-semibold leading-[1.4] text-foreground-950"
                      title={product.product_name || undefined}
                    >
                      {name}
                    </p>
                    <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-[1.5]">
                      <span className="admin-numeric shrink-0 text-foreground-400">
                        {product.product_id}
                      </span>
                      {cardNumber && (
                        <span className="admin-numeric shrink-0 text-foreground-600">
                          {cardNumber}
                        </span>
                      )}
                      {author && (
                        <span
                          className="min-w-0 max-w-[140px] truncate text-foreground-600"
                          title={author}
                        >
                          {author}
                        </span>
                      )}
                    </div>
                    {positionLabel && (
                      <p className="admin-numeric mt-0.5 truncate text-[11px] tabular-nums text-foreground-500">
                        {positionLabel}
                      </p>
                    )}
                    {quantityLabel && (
                      <p className="admin-numeric mt-0.5 truncate text-[11px] tabular-nums text-foreground-600">
                        数量 {quantityLabel}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-[11px] leading-none">
                    {publishLabel && (
                      <span
                        className={
                          isPublished
                            ? "text-foreground-600"
                            : "text-foreground-400"
                        }
                      >
                        {publishLabel}
                      </span>
                    )}
                    {publishLabel && inventoryLabel && (
                      <span
                        className="mx-1 text-foreground-300"
                        aria-hidden="true"
                      >
                        ·
                      </span>
                    )}
                    {inventoryLabel && (
                      <span className="text-foreground-500">
                        {inventoryLabel}
                      </span>
                    )}
                  </span>
                  {price ? (
                    <span className="admin-numeric whitespace-nowrap text-[13px] font-semibold tabular-nums text-foreground-950">
                      {isSalePrice && (
                        <span className="mr-1 text-[10px] font-normal text-foreground-400">
                          販売
                        </span>
                      )}
                      {price}
                    </span>
                  ) : null}
                </div>
              </Link>
            </div>

            {/* PC・タブレット: 従来の行 */}
            <div
              className={`product-row hidden items-center md:flex ${
                selected ? "is-selected" : ""
              } ${isSold ? "is-sold" : ""}`}
            >
              <div className="flex w-10 shrink-0 items-center justify-center self-stretch">
                <label className="product-checkbox">
                  <input
                    type="checkbox"
                    checked={selected}
                    disabled={disabled}
                    onChange={() => onToggle(product.product_id)}
                    aria-label={`${name} を選択`}
                  />
                  <span className="product-checkbox-box" aria-hidden="true">
                    <i className="ri-check-line"></i>
                  </span>
                </label>
              </div>

              <Link
                to={`/products/${product.product_id}`}
                state={detailLinkState}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-2 py-1.5 transition-colors hover:bg-background-50"
              >
                <span className="w-10 shrink-0">
                  <ProductThumbnail
                    src={product.main_image_display_url}
                    alt={`${name}のサムネイル`}
                    size="xs"
                  />
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className="block truncate text-[13px] font-medium leading-snug text-foreground-950"
                    title={product.product_name || undefined}
                  >
                    {name}
                  </span>
                  <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] leading-none">
                    <span className="admin-numeric shrink-0 text-foreground-400">
                      {product.product_id}
                    </span>
                    {cardNumber && (
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <span className="text-foreground-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="admin-numeric shrink-0 text-foreground-600">
                          {cardNumber}
                        </span>
                      </span>
                    )}
                    {author && (
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <span className="text-foreground-300" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className="min-w-0 max-w-[160px] truncate text-foreground-600"
                          title={author}
                        >
                          {author}
                        </span>
                      </span>
                    )}
                    {quantityLabel && (
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <span className="text-foreground-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="admin-numeric shrink-0 tabular-nums text-foreground-600">
                          数量 {quantityLabel}
                        </span>
                      </span>
                    )}
                    {/* 保管場所の列を畳む幅では、箱番・枝番をここに出す */}
                    {positionLabel && (
                      <span className="inline-flex min-w-0 items-center gap-1.5 lg:hidden">
                        <span className="text-foreground-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="admin-numeric shrink-0 tabular-nums text-foreground-500">
                          {positionLabel}
                        </span>
                      </span>
                    )}
                  </span>
                </span>

                <span className={`${COL_PRICE} admin-numeric`}>
                  {price ? (
                    <span className="whitespace-nowrap text-[12px] font-medium tabular-nums text-foreground-900">
                      {isSalePrice && (
                        <span className="mr-1 text-[10px] font-normal text-foreground-400">
                          販売
                        </span>
                      )}
                      {price}
                    </span>
                  ) : null}
                </span>

                <span className={`${COL_STORAGE} min-w-0`}>
                  {box && (
                    <span className="admin-numeric flex items-baseline gap-1 truncate text-[12px] tabular-nums">
                      <span className="font-medium text-foreground-800">{box}</span>
                      {branch && (
                        <>
                          <span
                            className="text-[11px] text-foreground-300"
                            aria-hidden="true"
                          >
                            /
                          </span>
                          <span className="text-foreground-500">{branch}</span>
                        </>
                      )}
                    </span>
                  )}
                </span>

                {/* 公開状態と在庫状態は別の意味を持つため、判定・データは統合せず
                    中黒で並べるだけにする（通常状態は強調しない）。 */}
                <span
                  className={`${COL_STATUS} min-w-0 whitespace-nowrap text-[11px] leading-none`}
                >
                  {publishLabel && (
                    <span
                      className={
                        isPublished ? "text-foreground-600" : "text-foreground-400"
                      }
                    >
                      {publishLabel}
                    </span>
                  )}
                  {publishLabel && inventoryLabel && (
                    <span className="mx-1 text-foreground-300" aria-hidden="true">
                      ·
                    </span>
                  )}
                  {inventoryLabel && (
                    <span className="text-foreground-500">{inventoryLabel}</span>
                  )}
                </span>
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}