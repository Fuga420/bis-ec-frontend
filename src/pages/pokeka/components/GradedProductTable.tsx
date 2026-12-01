import type { RefObject } from "react";
import { Link } from "react-router-dom";
import ProductThumbnail from "@/pages/products/components/ProductThumbnail";
import {
  INVENTORY_STATUS_LABELS,
  PUBLISH_STATUS_LABELS,
  type AdminProduct,
} from "@/pages/products/types";
import {
  formatGradeLabel,
  readGradeInfo,
  type PokecaGradeInfo,
} from "@/pages/pokeka/lib/gradeClassification";
import {
  resolveReferencePriceWithSource,
  type PokecaLightInfoMap,
} from "@/pages/pokeka/lib/rawStorage";
import type { GalleryFeaturedToggleState } from "@/pages/pokeka/hooks/useGalleryFeaturedToggle";
import GalleryFeaturedToggle from "./GalleryFeaturedToggle";

// 列幅は「商品情報（可変）」以外を固定し、長い商品名でも隣の列に重ならないようにする。
const COL_GRADE = "w-[128px] shrink-0";
const COL_PRICE = "w-[100px] shrink-0 text-right";
const COL_STATUS = "w-[96px] shrink-0";
// 行内のギャラリー掲載スイッチ用の列。リンクの外側に置く。
const COL_GALLERY = "w-[104px] shrink-0";
const HEAD_TEXT = "text-[11px] font-medium text-foreground-500";

interface GradedProductTableProps {
  products: AdminProduct[];
  infoMap: PokecaLightInfoMap;
  selectedIds: Set<string>;
  allSelected: boolean;
  partlySelected: boolean;
  disabled?: boolean;
  /** 商品詳細へ渡す遷移元（パンくずと戻り先の復元に使う） */
  detailLinkState?: unknown;
  /** 行内のギャラリー掲載スイッチ（状態と保存） */
  gallery: GalleryFeaturedToggleState;
  onToggle: (productId: string) => void;
  onToggleAll: () => void;
  selectAllRef: RefObject<HTMLInputElement | null>;
}

function formatPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "";
  return value.toLocaleString("ja-JP");
}

/**
 * 鑑定機関バッジの配色。機関ごとに配色を変え、一覧で見分けられるようにする。
 * PSA = ゴールド系、VSS = サンド（テラコッタ）系、それ以外は色を持たない枠線。
 * 淡い面と濃い文字の組み合わせで、どれも商品名や価格より目立たない強さに保つ。
 */
function graderBadgeClass(grader: string): string {
  const key = grader.trim().toUpperCase();
  if (key.includes("PSA")) return "bg-accent-100 text-accent-900";
  if (key.includes("VSS")) return "bg-secondary-100 text-secondary-900";
  return "border border-background-200 bg-background-50 text-foreground-600";
}

/** 鑑定機関・グレード値のバッジ。authenticated はグレード値の代わりに「鑑定済み」。 */
function GradeBadge({ info }: { info: PokecaGradeInfo | null }) {
  if (!info) return null;
  const label = formatGradeLabel(info);
  if (!label) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1">
      {info.grader && (
        <span
          className={`inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-[11px] font-semibold leading-none ${graderBadgeClass(
            info.grader
          )}`}
        >
          {info.grader}
        </span>
      )}
      <span className="admin-numeric min-w-0 truncate text-[12px] font-medium leading-none text-foreground-900">
        {info.grade || "鑑定済み"}
      </span>
    </span>
  );
}

/**
 * 「グレードあり」タブの一覧。
 * 基本項目（画像・商品名・価格・公開状態・在庫状態）はグレードなし側の一覧と揃え、
 * それに鑑定機関・グレード値（graded のみ）・認証番号を加える。
 * 行クリックで既存の商品詳細（/products/:id）へ移動する。
 *
 * 価格が未設定の鑑定品も多いため、価格の有無では絞り込まない（空欄のまま表示する）。
 *
 * ギャラリー掲載（gallery_featured）は行の中でその場で切り替えられるようにする。
 * スイッチは行全体のリンクの外側に置き、切り替えても詳細へ遷移しないようにする。
 */
export default function GradedProductTable({
  products,
  infoMap,
  selectedIds,
  allSelected,
  partlySelected,
  disabled = false,
  detailLinkState,
  gallery,
  onToggle,
  onToggleAll,
  selectAllRef,
}: GradedProductTableProps) {
  return (
    <div className="ui-card w-full overflow-hidden rounded-lg">
      <div className="product-table-head flex items-center border-b border-background-200 bg-white py-2">
        <div className="w-10 shrink-0 pl-1">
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
              <i
                className={
                  partlySelected ? "ri-subtract-line" : "ri-check-line"
                }
              ></i>
            </span>
          </label>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-3 px-2">
          <span className="w-10 shrink-0" aria-hidden="true"></span>
          <span className={`min-w-0 flex-1 ${HEAD_TEXT}`}>商品情報</span>
          <span className={`${COL_GRADE} ${HEAD_TEXT}`}>鑑定</span>
          <span className={`${COL_PRICE} ${HEAD_TEXT}`}>参考価格</span>
          <span className={`${COL_STATUS} hidden md:block ${HEAD_TEXT}`}>
            状態
          </span>
          <span className={`${COL_GALLERY} hidden md:block ${HEAD_TEXT}`}>
            ギャラリー
          </span>
        </div>
      </div>

      {products.map((product) => {
        const selected = selectedIds.has(product.product_id);
        const info = infoMap.get(product.product_id);
        const gradeInfo = readGradeInfo(product);
        const cardNumber = product.pokemon_card?.card_number?.trim() ?? "";
        const certification = gradeInfo?.certificationNumber ?? "";
        const priceInfo = resolveReferencePriceWithSource(product, info);
        const price = formatPrice(priceInfo.value);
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
        const name = product.product_name || "（商品名なし）";
        const isSold = product.inventory_status === "sold";
        // ギャラリー掲載は公開状態・価格と独立。行内スイッチだけで切り替える。
        const galleryOn = gallery.isOn(product);
        const galleryToggle = (
          <GalleryFeaturedToggle
            checked={galleryOn}
            disabled={disabled}
            saving={gallery.isSaving(product.product_id)}
            errorMessage={gallery.getError(product.product_id)}
            productName={name}
            onToggle={() => gallery.toggle(product)}
          />
        );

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

              <div className="min-w-0 flex-1">
                <Link
                  to={`/products/${product.product_id}`}
                  state={detailLinkState}
                  className="block min-w-0 cursor-pointer px-2 pb-1.5 pt-2.5 transition-colors hover:bg-background-50"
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
                      </div>
                      <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                        <GradeBadge info={gradeInfo} />
                        {certification && (
                          <span className="admin-numeric min-w-0 truncate text-[11px] leading-none tabular-nums text-foreground-500">
                            {certification}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-end gap-2">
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
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2 pb-2.5">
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
                  {galleryToggle}
                </div>
              </div>
            </div>

            {/* PC・タブレット: 行表示 */}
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
                  </span>
                </span>

                <span className={`${COL_GRADE} min-w-0`}>
                  <span className="flex flex-col gap-1">
                    <GradeBadge info={gradeInfo} />
                    {certification && (
                      <span
                        className="admin-numeric truncate text-[11px] leading-none tabular-nums text-foreground-500"
                        title={`認証番号 ${certification}`}
                      >
                        {certification}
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

                <span
                  className={`${COL_STATUS} hidden min-w-0 whitespace-nowrap text-[11px] leading-none md:block`}
                >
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
              </Link>

              <div
                className={`${COL_GALLERY} flex shrink-0 items-center px-2`}
              >
                {galleryToggle}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}