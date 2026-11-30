import { Link } from "react-router-dom";
import ProductThumbnail from "@/pages/products/components/ProductThumbnail";
import { getProductDisplayTitle } from "@/pages/products/lib/productTitle";
import {
  INVENTORY_STATUS_LABELS,
  PUBLISH_STATUS_LABELS,
  type AdminProduct,
} from "@/pages/products/types";
import { formatSneakerSize } from "@/pages/sneakers/lib/size";
import { SNEAKER_COL } from "./sneakerTableColumns";

interface SneakersProductRowProps {
  product: AdminProduct;
  // 商品詳細へ渡す遷移元（検索・絞り込み・並び順・ページを戻したときに復元する）
  detailLinkState: unknown;
  // サイズ列を表示するか（実データがあるページだけ列を出す）
  showSize: boolean;
  // 複数選択（商品一覧と同じチェックボックス）。未指定なら選択列を出さない。
  isSelected?: boolean;
  selectDisabled?: boolean;
  onToggleSelect?: (productId: string) => void;
}

function formatPrice(price: number | null | undefined): string {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    return "";
  }
  return `¥${price.toLocaleString("ja-JP")}`;
}

// ブランド名が商品名に含まれているかを判定するための正規化（空白・大文字小文字の差を無視）。
function normalizeForCompare(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}

/**
 * 仕入価格（商品マスタの手入力値 purchase_price）の表示用フォーマット。
 *
 * - null / undefined / 空文字 / 数値でない → null（呼び出し側で「未設定」と表示）
 * - 0 は「実際の0円」として有効な値なのでそのまま ¥0 と表示する（未設定と区別する）
 */
function formatPurchasePrice(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  return `¥${num.toLocaleString("ja-JP")}`;
}

/**
 * Sneakersページの1行。行全体が既存の商品詳細（/products/:id）へのリンク。
 *
 * 表示の優先順位は「画像 > 商品名 > 商品ID > ブランド > サイズ > 仕入価格 > 販売価格 > 在庫状態 > 公開状態」。
 * 実データが無い項目は空欄のままにし、存在しない項目の列は作らない。
 * サイズは保存値をそのまま表示し、単位の付与や換算は行わない。
 *
 * スマートフォン（767px以下）では、上段（画像・商品名・ID・状態）と
 * 下段（仕入価格・販売価格）に分けたカード表示に切り替える。
 * PCでは従来のテーブル行のまま（同じ1件を2つの表示で使うだけで、取得は共通）。
 */
export default function SneakersProductRow({
  product,
  detailLinkState,
  showSize,
  isSelected = false,
  selectDisabled = false,
  onToggleSelect,
}: SneakersProductRowProps) {
  const name = getProductDisplayTitle(product);
  const brand = (product.brand ?? "").toString().trim();
  // 商品名にブランド名が含まれる場合は、同じ情報を繰り返さない。
  const showBrand =
    brand !== "" && !normalizeForCompare(name).includes(normalizeForCompare(brand));
  const sizeText = formatSneakerSize(product.sneaker_size);
  const priceText = formatPrice(product.planned_sale_price);
  const publishLabel = PUBLISH_STATUS_LABELS[product.publish_status] ?? "";
  const inventoryLabel = INVENTORY_STATUS_LABELS[product.inventory_status] ?? "";
  const purchasePriceText = formatPurchasePrice(product.purchase_price);
  // 売却済みは既存の在庫状態（inventory_status = "sold"）だけで判定する
  // （在庫数0・非公開・アーカイブは売却済み扱いにしない）。
  const isSold = product.inventory_status === "sold";
  // スマホカードの状態表示（公開状態・在庫状態を1行に並べるだけ。判定は既存値のまま）
  const statusText = [publishLabel, inventoryLabel].filter(Boolean).join("・");

  return (
    <div
      className={`border-b border-background-200 last:border-b-0 ${
        isSold ? "row-sold" : ""
      }`}
    >
      <div className="flex items-stretch">
        {/* チェックボックスは行のリンク外に置き、選択操作で詳細へ遷移しないようにする */}
        {onToggleSelect && (
          <div className="flex w-9 shrink-0 items-start justify-center pt-2.5 md:items-center md:pt-0">
            <label className="product-checkbox">
              <input
                type="checkbox"
                checked={isSelected}
                disabled={selectDisabled}
                onChange={() => onToggleSelect(product.product_id)}
                aria-label={`${name} を選択`}
              />
              <span className="product-checkbox-box" aria-hidden="true">
                <i className="ri-check-line"></i>
              </span>
            </label>
          </div>
        )}
        <div className="min-w-0 flex-1">
      {/* スマートフォン: カード表示 */}
      <Link
        to={`/products/${product.product_id}`}
        state={detailLinkState}
        className="block cursor-pointer px-3 py-2.5 transition-colors hover:bg-background-50 focus:outline-none focus-visible:bg-background-50 md:hidden"
      >
        <div className="flex items-start gap-3">
          <ProductThumbnail
            src={product.main_image_display_url}
            alt={name}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <p
              title={name}
              className="line-clamp-2 text-[13.5px] font-semibold leading-[1.4] text-foreground-950"
            >
              {name}
            </p>
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] leading-[1.5] text-foreground-500">
              {showBrand && (
                <span className="max-w-[140px] truncate text-foreground-600">
                  {brand}
                </span>
              )}
              <span className="admin-numeric whitespace-nowrap">
                {product.product_id}
              </span>
              {sizeText !== "" && (
                <span className="whitespace-nowrap tabular-nums">
                  {sizeText}
                </span>
              )}
            </div>
            {statusText && (
              <p className="mt-0.5 truncate text-[11.5px] leading-[1.5] text-foreground-500">
                {statusText}
              </p>
            )}
          </div>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-[11.5px] text-foreground-500">
            仕入{" "}
            <span
              className={`admin-numeric tabular-nums ${
                purchasePriceText !== null
                  ? "text-foreground-700"
                  : "text-foreground-400"
              }`}
            >
              {purchasePriceText !== null ? purchasePriceText : "未設定"}
            </span>
          </span>
          <span
            className={`admin-numeric whitespace-nowrap ${
              priceText !== ""
                ? "text-[14px] font-semibold text-foreground-950"
                : "text-[11.5px] font-normal text-foreground-400"
            }`}
          >
            {priceText !== "" ? priceText : "価格未設定"}
          </span>
        </div>
      </Link>

      {/* PC・タブレット: 従来のテーブル行 */}
      <Link
        to={`/products/${product.product_id}`}
        state={detailLinkState}
        className="hidden cursor-pointer items-center gap-3 px-3 py-2 transition-colors hover:bg-background-50 focus:outline-none focus-visible:bg-background-50 md:flex"
      >
        <ProductThumbnail
          src={product.main_image_display_url}
          alt={name}
          size="xs"
        />

        {/* 商品名を主役に、商品ID・ブランド・サイズを補助情報として1行にまとめる */}
        <div className="min-w-0 flex-1">
          <p
            title={name}
            className="truncate text-[13.5px] font-semibold leading-[1.35] text-foreground-950"
          >
            {name}
          </p>
          <div className="mt-0.5 flex min-w-0 items-center gap-2 overflow-hidden text-[11.5px] leading-[1.5] text-foreground-500">
            {showBrand && (
              <span className="min-w-0 max-w-[200px] truncate text-foreground-600">
                {brand}
              </span>
            )}
            <span className="shrink-0 tabular-nums text-foreground-400">
              {product.product_id}
            </span>
          </div>
        </div>

        {showSize && (
          <span
            className={`hidden text-right text-[12px] tabular-nums md:block ${
              sizeText !== ""
                ? "text-foreground-700"
                : "text-[11px] text-foreground-300"
            } ${SNEAKER_COL.size}`}
          >
            {sizeText}
          </span>
        )}

        {/* 仕入価格（商品マスタの手入力値）。販売価格と比較しやすいよう右揃え・同じ文字サイズにする */}
        <span
          className={`hidden whitespace-nowrap text-right text-[13.5px] tabular-nums md:block ${SNEAKER_COL.purchase} ${
            purchasePriceText !== null
              ? "text-foreground-700"
              : "text-[11.5px] text-foreground-300"
          }`}
        >
          {purchasePriceText !== null ? purchasePriceText : "未設定"}
        </span>

        {/* 価格は常に表示 */}
        <div className={`text-right ${SNEAKER_COL.price}`}>
          <span
            className={
              priceText !== ""
                ? "text-[13.5px] font-semibold tabular-nums text-foreground-950"
                : "text-[11.5px] text-foreground-300"
            }
          >
            {priceText !== "" ? priceText : "価格未設定"}
          </span>
        </div>

        <span
          className={`hidden truncate text-right text-[12px] text-foreground-500 lg:block ${SNEAKER_COL.publish}`}
        >
          {publishLabel}
        </span>

        <span
          className={`hidden truncate text-right text-[12px] text-foreground-600 sm:block ${SNEAKER_COL.inventory}`}
        >
          {inventoryLabel}
        </span>
      </Link>
        </div>
      </div>
    </div>
  );
}