import { type MouseEvent } from "react";
import { Link } from "react-router-dom";
import ProductThumbnail from "./ProductThumbnail";
import ProductInlineEditor from "./ProductInlineEditor";
import LedgerMatchCell from "./LedgerMatchCell";
import type { AdminProduct } from "../types";
import type { LedgerMatchStatus } from "../lib/ledgerMatch";
import { CATEGORY_LABELS, PUBLISH_STATUS_LABELS, INVENTORY_STATUS_LABELS, RECORD_STATUS_LABELS, SQUARE_LINK_LABELS } from "../types";
import { getProductDisplayTitle } from "../lib/productTitle";
import type { InlineEditDraft } from "../lib/inlineEdit";
import {
  ACTION_COLUMN_WIDTH,
  COL_CATEGORY,
  COL_IMAGE,
  COL_INVENTORY,
  COL_LEDGER,
  COL_NAME,
  COL_PRICE,
  COL_PUBLISH,
} from "./productTableColumns";

interface ProductRowProps {
  product: AdminProduct;
  // 仕入照合の状態（対象外・未取得は undefined＝「—」表示）。
  ledgerMatch?: LedgerMatchStatus;
  ledgerMatchLoading: boolean;
  isSelected: boolean;
  // Shift+クリックの範囲選択を親側で処理するため、shiftKey も渡す。
  onToggleSelect: (productId: string, options?: { shiftKey?: boolean }) => void;
  selectDisabled: boolean;
  // インライン編集（下書きのみ）。表示タイトルと販売予定価格をその場で編集する。
  canEdit: boolean;
  isEditing: boolean;
  draft: InlineEditDraft;
  saving: boolean;
  editError?: string;
  onStartEdit: (product: AdminProduct) => void;
  onCancelEdit: () => void;
  onDraftChange: (patch: Partial<InlineEditDraft>) => void;
  onSave: (product: AdminProduct) => void;
  // 商品詳細へ遷移する直前に、一覧の表示状態（検索・ページ・スクロール位置）を残すための通知。
  onNavigateToDetail?: () => void;
}

// 全ステータスバッジ共通の見た目（角丸6px・高さ22px・11px/500）。
// 寸法とドメイン色は index.css の .st-badge / .st-* に集約し、画面ごとに色を作らない。
const badgeBase = "st-badge";

// 行右端の操作アイコン（36px のクリック領域・角丸8px）。
// 寸法・枠線・ホバー・フォーカスは index.css の .bis-icon-btn に共通化する。
const actionIconBase = "bis-icon-btn";

// 色は「ドメイン」で固定する（index.css の .st-* を参照）。
// 公開状態 = 控えめな緑（公開中のみ）/ 在庫 = ニュートラル / 照合 = 緑・アンバー / 連携 = 緑。
// 状態の違いは塗りの強さ・枠線・アイコンで表し、色相は増やさない。
const statusStyles: Record<string, string> = {
  draft: "st-publish-off",
  published: "st-publish",
  hidden: "st-publish-off",
};

// 状態名だけでなくアイコンも添え、色に依存せず読み取れるようにする。
const statusIcons: Record<string, string> = {
  draft: "ri-pencil-line",
  published: "ri-check-line",
  hidden: "ri-eye-off-line",
};

const inventoryStyles: Record<string, string> = {
  in_stock: "st-inventory",
  reserved: "st-inventory-soft",
  sold: "st-inventory-off",
};

const inventoryIcons: Record<string, string> = {
  in_stock: "ri-checkbox-circle-line",
  reserved: "ri-time-line",
  sold: "ri-forbid-line",
};

// スニーカーのサイズが入力済みか判定する（null・空文字・0 は未入力扱い）
function hasSneakerSize(value: number | null | undefined): boolean {
  if (value == null) return false;
  const text = String(value).trim();
  return text !== "" && text !== "0";
}

// 一覧表示用のサイズ表記（例: 27.5cm）。未入力なら空文字を返す。
// GAS側のデータは「27.5cm」のように単位込みで入っていることがあるため、
// 末尾の単位を落としてから付け直す（cmcm の二重表記を防ぐ）。
function formatSneakerSize(value: number | null | undefined): string {
  if (!hasSneakerSize(value)) return "";
  const raw = String(value)
    .trim()
    .replace(/(cm|センチ|㎝)+$/i, "")
    .trim();
  if (raw === "" || raw === "0") return "";
  return `${raw}cm`;
}

function formatDate(value: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function ProductRow({
  product,
  ledgerMatch,
  ledgerMatchLoading,
  isSelected,
  onToggleSelect,
  selectDisabled,
  canEdit,
  isEditing,
  draft,
  saving,
  editError,
  onStartEdit,
  onCancelEdit,
  onDraftChange,
  onSave,
  onNavigateToDetail,
}: ProductRowProps) {
  const categoryLabel =
    CATEGORY_LABELS[product.category] ?? (product.category || "—");
  const statusLabel =
    PUBLISH_STATUS_LABELS[product.publish_status] ??
    (product.publish_status || "—");
  const statusClass =
    statusStyles[product.publish_status] ?? "st-publish-off";
  const inventoryLabel =
    INVENTORY_STATUS_LABELS[product.inventory_status] ??
    (product.inventory_status || "—");
  const inventoryClass =
    inventoryStyles[product.inventory_status] ?? "st-inventory-off";
  // 売却済みは既存の在庫状態（inventory_status = "sold"）だけで判定する。
  // 在庫数0や非公開・アーカイブは売却済みとして扱わない（新しい判定は作らない）。
  const isSold = product.inventory_status === "sold";
  // 価格が未設定の行は「情報が無い」ことが伝わるよう、グレー＋少し小さい文字で控えめに置く。
  const hasPrice = Boolean(
    product.planned_sale_price && product.planned_sale_price > 0
  );
  const priceText = hasPrice
    ? `¥${product.planned_sale_price!.toLocaleString("ja-JP")}`
    : "価格未設定";
  // 先頭の大きな商品タイトルはスニーカーだけ英語タイトル優先
  // （スニーカー: translated_title → product_name、それ以外: product_name → 「商品名なし」）。
  // デスクトップ・モバイルの両表示でこの値を使う。
  const name = getProductDisplayTitle(product);
  // 商品名が未入力の行は、グレーの「（商品名なし）」を並べず、控えめなグレー文字で置く
  const isNameMissing = name === "（商品名なし）";
  const displayName = isNameMissing ? "商品名未入力" : name;

  // 同じタブで商品詳細へ移動する時だけ、一覧の表示状態を残すよう依頼する。
  // 新しいタブで開く操作や修飾キー付きクリックでは、現在の一覧を離れないため何もしない。
  const handleNavigateToDetail = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented) return;
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    onNavigateToDetail?.();
  };

  // 編集中は行を残したまま、その直下にインライン編集フォームを展開する。
  // 行タップで詳細へ移動すると未保存の入力が失われるため、編集中だけ行リンクを無効化する
  // （それ以外の行クリック挙動・詳細遷移は従来どおり）。
  const handleRowLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (isEditing) {
      event.preventDefault();
      return;
    }
    handleNavigateToDetail(event);
  };

  const statusBadge = (
    <span className={`${badgeBase} ${statusClass}`}>
      <i
        className={`${
          statusIcons[product.publish_status] ?? "ri-subtract-line"
        } w-3 h-3 flex items-center justify-center text-xs`}
      ></i>
      {statusLabel}
    </span>
  );

  const inventoryBadge = (
    <span className={`${badgeBase} ${inventoryClass}`}>
      <i
        className={`${
          inventoryIcons[product.inventory_status] ?? "ri-subtract-line"
        } w-3 h-3 flex items-center justify-center text-xs`}
      ></i>
      {inventoryLabel}
    </span>
  );

  const recordStatusLabel =
    RECORD_STATUS_LABELS[product.record_status] ??
    (product.record_status || "—");
  // テスト商品バッジはデータ属性（is_test）ではあるが、テストモードの一覧では全行が
  // テスト商品になるため環境表示の重複になる。ダークテーマ時のみ一覧行では非表示にする
  // （CSS: .is-test-dark .product-row .st-test）。商品詳細では属性表示として残す。
  const testBadge = product.is_test ? (
    <span className={`${badgeBase} st-muted st-test`}>テスト商品</span>
  ) : null;
  const recordStatusBadge =
    product.record_status === "archived" ? (
      <span className={`${badgeBase} st-muted`}>{recordStatusLabel}</span>
    ) : null;

  // Square連携の有無（Variation/Item ID のどちらかが入っていれば連携済みとみなす）
  const isSquareLinked = Boolean(
    (product.square_variation_id || product.square_item_id || "")
      .toString()
      .trim()
  );
  // スニーカーだけサイズを表示する（未入力は公開できないため、そのことも一目で分かるようにする）
  const isSneaker = product.category === "sneaker";
  const sneakerSizeText = formatSneakerSize(product.sneaker_size);
  const hasSize = sneakerSizeText !== "";
  // 補助情報バッジ（サイズ）: ドメイン色（公開・在庫・照合・連携）は状態専用のため、
  // 補助情報は色を持たせず枠線のグレーで表示する。未設定は「注意」ではなく
  // 「まだ入力されていない」ことが分かる控えめなアイコンに留め、
  // 商品名・価格より目立たせない（アンバーなどの警告色は使わない）。
  const sneakerSizeBadge = isSneaker ? (
    <span
      className={`${badgeBase} st-muted`}
      title={hasSize ? undefined : "公開にはサイズの入力が必要です"}
    >
      <i
        className={`${
          hasSize ? "ri-ruler-2-line" : "ri-information-line"
        } w-3 h-3 flex items-center justify-center text-xs`}
      ></i>
      {hasSize ? `サイズ ${sneakerSizeText}` : "サイズ未設定"}
    </span>
  ) : null;

  // 連携ドメインのバッジ（Square）: 連携済み＝控えめな成功色 / 未連携＝静かなアウトライン。
  // 「未連携」を警告色にしないことで、アンバーは「要確認」だけに保つ。
  // ラベルとアイコンの2要素だけなので、販売チャネルが増えても同じ形で追加できる。
  const squareBadge = (
    <span
      className={`${badgeBase} ${isSquareLinked ? "st-link" : "st-link-soft"}`}
    >
      <i
        className={`${
          isSquareLinked ? "ri-link" : "ri-link-unlink"
        } w-3 h-3 flex items-center justify-center text-xs`}
      ></i>
      {isSquareLinked
        ? SQUARE_LINK_LABELS.linked
        : SQUARE_LINK_LABELS.unlinked}
    </span>
  );

  // ブランドは補助情報の12pxグレー文字。未設定なら要素自体を出さず、空行を作らない。
  const brandText = (product.brand ?? "").toString().trim();
  const hasBrand = brandText !== "";

  // 商品の状態（コンディション）。独立した列ではなくメタ情報行に出すので、
  // 未設定のときは「—」ではなく何も表示しない。
  const conditionText = (product.condition ?? "").toString().trim();

  // 数量管理商品（stock_quantity が NULL でない商品）だけ数量を表示する。
  // 従来の1点もの商品は数量の項目自体を持たないため、表示は変わらない。
  const stockQuantity =
    product.stock_quantity == null ? null : product.stock_quantity;
  const stockBadge =
    stockQuantity == null ? null : (
      <span className={`${badgeBase} st-muted`}>
        <i className="ri-archive-2-line w-3 h-3 flex items-center justify-center text-xs"></i>
        数量 {stockQuantity.toLocaleString("ja-JP")}
      </span>
    );

  // ギャラリー（展示ページ）に掲載している商品の目印。
  // 列は増やさず、補助情報のバッジ段に小さく添える。
  const galleryBadge = product.gallery_featured === true ? (
    <span
      className={`${badgeBase} st-muted`}
      title="Curry Kicks のギャラリー（展示ページ）に展示しています"
    >
      <i className="ri-image-line w-3 h-3 flex items-center justify-center text-xs"></i>
      ギャラリー
    </span>
  ) : null;

  // 商品名の下に置く補助情報バッジ（サイズ・数量・Square連携・アーカイブ状態）。
  // すべて無い場合はバッジ行そのものを描画しない。
  const hasBadges = Boolean(
    testBadge ||
      sneakerSizeBadge ||
      stockBadge ||
      squareBadge ||
      recordStatusBadge ||
      galleryBadge
  );

  // 一覧行の編集（インライン編集）を開くボタン。
  // 権限は従来どおり canEdit（下書き かつ 一括処理中でない）に従う。
  const editButton = canEdit ? (
    <button
      type="button"
      onClick={() => onStartEdit(product)}
      disabled={selectDisabled}
      aria-label={`${name} を編集`}
      aria-expanded={isEditing}
      title="商品を編集"
      className={actionIconBase}
    >
      <i className="ri-edit-line"></i>
    </button>
  ) : null;

  // 商品詳細を新しいタブで開くボタン（同じ詳細画面を別タブ表示）。
  // 現在のタブは一覧のまま維持したいときに使う。
  const openInNewTabButton = (
    <Link
      to={`/products/${product.product_id}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${name} の商品詳細を新しいタブで開く`}
      title="商品詳細を新しいタブで開く"
      className={actionIconBase}
    >
      <i className="ri-external-link-line"></i>
    </Link>
  );

  return (
    <div
      className={`border-b border-background-200 last:border-b-0 ${
        isEditing ? "bg-white" : ""
      }`}
    >
      {/* 行の4状態（通常・ホバー・選択・選択ホバー）は .product-row 側で管理する。
          選択中でも背景はニュートラルなグレーにとどめ、選択の判別はチェックボックスの深緑で行う。
          編集中の行は薄いニュートラル（#F8FAFC 相当）で強調し、編集フォームとつなげる。 */}
      <div
        className={`product-row group/row flex items-stretch ${
          isSelected ? "is-selected" : ""
        } ${isEditing ? "is-editing" : ""} ${isSold ? "is-sold" : ""}`}
      >
        {/* チェックボックスは Link の外に配置し、操作時に詳細へ遷移しないようにする */}
        <div className="flex w-11 shrink-0 items-center justify-center">
          <label className="product-checkbox">
            <input
              type="checkbox"
              checked={isSelected}
              disabled={selectDisabled}
              // Shift+クリックは click 側で受け取り、既定の切り替え（change）は止める。
              onClick={(event) => {
                if (!event.shiftKey) return;
                event.preventDefault();
                onToggleSelect(product.product_id, { shiftKey: true });
              }}
              onChange={() => onToggleSelect(product.product_id)}
              aria-label={`${name} を選択`}
            />
            <span className="product-checkbox-box" aria-hidden="true">
              <i className="ri-check-line"></i>
            </span>
          </label>
        </div>

        <Link
          to={`/products/${product.product_id}`}
          onClick={handleRowLinkClick}
          className="block min-w-0 flex-1 cursor-pointer rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-400"
        >
          {/* デスクトップ（一覧表）
              情報密度を優先し、画像64px・上下余白12pxの行（標準90px前後）に揃える。
              商品名の下に、補助情報（ブランド・商品ID・商品の状態・登録日時）の1行、
              その下に連携・サイズのバッジ段を置く。視線は「画像 → 商品名 → 価格」の順に流れる。 */}
          <div className="hidden items-center gap-3.5 px-4 py-3 lg:flex lg:min-h-[80px]">
            {/* 画像列はヘッダーの「画像」ラベルと同じ幅（64px）に固定する */}
            <span className={`flex items-center ${COL_IMAGE}`}>
              <ProductThumbnail
                src={product.main_image_display_url}
                alt={name}
                size="lg"
              />
            </span>
            {/* 商品情報列は最小320pxを確保しつつ、余剰幅を最も多く受け取る。
                ただし他列にも比率で余剰幅を配分するため、右側の状態列が
                端に寄って詰まることはない（列幅は productTableColumns に集約）。 */}
            <div className={`${COL_NAME} min-w-0`}>
              {/* 商品名は一覧の主役（14px / 600 / 行間1.4）。最大2行で末尾を省略し、
                  全文は title（ツールチップ）と商品詳細で確認できる。
                  商品名未入力は「情報待ちの下書き」でありエラーではないため、
                  色を一段淡く・ウェイトを1段落として（500）控えめに置く
                  （ライトでも薄くなりすぎないよう 500 番台の色に留める）。 */}
              <p
                title={displayName}
                className={`admin-title line-clamp-2 text-[14px] leading-[1.4] ${
                  isNameMissing
                    ? "font-medium text-foreground-500"
                    : "font-semibold text-foreground-950"
                }`}
              >
                {displayName}
              </p>
              {/* 補助情報（ブランド・商品ID・商品の状態・登録日時）はコンパクトな1行にまとめ、
                  横幅が足りないときだけ自然に折り返す。12px を保ち、ID・日時は一段淡くして
                  商品名との優先順位を明確にする。区切り記号は増やさず、余白（12px）で区切る。 */}
              <div className="admin-meta mt-0.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-foreground-500">
                {hasBrand && (
                  // ブランド名は補助情報として通常の文字組みで置く
                  // （全大文字＋広い字間の装飾は使わない）。
                  <span className="max-w-[160px] shrink-0 truncate text-foreground-600">
                    {brandText}
                  </span>
                )}
                <span className="admin-numeric shrink-0 whitespace-nowrap">
                  {product.product_id}
                </span>
                {conditionText && (
                  <span className="min-w-0 max-w-[160px] truncate text-foreground-600">
                    {conditionText}
                  </span>
                )}
                <span className="admin-numeric shrink-0 whitespace-nowrap">
                  {formatDate(product.created_at)}
                </span>
              </div>
              {/* 連携情報・サイズは補助情報の下の段に置く。
                  バッジの寸法（高さ22px・角丸6px）は .st-badge に共通化されており、
                  色も増やさず既存のドメイン色だけを使う。 */}
              {hasBadges && (
                <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  {/* 並び順は全画面で統一: 公開 → 在庫 → 照合 → 連携 → 補助情報 */}
                  {squareBadge}
                  {testBadge}
                  {recordStatusBadge}
                  {galleryBadge}
                  {stockBadge}
                  {sneakerSizeBadge}
                </div>
              )}
            </div>
            <span className={`${COL_CATEGORY} truncate text-xs text-foreground-500`}>
              {categoryLabel}
            </span>
            {/* 価格未設定は「¥0」ではなく補助テキストとして淡く置く。
                入力済みの価格（15px / 700）との差で、価格の有無が一目で分かる。 */}
            <span
              className={`admin-numeric ${COL_PRICE} whitespace-nowrap text-right ${
                hasPrice
                  ? "text-[15px] font-semibold text-foreground-950"
                  : "text-[12px] font-normal text-foreground-400"
              }`}
            >
              {priceText}
            </span>
            <span className={`flex ${COL_PUBLISH} overflow-hidden`}>
              {statusBadge}
            </span>
            <span className={`flex ${COL_INVENTORY} overflow-hidden`}>
              {inventoryBadge}
            </span>
            {/* 仕入照合: 紐付け先の仕入書類が照合済みかどうか（一覧表示用） */}
            <span className={`flex ${COL_LEDGER} overflow-hidden`}>
              <LedgerMatchCell
                status={ledgerMatch}
                loading={ledgerMatchLoading}
              />
            </span>
          </div>

          {/* モバイル（上段: 画像・商品名・商品ID・状態 / 下段: カテゴリ・販売予定価格）。
              カードの情報部分だけがリンクで、チェックボックスは行の外側にあり誤操作しない。 */}
          <div className="px-3 py-2.5 lg:hidden">
            <div className="flex items-start gap-3">
              <ProductThumbnail
                src={product.main_image_display_url}
                alt={name}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <p
                  title={displayName}
                  className={`admin-title line-clamp-2 text-[13.5px] leading-[1.4] ${
                    isNameMissing
                      ? "font-medium text-foreground-500"
                      : "font-semibold text-foreground-950"
                  }`}
                >
                  {displayName}
                </p>
                <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] leading-[1.5] text-foreground-500">
                  {hasBrand && (
                    <span className="max-w-[140px] truncate text-foreground-600">
                      {brandText}
                    </span>
                  )}
                  <span className="admin-numeric whitespace-nowrap">
                    {product.product_id}
                  </span>
                  <span className="admin-numeric whitespace-nowrap text-foreground-400">
                    {formatDate(product.created_at)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {/* 並び順は全画面で統一: 公開 → 在庫 → 照合 → 連携 → 補助情報 */}
                  {statusBadge}
                  {inventoryBadge}
                  <LedgerMatchCell
                    status={ledgerMatch}
                    loading={ledgerMatchLoading}
                  />
                  {squareBadge}
                  {testBadge}
                  {recordStatusBadge}
                  {galleryBadge}
                  {stockBadge}
                  {sneakerSizeBadge}
                </div>
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="admin-meta truncate text-foreground-500">
                {categoryLabel}
              </span>
              <span
                className={`admin-numeric whitespace-nowrap ${
                  hasPrice
                    ? "text-[14px] font-semibold text-foreground-950"
                    : "text-[11.5px] font-normal text-foreground-400"
                }`}
              >
                {priceText}
              </span>
            </div>
          </div>
        </Link>

        {/* 右端の操作列（Link の外に置き、行クリック＝詳細／編集ボタン＝編集で競合させない）。
            デスクトップは「詳細」「別タブ」「編集」の3スロット固定幅（128px）。編集不可の行も空スロットを確保し、
            アイコンの左右位置が行ごとにずれないようにする。
            編集中は詳細系の操作を出さず、フォームへ視線を集める（列幅は維持して桁を揃える）。 */}
        <div
          className={`hidden ${ACTION_COLUMN_WIDTH} shrink-0 items-center justify-end gap-1 pr-2 lg:flex`}
        >
          {!isEditing && (
            <>
              <Link
                to={`/products/${product.product_id}`}
                onClick={handleNavigateToDetail}
                aria-label={`${name} の商品詳細を表示`}
                title="商品詳細を表示"
                className={actionIconBase}
              >
                <i className="ri-arrow-right-line"></i>
              </Link>
              {openInNewTabButton}
              {editButton ?? (
                <span className="h-9 w-9 shrink-0" aria-hidden="true"></span>
              )}
            </>
          )}
        </div>

        {/* モバイルの操作列（行タップ＝詳細のため、編集のみ表示する）。 */}
        <div className="flex w-12 shrink-0 items-center justify-center lg:hidden">
          {!isEditing && editButton}
        </div>
      </div>

      {/* 編集フォームは編集対象の行の直下に展開し、行とフォームをヘアライン1本でつなぐ */}
      {isEditing && (
        <ProductInlineEditor
          product={product}
          draft={draft}
          saving={saving}
          error={editError}
          onChange={onDraftChange}
          onSave={() => onSave(product)}
          onCancel={onCancelEdit}
        />
      )}

      {/* 保存失敗などの理由は、編集を閉じた後も該当行に表示し続ける */}
      {!isEditing && editError && (
        <p className="flex items-start gap-1.5 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
          <i className="ri-error-warning-line mt-0.5 w-3.5 h-3.5 flex items-center justify-center shrink-0"></i>
          <span className="min-w-0 flex-1">{editError}</span>
        </p>
      )}
    </div>
  );
}