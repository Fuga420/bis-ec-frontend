import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { GOOGLE_SHEETS_WEBHOOK_URL } from "@/config/googleSheets";
import {
  canUseCloudRunDraftUpdate,
  fetchProductsReadApi,
  markDraftProductSyncedInSession,
  syncProductToReadDb,
  updateDraftInventoryStatusViaApi,
  updateDraftProductViaApi,
  updateDraftRecordStatusViaApi,
  updateProductImagesViaApi,
} from "@/config/productsApi";
import type {
  AdminProduct,
  AdminProductDetail,
  AdminProductDetailResponse,
  AdminProductImage,
  AdminProductListResponse,
  ProductImagesUpdateResponse,
  PublishStatusUpdateResponse,
  ProductUpdateResponse,
  InventoryStatusUpdateResponse,
  RecordStatusUpdateResponse,
  DeleteProductResponse,
  SquarePaymentLinkResponse,
  SquareProductionDetailsSyncResponse,
} from "../types";
import { CATEGORY_LABELS, PUBLISH_STATUS_LABELS } from "../types";
import { peekProductListReturnPending } from "../lib/listViewState";
import {
  buildProductOriginTrail,
  readProductOrigin,
} from "@/lib/productOrigin";
import { useOperatingMode } from "@/context/OperatingModeProvider";
import AdminShell from "@/components/feature/AdminShell";
import {
  extractAiDraftPrice,
  getAiProductDraft,
} from "@/pages/register/lib/aiProduct";
import {
  MAX_AI_ANALYSIS_IMAGES,
  saveProductAiSelectedImages,
} from "@/pages/products/lib/aiBatch";
import EditForm from "./components/EditForm";
import ProductDetailSkeleton from "./components/ProductDetailSkeleton";
import ImageEditor, { type ImageSavePayload } from "./components/ImageEditor";
import ImageLightbox from "./components/ImageLightbox";
import SalesChannelsPanel from "./components/SalesChannelsPanel";
import ProductDocumentSection, {
  hasAttachedDocument,
} from "./components/ProductDocumentSection";
import ProductLedgerSection, {
  type AutoLinkNotice,
} from "./components/ProductLedgerSection";
import { autoLinkProductByItemNumber } from "@/pages/documents/lib/productAutoLink";
import { useProductCostDetail } from "./hooks/useProductCostDetail";
import { deriveProductCost } from "./lib/productCost";
import ProductDetailNav from "./components/ProductDetailNav";
import ProductProfilePanel from "./components/ProductProfilePanel";
import ProductDescriptionSection from "./components/ProductDescriptionSection";
import ProductDetailTabs, {
  type ProductDetailTabKey,
} from "./components/ProductDetailTabs";
import SalesManagementPanel from "./components/SalesManagementPanel";
import StockQuantityPanel from "./components/StockQuantityPanel";
import ProductDangerDialogs from "./components/ProductDangerDialogs";
import SaveStatusMessage from "@/components/base/SaveStatusMessage";
import BisImagePlaceholder from "@/components/base/BisImagePlaceholder";

type LoadState = "loading" | "success" | "error";
type SaveState = "idle" | "saving";

const INVENTORY_STATUS_LABELS: Record<string, string> = {
  in_stock: "在庫あり",
  reserved: "取り置き / 商談中",
  sold: "売却済み",
};

// 一覧API（mode=admin）の商品情報から、詳細画面表示に必要な最小限の情報を組み立てる。
// 詳細API（mode=admin&product_id=...）が取得できない商品でも、
// 一覧APIに情報があれば商品名・価格などの取得できた情報を表示するためのフォールバック。
// 詳細APIにしか無い項目（説明・備考・カテゴリ固有項目・AI下書き等）は空のまま返す。
function mapListProductToDetail(product: AdminProduct): AdminProductDetail {
  const images: AdminProductImage[] = product.main_image_display_url
    ? [{ file_id: "", display_url: product.main_image_display_url }]
    : [];
  return {
    product_id: product.product_id,
    category: product.category ?? "",
    brand: product.brand ?? "",
    product_name: product.product_name ?? "",
    series_name: product.series_name ?? "",
    condition: product.condition ?? "",
    purchase_price: product.purchase_price ?? null,
    planned_sale_price: product.planned_sale_price ?? 0,
    storage_location: product.storage_location ?? "",
    stock_quantity: product.stock_quantity ?? null,
    sneaker_sku: product.sneaker_sku ?? "",
    sneaker_size: product.sneaker_size ?? null,
    publish_status: product.publish_status ?? "draft",
    inventory_status: product.inventory_status ?? "",
    record_status: product.record_status ?? "active",
    square_item_id: product.square_item_id ?? "",
    square_variation_id: product.square_variation_id ?? "",
    square_payment_link_id: product.square_payment_link_id ?? "",
    square_checkout_url: product.square_checkout_url ?? "",
    is_test: Boolean(product.is_test),
    images,
  };
}

// スニーカーのサイズが入力済みか判定する（未入力・0 は未入力扱い）
function hasSneakerSize(value: number | null | undefined): boolean {
  if (value == null) return false;
  const text = String(value).trim();
  return text !== "" && text !== "0";
}

/**
 * 商品詳細からAI解析用画像の選択（Driveのfile_id）を読む。
 * 商品詳細APIは selected_image_ids / ai_selected_image_ids のどちらかで返すため、
 * 両方を確認する。どちらも存在しない場合は null（保存結果を検証できない）。
 */
function readAiSelectedImageIds(
  product: AdminProductDetail
): string[] | null {
  const source = product as unknown as Record<string, unknown>;
  const hasSelected = Object.prototype.hasOwnProperty.call(
    source,
    "selected_image_ids"
  );
  const hasAiSelected = Object.prototype.hasOwnProperty.call(
    source,
    "ai_selected_image_ids"
  );
  if (!hasSelected && !hasAiSelected) return null;
  const raw = hasSelected ? source.selected_image_ids : source.ai_selected_image_ids;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => (v == null ? "" : String(v).trim()))
    .filter(Boolean);
}

// バックエンドが返す安全なエラー情報を表示用に整形する（秘密値は含まない）
function extractBackendError(
  data: { error?: string; message?: string; error_code?: string } | null,
  fallback: string
): string {
  if (!data) return fallback;
  const message = (data.message ?? data.error ?? "").toString().trim();
  const code = (data.error_code ?? "").toString().trim();
  if (message && code) return `${message}（コード: ${code}）`;
  if (message) return message;
  return fallback;
}

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Failed to read file"));
        return;
      }
      const base64 = result.split(",")[1] ?? "";
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const { isTestMode } = useOperatingMode();

  // 一覧から遷移してきた場合は、戻り先を遷移元と同じタブ（通常／アーカイブ済み）に揃える。
  // 直接アクセス（一覧を経由していない）の場合は既存どおり通常一覧に戻る。
  const [listPath] = useState(() =>
    peekProductListReturnPending(true, isTestMode)
      ? "/products?record_status=archived"
      : "/products"
  );

  // 実際にどこから開いたか（既存ルーティングの state）。
  // ポケカページから開いた場合だけ、その階層（Pokémon Card > ストレージ > 旧裏 など）を使う。
  // 直接アクセスや、遷移元が読み取れない state の場合は null になり、既存の表示にフォールバックする。
  // 商品のカテゴリから遷移元を推測することはしない。
  const origin = useMemo(() => readProductOrigin(location.state), [location.state]);
  const originTrail = useMemo(() => buildProductOriginTrail(origin), [origin]);
  // パンくずの親階層・「一覧へ戻る」の戻り先（絞り込み条件とページ番号は遷移元のURLで再現する）
  const returnPath = originTrail?.listPath ?? listPath;
  /**
   * パンくずの親階層。
   * 実際に開いた一覧の階層があればそれを使い、無い場合（直接アクセス・リロード）は
   * カテゴリを推測せず「すべての商品」だけを親にする。
   */
  const breadcrumbs = useMemo(
    () => originTrail?.ancestors ?? [{ label: "すべての商品", to: listPath }],
    [originTrail, listPath]
  );

  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [product, setProduct] = useState<AdminProductDetail | null>(null);

  // 確定済みの仕入原価（get_product_cost）を1回だけ取得し、上部サマリーと
  // 下部「仕入・書類」の両方で同じ結果を使う（二重加算・表示の食い違いを防ぐ）。
  const productCost = useProductCostDetail(product?.product_id);
  const costView = deriveProductCost(productCost.detail);
  // 仕入台帳（来歴）で確定済みの仕入原価。商品編集フォームでは
  // 手入力の「仕入価格」が未設定のときの参考表示にだけ使う（保存はしない）。
  const ledgerCostForForm =
    costView.hasLinks && costView.hasCostAmount ? costView.costTotal : null;
  // 詳細APIで取得できず、一覧APIの情報で表示しているか（部分表示の案内用）
  const [isPartialLoad, setIsPartialLoad] = useState(false);
  // AIドラフト（get_ai_product_draft）の candidate.price。
  // 本票(planned_sale_price)が未設定のときの編集初期値としてのみ使う。
  const [aiDraftPrice, setAiDraftPrice] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [selectedInventoryStatus, setSelectedInventoryStatus] = useState<string>("");
  const [inventorySaveState, setInventorySaveState] = useState<SaveState>("idle");
  const [inventoryMessage, setInventoryMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [recordSaveState, setRecordSaveState] = useState<SaveState>("idle");
  const [recordMessage, setRecordMessage] = useState<{
    type: "success" | "error" | "warning";
    text: string;
  } | null>(null);
  const [isArchiveConfirmOpen, setIsArchiveConfirmOpen] = useState(false);
  const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);
  const [restoreRegenerateLink, setRestoreRegenerateLink] = useState(false);

  const [deleteSaveState, setDeleteSaveState] = useState<SaveState>("idle");
  const [deleteMessage, setDeleteMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [editSaveState, setEditSaveState] = useState<SaveState>("idle");
  const [editMessage, setEditMessage] = useState<{
    type: "success" | "error" | "warning";
    text: string;
  } | null>(null);
  // 仕入台帳の商品番号による自動照合の結果（編集保存の成否とは別に表示する）
  const [autoLinkNotice, setAutoLinkNotice] = useState<AutoLinkNotice | null>(
    null
  );

  const [isImageEditing, setIsImageEditing] = useState(false);
  const [imageSaveState, setImageSaveState] = useState<SaveState>("idle");
  const [imageMessage, setImageMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // メイン画像エリアに表示するサムネイルの選択インデックス（表示専用・保存はしない）
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  // AI解析に使う画像（最大3枚・Driveのfile_id）。商品詳細の保存値を初期値にする。
  const [aiSelectedImageIds, setAiSelectedImageIds] = useState<string[]>([]);
  const [aiSelectionSaving, setAiSelectionSaving] = useState(false);
  const [aiSelectionError, setAiSelectionError] = useState("");
  const [aiSelectionMessage, setAiSelectionMessage] = useState("");

  // メイン画像の拡大表示（ライトボックス）の開閉（表示専用・保存はしない）
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  // 管理タブ（販売管理 / 仕入・書類 / 出品チャネル）の選択状態。
  // 基本情報（商品スペック・説明・備考）はタブから独立して常時表示する。
  // 画面内の表示切り替えのみで、URLやデータ取得には影響しない。
  const [activeTab, setActiveTab] = useState<ProductDetailTabKey>("sales");

  const loadProduct = useCallback(async (): Promise<AdminProductDetail> => {
    const response = await fetchProductsReadApi(
      `mode=admin&product_id=${encodeURIComponent(id ?? "")}`
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as AdminProductDetailResponse;
    if (!data || data.success !== true || !data.product) {
      throw new Error("Invalid response");
    }
    return data.product;
  }, [id]);

  // 詳細APIが取得できない商品のフォールバック。
  // 一覧API（mode=admin）のページ分割モード（v3）で、該当する商品IDをサーバー側検索する。
  // 旧仕様の全件取得（?mode=admin）へは戻らない。
  const loadProductListFallback = useCallback(
    async (): Promise<AdminProductDetail | null> => {
      try {
        const params = new URLSearchParams();
        params.set("mode", "admin");
        params.set("page", "1");
        params.set("page_size", "100");
        params.set("search", id ?? "");
        const response = await fetchProductsReadApi(params.toString());
        if (!response.ok) return null;
        const data = (await response.json()) as AdminProductListResponse;
        if (!data || data.success !== true || !Array.isArray(data.products)) {
          return null;
        }
        const found = data.products.find((p) => p.product_id === id);
        return found ? mapListProductToDetail(found) : null;
      } catch {
        return null;
      }
    },
    [id]
  );

  useEffect(() => {
    let cancelled = false;
    setLoadState("loading");
    setMessage(null);
    setIsPartialLoad(false);

    loadProduct()
      .then((p) => {
        if (cancelled) return;
        setProduct(p);
        setSelectedStatus(p.publish_status);
        setSelectedInventoryStatus(p.inventory_status);
        setLoadState("success");
      })
      .catch(async () => {
        // 詳細APIが失敗しても、一覧APIに情報があれば商品情報を表示する（フォールバック）。
        // これにより、詳細APIだけがエラーを返す商品でも詳細画面を開ける。
        const fallback = await loadProductListFallback();
        if (cancelled) return;
        if (fallback) {
          setProduct(fallback);
          setSelectedStatus(fallback.publish_status);
          setSelectedInventoryStatus(fallback.inventory_status);
          setIsPartialLoad(true);
          setLoadState("success");
        } else {
          setLoadState("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadProduct, loadProductListFallback]);

  // 既存の get_ai_product_draft（中継経由）で最新ドラフトの candidate.price を取得する。
  // 取得できた価格案は、本票の planned_sale_price が未設定のときだけ
  // 商品編集フォームの初期値として提示する（本票価格が入っていれば使わない）。
  useEffect(() => {
    if (loadState !== "success" || !product) return;
    const productId = product.product_id;
    let cancelled = false;
    setAiDraftPrice(null);
    getAiProductDraft(productId)
      .then((lookup) => {
        if (cancelled) return;
        setAiDraftPrice(
          lookup.status === "found" ? extractAiDraftPrice(lookup.draft) : null
        );
      })
      .catch(() => {
        if (!cancelled) setAiDraftPrice(null);
      });
    return () => {
      cancelled = true;
    };
  }, [loadState, product]);

  const refreshProduct = useCallback(async () => {
    try {
      const updated = await loadProduct();
      setProduct(updated);
      setSelectedStatus(updated.publish_status);
      setSelectedInventoryStatus(updated.inventory_status);
    } catch {
      // 反映自体は成功しているため、再取得失敗は無視する
    }
  }, [loadProduct]);

  // 一括AI生成はGAS側で同じ商品の下書きへ自動反映されるため、他タブ等で処理が進んだ後に
  // この画面へ戻ってきたときは最新の商品情報を再取得して表示する。
  // 編集中・保存中はスタッフの入力を上書きしないよう再取得しない。
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (isEditing || isImageEditing) return;
      if (editSaveState === "saving" || imageSaveState === "saving") return;
      void refreshProduct();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [isEditing, isImageEditing, editSaveState, imageSaveState, refreshProduct]);

  // 商品を切り替えたときはメイン画像の選択とタブ、AI解析用画像の選択を初期状態に戻す
  useEffect(() => {
    setSelectedImageIndex(0);
    setIsLightboxOpen(false);
    setActiveTab("sales");
    setAiSelectionError("");
    setAiSelectionMessage("");
    setAutoLinkNotice(null);
  }, [id]);

  // 商品詳細を開いたときは必ずページ先頭から表示する。
  // 一覧をスクロールした状態で商品を開くと、ブラウザがスクロール位置を保持したまま
  // 詳細画面を表示してしまい、画面の途中から始まって見えるため。
  // 前後の商品へ移動（idの変更）でも同じように先頭へ戻す。
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [id]);

  // 商品詳細の取得結果（初回・再取得）からAI解析用画像の保存値を反映する。
  // 画像編集中はスタッフの未保存選択を上書きしないよう同期しない。
  useEffect(() => {
    if (!product) {
      setAiSelectedImageIds([]);
      return;
    }
    if (isImageEditing) return;
    setAiSelectedImageIds(readAiSelectedImageIds(product) ?? []);
  }, [product, isImageEditing]);

  // 画像の追加・削除・並び替えで選択インデックスが範囲外になった場合の安全策
  const imageCount = product?.images?.length ?? 0;
  useEffect(() => {
    setSelectedImageIndex((prev) =>
      imageCount === 0 ? 0 : Math.min(prev, imageCount - 1)
    );
  }, [imageCount]);

  // 公開状態を保存する。確認の帯で「変更する」が押された時点で呼ばれる。
  // 失敗した場合は選択を元の状態（保存済みの値）に戻す。
  const handleSaveStatus = async (targetStatus: string) => {
    if (!product || saveState === "saving") return;
    if (product.is_test) {
      setSelectedStatus(product.publish_status);
      setMessage({
        type: "error",
        text: "テスト商品のため公開状態は変更できません（本番Squareへの公開はできません）。",
      });
      return;
    }

    const previousStatus = product.publish_status;
    if (targetStatus === previousStatus) return;

    // 公開操作の前にスニーカーサイズを確認する（未入力なら公開しない）。
    // 下書き保存では未入力を許可する。
    if (
      targetStatus === "published" &&
      product.category === "sneaker" &&
      !hasSneakerSize(product.sneaker_size)
    ) {
      setSelectedStatus(previousStatus);
      setMessage({
        type: "error",
        text: "公開前にサイズを入力してください。商品情報を編集してサイズを入力してから再度公開してください。",
      });
      return;
    }

    setSaveState("saving");
    setMessage(null);
    setSelectedStatus(targetStatus);

    try {
      const response = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify({
          action: "update_publish_status",
          product_id: product.product_id,
          publish_status: targetStatus,
        }),
      });
      let data: PublishStatusUpdateResponse | null = null;
      try {
        data = (await response.json()) as PublishStatusUpdateResponse;
      } catch {
        data = null;
      }
      if (!response.ok || !data || data.success !== true) {
        throw new Error(
          extractBackendError(data, "公開状態の更新に失敗しました")
        );
      }
      await syncProductToReadDb(product.product_id);
      setProduct({
        ...product,
        publish_status: data.publish_status ?? targetStatus,
      });
      setSelectedStatus(data.publish_status ?? targetStatus);
      setMessage({ type: "success", text: "公開状態を更新しました" });
    } catch (err) {
      // 保存に失敗したら選択を元の状態に戻す
      setSelectedStatus(previousStatus);
      setMessage({
        type: "error",
        text:
          (err instanceof Error && err.message) ||
          "公開状態の更新に失敗しました",
      });
    } finally {
      setSaveState("idle");
    }
  };

  // 在庫状態は選択した時点で即時保存する（確認なし）。
  // 失敗した場合は選択を元の状態（保存済みの値）に戻す。
  const handleSaveInventoryStatus = async (targetStatus: string) => {
    if (!product || inventorySaveState === "saving") return;

    const previousStatus = product.inventory_status;
    if (targetStatus === previousStatus) return;

    setInventorySaveState("saving");
    setInventoryMessage(null);
    setSelectedInventoryStatus(targetStatus);

    const useCloudRun = canUseCloudRunDraftUpdate(product);

    try {
      const response = useCloudRun
        ? await updateDraftInventoryStatusViaApi(
            product.product_id,
            targetStatus
          )
        : await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
            method: "POST",
            headers: {
              "Content-Type": "text/plain;charset=utf-8",
            },
            body: JSON.stringify({
              action: "update_inventory_status",
              product_id: product.product_id,
              inventory_status: targetStatus,
            }),
          });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as InventoryStatusUpdateResponse;
      if (!data || data.success !== true) {
        throw new Error("Invalid response");
      }
      setProduct({
        ...product,
        inventory_status: data.inventory_status ?? targetStatus,
      });
      setSelectedInventoryStatus(data.inventory_status ?? targetStatus);
      setInventoryMessage({ type: "success", text: "在庫状態を更新しました" });
      if (useCloudRun) {
        markDraftProductSyncedInSession(product.product_id);
      } else {
        await syncProductToReadDb(product.product_id);
      }

      try {
        const updated = await loadProduct();
        setProduct(updated);
        setSelectedStatus(updated.publish_status);
        setSelectedInventoryStatus(updated.inventory_status);
      } catch {
        // 保存自体は成功しているため、再取得失敗は無視する
      }
    } catch {
      // 保存に失敗したら選択を元の状態に戻す
      setSelectedInventoryStatus(previousStatus);
      setInventoryMessage({
        type: "error",
        text: "在庫状態の更新に失敗しました",
      });
    } finally {
      setInventorySaveState("idle");
    }
  };

  const handleSaveRecordStatus = async (regeneratePaymentLink = false) => {
    if (!product || recordSaveState === "saving") return;
    setRecordSaveState("saving");
    setRecordMessage(null);

    const targetStatus =
      product.record_status === "active" ? "archived" : "active";
    const squareLinked = Boolean(
      product.square_item_id ||
        product.square_variation_id ||
        product.square_payment_link_id ||
        product.square_checkout_url
    );
    const useCloudRun =
      canUseCloudRunDraftUpdate(product) && !regeneratePaymentLink;

    try {
      const response = useCloudRun
        ? await updateDraftRecordStatusViaApi(product.product_id, targetStatus)
        : await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
            method: "POST",
            headers: {
              "Content-Type": "text/plain;charset=utf-8",
            },
            body: JSON.stringify({
              action: "update_record_status",
              product_id: product.product_id,
              record_status: targetStatus,
            }),
          });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as RecordStatusUpdateResponse;
      if (!data || data.success !== true) {
        throw new Error("Invalid response");
      }

      const nextPublishStatus =
        data.publish_status ??
        (product.record_status === "archived" && targetStatus === "active"
          ? "draft"
          : product.publish_status);
      setProduct({
        ...product,
        record_status: data.record_status ?? targetStatus,
        publish_status: nextPublishStatus,
      });
      setSelectedStatus(nextPublishStatus);

      setIsArchiveConfirmOpen(false);
      setIsRestoreConfirmOpen(false);

      // 再有効化かつ「決済リンクも再生成する」チェックONの場合のみ、
      // 既存の create_square_payment_link action で決済リンクを再生成する。
      // 順序: record_status更新 → 決済リンク再生成
      // 注意: record_status を active に戻しても Square 側は停止したまま（自動では再開されない）。
      //       Square を再開するには Square 側での再開・再連携が必要。
      let paymentLinkFailed = false;
      if (targetStatus === "active" && regeneratePaymentLink && squareLinked) {
        try {
          const linkResponse = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
            method: "POST",
            headers: {
              "Content-Type": "text/plain;charset=utf-8",
            },
            body: JSON.stringify({
              action: "create_square_payment_link",
              product_id: product.product_id,
            }),
          });
          const linkData = linkResponse.ok
            ? ((await linkResponse.json()) as SquarePaymentLinkResponse)
            : null;
          if (!linkResponse.ok || !linkData || linkData.success !== true) {
            paymentLinkFailed = true;
            console.error(
              "create_square_payment_link failed:",
              linkData?.error
            );
          }
        } catch (err) {
          // 再有効化自体は成功しているため、決済リンクの失敗はwarning扱いにする
          paymentLinkFailed = true;
          console.error("create_square_payment_link failed:", err);
        }
      }

      if (paymentLinkFailed) {
        setRecordMessage({
          type: "warning",
          text: "商品は再有効化されましたが、決済リンクの再生成に失敗しました。商品詳細画面から再生成してください。",
        });
      } else {
        setRecordMessage({
          type: "success",
          text:
            targetStatus === "archived"
              ? squareLinked
                ? "商品をアーカイブしました。Square側も販売停止・アーカイブ済みです。"
                : "商品をアーカイブしました。"
              : squareLinked
                ? "商品を再有効化しました。Square側は停止したままです（Squareでの再開・再連携が必要です）。"
                : "商品を復元しました",
        });
      }

      if (useCloudRun) {
        markDraftProductSyncedInSession(product.product_id);
      } else {
        await syncProductToReadDb(product.product_id);
      }
      try {
        const updated = await loadProduct();
        setProduct(updated);
        setSelectedStatus(updated.publish_status);
        setSelectedInventoryStatus(updated.inventory_status);
      } catch {
        // 保存自体は成功しているため、再取得失敗は無視する
      }
    } catch {
      setRecordMessage({
        type: "error",
        text: "レコード状態の更新に失敗しました",
      });
    } finally {
      setRecordSaveState("idle");
    }
  };

  const handleDeleteProduct = async () => {
    if (!product || deleteSaveState === "saving") return;
    // 商品IDの完全一致が確認できた場合のみ実行
    if (deleteConfirmInput !== product.product_id) return;

    setDeleteSaveState("saving");
    setDeleteMessage(null);

    try {
      const response = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify({
          action: "delete_product",
          product_id: product.product_id,
        }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as DeleteProductResponse;
      if (!data || data.success !== true) {
        throw new Error(data?.error ?? "Invalid response");
      }

      await syncProductToReadDb(product.product_id, { allowDelete: true });
      setIsDeleteConfirmOpen(false);
      setDeleteMessage({ type: "success", text: "商品を完全に削除しました" });

      // 削除済み商品は再取得しない（存在しないため）。
      // アーカイブ済み一覧へ遷移する。
      navigate("/products?record_status=archived", {
        state: { deleteMessage: "商品を完全に削除しました" },
      });
    } catch (err) {
      setDeleteMessage({
        type: "error",
        text: "商品の完全削除に失敗しました",
      });
      // 開発時に確認できるよう、APIのerror内容をコンソールに保持
      console.error("delete_product failed:", err);
    } finally {
      setDeleteSaveState("idle");
    }
  };

  const handleStartEdit = () => {
    setIsEditing(true);
    setEditMessage(null);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditMessage(null);
  };

  const handleStartImageEdit = () => {
    setIsImageEditing(true);
    setImageMessage(null);
  };

  const handleCancelImageEdit = () => {
    setIsImageEditing(false);
    setImageMessage(null);
  };

  // AI解析用の画像（最大3枚）の選択を切り替える。画像の並び順・メイン画像は変えない。
  const handleToggleAiImage = (fileId: string) => {
    setAiSelectionError("");
    setAiSelectionMessage("");
    setAiSelectedImageIds((prev) => {
      if (prev.includes(fileId)) return prev.filter((v) => v !== fileId);
      if (prev.length >= MAX_AI_ANALYSIS_IMAGES) return prev;
      return [...prev, fileId];
    });
  };

  // AI解析用の画像選択を保存し、再取得して選択が残っていることを確認する。
  const handleSaveAiSelection = async () => {
    if (!product || aiSelectionSaving) return;
    const productId = product.product_id;
    const requested = [...aiSelectedImageIds];
    setAiSelectionSaving(true);
    setAiSelectionError("");
    setAiSelectionMessage("");
    try {
      await saveProductAiSelectedImages({
        productId,
        selectedImageIds: requested,
      });
      const updated = await loadProduct();
      setProduct(updated);
      setSelectedStatus(updated.publish_status);
      setSelectedInventoryStatus(updated.inventory_status);
      const serverIds = readAiSelectedImageIds(updated);
      if (serverIds === null) {
        // 商品詳細APIが選択項目を返さない場合は再取得では検証できない。
        setAiSelectionMessage("AI解析用の画像を保存しました。");
        return;
      }
      const expected = [...requested].sort().join("|");
      const actual = [...serverIds].sort().join("|");
      setAiSelectedImageIds(serverIds);
      if (expected !== actual) {
        setAiSelectionError(
          "保存は受け付けられましたが、再取得した選択内容が一致しませんでした。保存状況を確認してください。"
        );
        return;
      }
      setAiSelectionMessage("AI解析用の画像を保存しました（再取得して確認済み）。");
    } catch (err) {
      setAiSelectionError(
        err instanceof Error && err.message
          ? err.message
          : "AI解析用画像の保存に失敗しました。"
      );
    } finally {
      setAiSelectionSaving(false);
    }
  };

  const handleSaveImages = async (payload: ImageSavePayload) => {
    if (!product || imageSaveState === "saving") return;
    setImageSaveState("saving");
    setImageMessage(null);

    try {
      const newImages = await Promise.all(
        payload.newImages.map(async ({ client_id, file }) => ({
          client_id,
          file_name: file.name,
          mime_type: file.type,
          base64: await fileToBase64(file),
        }))
      );

      const response = await updateProductImagesViaApi(product.product_id, {
        image_order: payload.image_order,
        new_images: newImages,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as ProductImagesUpdateResponse;
      if (!data || data.success !== true) {
        throw new Error("Invalid response");
      }

      markDraftProductSyncedInSession(product.product_id);
      setIsImageEditing(false);
      setImageMessage({ type: "success", text: "商品画像を更新しました" });

      try {
        const updated = await loadProduct();
        setProduct(updated);
        setSelectedStatus(updated.publish_status);
        setSelectedInventoryStatus(updated.inventory_status);
      } catch {
        // 保存自体は成功しているため、再取得失敗は無視して編集を終了する
      }
    } catch {
      setImageMessage({ type: "error", text: "商品画像の更新に失敗しました" });
    } finally {
      setImageSaveState("idle");
    }
  };

  const handleSaveEdit = async (payload: Record<string, unknown>) => {
    if (!product || editSaveState === "saving") return;
    setEditSaveState("saving");
    setEditMessage(null);

    const useDraftWriteApi = canUseCloudRunDraftUpdate(product);

    try {
      const response = useDraftWriteApi
        ? await updateDraftProductViaApi(product.product_id, payload)
        : await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
            method: "POST",
            headers: {
              "Content-Type": "text/plain;charset=utf-8",
            },
            body: JSON.stringify({
              ...payload,
              action: "update_product",
              product_id: product.product_id,
            }),
          });
      let data: ProductUpdateResponse | null = null;
      try {
        data = (await response.json()) as ProductUpdateResponse;
      } catch {
        data = null;
      }
      if (!response.ok || !data || data.success !== true) {
        const backendErr =
          (typeof data?.message === "string" && data.message.trim()) ||
          (typeof data?.error === "string" && data.error.trim()) ||
          "";
        throw new Error(backendErr || `HTTP ${response.status}`);
      }
      setIsEditing(false);

      // 下書き自動反映(Auto-Apply)はGAS側の処理として完結するため、
      // ブラウザから confirm_ai_product_draft を商品ごとに連続実行しない。
      // 編集後の確定指紋の同期もバックエンド側で行われる（フロントでは再確定しない）。

      // update_product 成功後、Square連携済み（square_item_id / square_variation_id）なら
      // 既存 action の sync_square_production_details で商品詳細情報を自動同期する。
      // 同期の成否は保存全体の成否には影響させない（update_product 成功は維持）。
      const squareLinkedProduct = Boolean(
        product.square_item_id || product.square_variation_id
      );
      let squareSyncFailed = false;
      if (squareLinkedProduct) {
        try {
          const syncResponse = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
            method: "POST",
            headers: {
              "Content-Type": "text/plain;charset=utf-8",
            },
            body: JSON.stringify({
              action: "sync_square_production_details",
              product_id: product.product_id,
            }),
          });
          const syncData = syncResponse.ok
            ? ((await syncResponse.json()) as SquareProductionDetailsSyncResponse)
            : null;
          if (!syncResponse.ok || !syncData || syncData.success !== true) {
            squareSyncFailed = true;
            console.error(
              "sync_square_production_details failed:",
              syncData?.error
            );
          }
        } catch (err) {
          // update_product 自体は成功しているため、同期失敗はwarning扱いにする
          squareSyncFailed = true;
          console.error("sync_square_production_details failed:", err);
        }
      }

      // 仕入台帳の商品番号を新規入力・変更して保存されたときだけ、保存成功後に自動照合を試みる。
      // 空欄（クリア）や変更なしの保存では呼び出さない（既存の紐付けを変化させない）。
      const savedAuctionNumber =
        typeof payload.auction_item_number === "string"
          ? payload.auction_item_number
          : null;
      const previousAuctionNumber = (product.auction_item_number ?? "").trim();
      const autoLinkTarget =
        savedAuctionNumber !== null ? savedAuctionNumber.trim() : "";
      if (autoLinkTarget !== "" && autoLinkTarget !== previousAuctionNumber) {
        const result = await autoLinkProductByItemNumber({
          productId: product.product_id,
          auctionItemNumber: autoLinkTarget,
        });
        if (result.status !== "disabled") {
          setAutoLinkNotice({
            tone: result.linked ? "success" : "warning",
            text: result.message,
            needsManualLink: result.needsManualLink,
          });
          // 結果と紐付け状況を「仕入・書類」タブで確認できるようにする。
          setActiveTab("purchase");
        }
        if (result.linked) {
          // 上部の仕入原価と「仕入・書類」を同じ取得結果で再取得する。
          productCost.reload();
        }
      }

      // 表示優先順位:
      // 価格warning + Square詳細同期失敗（両方失敗）> 既存の価格変更時Payment Link warning > Square詳細同期結果 > 通常成功
      const bothSyncFailed =
        squareLinkedProduct && Boolean(data.warning) && squareSyncFailed;
      if (bothSyncFailed) {
        setEditMessage({
          type: "warning",
          text: "商品情報は更新されましたが、Square側で一部の同期に失敗しました。決済リンクおよび商品情報を商品詳細画面から再確認してください。",
        });
      } else if (data.warning) {
        setEditMessage({ type: "warning", text: data.warning });
      } else if (squareLinkedProduct) {
        if (squareSyncFailed) {
          setEditMessage({
            type: "warning",
            text: "商品情報は更新されましたが、Squareへの商品情報同期に失敗しました。再度お試しください。",
          });
        } else if (data.payment_link_status === "created") {
          setEditMessage({
            type: "success",
            text: "商品価格を更新しました。Squareにも反映済みです。",
          });
        } else {
          setEditMessage({
            type: "success",
            text: "商品情報を更新しました。Squareにも反映済みです。",
          });
        }
      } else {
        setEditMessage({
          type: "success",
          text: "商品情報を更新しました",
        });
      }

      if (useDraftWriteApi) {
        markDraftProductSyncedInSession(product.product_id);
      } else {
        await syncProductToReadDb(product.product_id);
      }
      try {
        const updated = await loadProduct();
        setProduct(updated);
        setSelectedStatus(updated.publish_status);
        setSelectedInventoryStatus(updated.inventory_status);
      } catch {
        // 保存自体は成功しているため、再取得失敗は無視して編集を終了する
      }
    } catch {
      setEditMessage({ type: "error", text: "商品情報の更新に失敗しました" });
    } finally {
      setEditSaveState("idle");
    }
  };

  const isSquareLinked = Boolean(
    product && (product.square_item_id || product.square_variation_id)
  );
  // 決済リンク再生成の可否: 公開中 + 在庫あり + Square連携済み
  const canRegeneratePaymentLink = Boolean(
    product &&
      isSquareLinked &&
      product.publish_status === "published" &&
      product.inventory_status === "in_stock"
  );

  const categoryLabel = product
    ? CATEGORY_LABELS[product.category] ?? (product.category || "—")
    : "—";
  const statusLabel = product
    ? PUBLISH_STATUS_LABELS[product.publish_status] ??
      (product.publish_status || "—")
    : "—";
  const inventoryLabel = product
    ? INVENTORY_STATUS_LABELS[product.inventory_status] ??
      (product.inventory_status || "—")
    : "—";
  const thumbnails = product?.images ?? [];
  const safeImageIndex =
    thumbnails.length > 0
      ? Math.min(selectedImageIndex, thumbnails.length - 1)
      : 0;
  const mainImage = thumbnails[safeImageIndex]?.display_url ?? "";
  const imageUrls = thumbnails.map((img) => img.display_url);

  // 本票の販売予定価格が未設定か（0・null は未設定扱い）。
  // 未設定かつAI価格案があるときだけ、編集フォームで価格案を初期値として提示する。
  const plannedSalePriceUnset =
    !product ||
    product.planned_sale_price == null ||
    product.planned_sale_price <= 0;
  const showAiPriceHint = plannedSalePriceUnset && aiDraftPrice != null;

  // 販売管理のステップ表示用: 価格が確定していれば「確認」まで進んだとみなす。
  const workflowReviewed = Boolean(
    product && product.planned_sale_price != null && product.planned_sale_price > 0
  );

  // パンくずの末尾（＝現在地）に出す名称。
  // 商品名を取得できた場合だけ商品名を表示し、取得中・取得失敗時は「商品詳細」に留める
  // （存在しない名前を作らない）。
  const pageTitle = (product?.product_name ?? "").trim() || "商品詳細";

  return (
    <AdminShell
      pageTitle={pageTitle}
      breadcrumbs={breadcrumbs}
      activeNavTo={originTrail?.navActiveTo}
      rootClassName="catalogue"
      mainClassName="page-fade mx-auto w-full max-w-5xl px-4 pb-10 pt-4 md:px-6 md:pt-5"
    >
        {loadState === "loading" && <ProductDetailSkeleton />}

        {loadState === "error" && (
          <div className="flex flex-col items-center justify-center gap-3 py-24">
            <i className="ri-error-warning-line text-2xl text-foreground-400"></i>
            <p className="text-sm text-foreground-700">
              商品情報を取得できませんでした
            </p>
            <Link
              to={returnPath}
              className="mt-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-background-300 px-4 py-2 text-sm font-medium text-foreground-700 transition-colors hover:bg-background-100"
            >
              {originTrail ? "一覧に戻る" : "商品一覧に戻る"}
            </Link>
          </div>
        )}

        {loadState === "success" && isPartialLoad && (
          <div className="mb-5 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
            <i className="ri-information-line mt-0.5 w-4 h-4 flex items-center justify-center shrink-0 text-amber-600"></i>
            <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-amber-800">
              この商品の詳細情報を完全には取得できなかったため、取得できた商品情報のみを表示しています。説明・備考・カテゴリ固有の詳細項目などは表示されない場合があります。
            </p>
          </div>
        )}

        {loadState === "success" && product && (
          <>
            {/* 上部: 商品画像（左）と商品情報（右）を2カラムで集約する */}
            <div
              className={`grid grid-cols-1 gap-4 md:gap-5 ${
                isImageEditing
                  ? ""
                  : "lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)] lg:items-start"
              }`}
            >
              <div className="min-w-0 rounded-lg border border-background-200 bg-white p-2.5 md:p-3">
                {isImageEditing ? (
                  <ImageEditor
                    existingImages={product.images ?? []}
                    saving={imageSaveState === "saving"}
                    error={
                      imageMessage?.type === "error" ? imageMessage.text : ""
                    }
                    aiSelectedFileIds={aiSelectedImageIds}
                    aiSelectionSaving={aiSelectionSaving}
                    aiSelectionError={aiSelectionError}
                    aiSelectionMessage={aiSelectionMessage}
                    onToggleAiImage={handleToggleAiImage}
                    onSaveAiSelection={handleSaveAiSelection}
                    onSave={handleSaveImages}
                    onCancel={handleCancelImageEdit}
                  />
                ) : (
                  <>
                    <MainImage
                      src={mainImage}
                      alt={product.product_name}
                      onOpen={() => setIsLightboxOpen(true)}
                    />
                    {thumbnails.length > 0 && (
                      <div className="bis-thumb-strip mt-2.5 flex w-full min-w-0 max-w-full flex-wrap gap-1.5 pb-1">
                        {thumbnails.map((img, idx) => (
                          <Thumbnail
                            key={idx}
                            src={img.display_url}
                            alt={`${product.product_name} ${idx + 1}`}
                            selected={idx === safeImageIndex}
                            onClick={() => setSelectedImageIndex(idx)}
                          />
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleStartImageEdit}
                      className="mt-2.5 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-background-300 bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-foreground-700 transition-colors hover:bg-background-100 md:min-h-0"
                    >
                      <i className="ri-image-edit-line w-4 h-4 flex items-center justify-center"></i>
                      画像を編集
                    </button>
                    {imageMessage && imageMessage.type === "success" && (
                      <SaveStatusMessage
                        tone="success"
                        text={imageMessage.text}
                        className="mt-2"
                      />
                    )}
                  </>
                )}
              </div>

              <div className="min-w-0 rounded-lg border border-background-200 bg-white p-4 md:p-5">
                {isEditing ? (
                  <EditForm
                    product={product}
                    saving={editSaveState === "saving"}
                    error={editMessage?.type === "error" ? editMessage.text : ""}
                    aiPriceSuggestion={aiDraftPrice}
                    ledgerCost={ledgerCostForForm}
                    onCancel={handleCancelEdit}
                    onSave={handleSaveEdit}
                  />
                ) : (
                  <ProductProfilePanel
                    product={product}
                    categoryLabel={categoryLabel}
                    statusLabel={statusLabel}
                    inventoryLabel={inventoryLabel}
                    aiPriceHint={{ show: showAiPriceHint, price: aiDraftPrice }}
                    editMessage={editMessage}
                    cost={{
                      loadState: productCost.loadState,
                      errorText: productCost.errorText,
                      hasLinks: costView.hasLinks,
                      hasCostAmount: costView.hasCostAmount,
                      costTotal: costView.costTotal,
                      hasUnconfirmedTax: costView.hasUnconfirmedTax,
                    }}
                    onStartEdit={handleStartEdit}
                  />
                )}
              </div>
            </div>

            {/* 商品説明（日本語 / English を切り替えて表示）。タブから独立して常時表示する */}
            {!isEditing && (
              <ProductDescriptionSection
                key={product.product_id}
                product={product}
                onTranslationChange={(translation) => {
                  setProduct((prev) =>
                    prev ? { ...prev, translation } : prev
                  );
                }}
              />
            )}

            {/* 管理タブ（販売管理 / 仕入・書類 / 出品チャネル） */}
            {isEditing ? (
              <p className="mt-4 flex items-start gap-1.5 rounded-lg border border-background-200 bg-background-100 px-3 py-2 text-[12px] leading-relaxed text-foreground-500">
                <i className="ri-information-line mt-0.5 w-4 h-4 flex items-center justify-center shrink-0"></i>
                <span className="min-w-0 flex-1">
                  商品情報を編集中です。保存またはキャンセルすると、商品説明・備考と、販売管理・仕入／書類・出品チャネルの管理タブが表示されます。
                </span>
              </p>
            ) : (
              <div className="mt-5">
                <ProductDetailTabs
                  activeTab={activeTab}
                  onChange={setActiveTab}
                />

                <div className="mt-3 rounded-lg border border-background-200 bg-white p-4 md:p-5">
                {/* 販売管理 */}
                {activeTab === "sales" && (
                  <div className="tab-fade">
                    {/* 数量管理商品（stock_quantity が NULL でない商品）だけ数量を変更できる。
                        それ以外の商品は従来どおり何も表示しない。 */}
                    {product.stock_quantity != null && (
                      <div className="mb-4">
                        <StockQuantityPanel
                          productId={product.product_id}
                          value={product.stock_quantity}
                          onSaved={(next) =>
                            setProduct((prev) =>
                              prev ? { ...prev, stock_quantity: next } : prev
                            )
                          }
                        />
                      </div>
                    )}
                    <SalesManagementPanel
                      publish={{
                        statusLabel,
                        currentStatus: product.publish_status,
                        selectedStatus,
                        saving: saveState === "saving",
                        disabled: Boolean(product.is_test),
                        disabledReason: product.is_test
                          ? "テスト商品のため公開操作は無効です（本番Squareへの公開はできません）。"
                          : undefined,
                        message,
                        onSelect: (value) => {
                          if (product.is_test) return;
                          setSelectedStatus(value);
                          setMessage(null);
                        },
                        onConfirmSave: () => {
                          void handleSaveStatus(selectedStatus);
                        },
                        onCancel: () => {
                          setSelectedStatus(product.publish_status);
                          setMessage(null);
                        },
                      }}
                      inventory={{
                        inventoryLabel,
                        currentStatus: product.inventory_status,
                        selectedStatus: selectedInventoryStatus,
                        saving: inventorySaveState === "saving",
                        message: inventoryMessage,
                        onSelect: (value) => {
                          void handleSaveInventoryStatus(value);
                        },
                      }}
                      record={{
                        recordStatus: product.record_status,
                        saving: recordSaveState === "saving",
                        message: recordMessage,
                        onSelectArchived: () => {
                          setRecordMessage(null);
                          setIsArchiveConfirmOpen(true);
                        },
                        onSelectActive: () => {
                          if (isSquareLinked) {
                            setRestoreRegenerateLink(false);
                            setRecordMessage(null);
                            setIsRestoreConfirmOpen(true);
                          } else {
                            void handleSaveRecordStatus(false);
                          }
                        },
                        onRequestDelete: () => {
                          setDeleteMessage(null);
                          setDeleteConfirmInput("");
                          setIsDeleteConfirmOpen(true);
                        },
                      }}
                      workflow={{
                        aiGenerated: aiDraftPrice != null,
                        reviewed: workflowReviewed,
                        published: product.publish_status === "published",
                      }}
                    />
                  </div>
                )}

                {/* 仕入・書類 */}
                {activeTab === "purchase" && (
                  <div className="tab-fade flex flex-col gap-4">
                    <ProductLedgerSection
                      productId={product.product_id}
                      productName={product.product_name}
                      plannedSalePrice={product.planned_sale_price}
                      costDetail={productCost.detail}
                      costLoadState={productCost.loadState}
                      costErrorText={productCost.errorText}
                      onReloadCost={productCost.reload}
                      autoLinkNotice={autoLinkNotice}
                      onDismissAutoLinkNotice={() => setAutoLinkNotice(null)}
                    />
                    {hasAttachedDocument(product.document) && (
                      <div className="border-t border-background-200 pt-4">
                        <ProductDocumentSection doc={product.document} />
                      </div>
                    )}
                  </div>
                )}

                {/* 出品チャネル（Square連携 / Mercari Shops / eBay / スニーカーダンク） */}
                {activeTab === "channels" && (
                  <div className="tab-fade">
                    <SalesChannelsPanel
                      product={product}
                      onRefreshed={refreshProduct}
                    />
                  </div>
                )}
                </div>
              </div>
            )}

            {/* アーカイブ / 復元 / 完全削除の確認ダイアログ */}
            <ProductDangerDialogs
              productId={product.product_id}
              productName={product.product_name}
              squareLinked={isSquareLinked}
              isArchiveOpen={isArchiveConfirmOpen}
              archiveSaving={recordSaveState === "saving"}
              archiveError={
                recordMessage?.type === "error" ? recordMessage.text : ""
              }
              onCloseArchive={() => setIsArchiveConfirmOpen(false)}
              onConfirmArchive={() => void handleSaveRecordStatus(false)}
              isRestoreOpen={isRestoreConfirmOpen}
              restoreSaving={recordSaveState === "saving"}
              canRegeneratePaymentLink={canRegeneratePaymentLink}
              restoreRegenerateLink={restoreRegenerateLink}
              onToggleRestoreRegenerateLink={setRestoreRegenerateLink}
              onCloseRestore={() => setIsRestoreConfirmOpen(false)}
              onConfirmRestore={() =>
                void handleSaveRecordStatus(
                  canRegeneratePaymentLink && restoreRegenerateLink
                )
              }
              isDeleteOpen={isDeleteConfirmOpen}
              deleteSaving={deleteSaveState === "saving"}
              deleteConfirmInput={deleteConfirmInput}
              deleteError={
                deleteMessage?.type === "error" ? deleteMessage.text : ""
              }
              onChangeDeleteInput={setDeleteConfirmInput}
              onCloseDelete={() => {
                setIsDeleteConfirmOpen(false);
                setDeleteConfirmInput("");
              }}
              onConfirmDelete={() => void handleDeleteProduct()}
            />

            {/* 画像の拡大表示（ライトボックス） */}
            {isLightboxOpen && imageUrls.length > 0 && (
              <ImageLightbox
                images={imageUrls}
                index={safeImageIndex}
                productName={product.product_name}
                onClose={() => setIsLightboxOpen(false)}
                onNavigate={setSelectedImageIndex}
              />
            )}
            {/* 最下部: 前後の商品への移動 */}
            <ProductDetailNav
              productId={product.product_id}
              listPath={returnPath}
              isTest={Boolean(product.is_test)}
              linkState={location.state}
              listLabel={originTrail ? "一覧へ戻る" : "商品一覧へ"}
            />
          </>
        )}
    </AdminShell>
  );
}

function MainImage({
  src,
  alt,
  onOpen,
}: {
  src: string;
  alt: string;
  onOpen: () => void;
}) {
  const [failed, setFailed] = useState(false);

  // 画像が切り替わったらエラー状態をリセットする（表示専用・保存はしない）
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showPlaceholder = !src || failed;

  if (showPlaceholder) {
    return (
      <BisImagePlaceholder size="xl" className="aspect-square w-full" />
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${alt} の画像を拡大表示`}
      className="group relative flex w-full min-w-0 cursor-zoom-in items-center justify-center overflow-hidden rounded-md border border-background-200 bg-background-50 focus:outline-none"
    >
      {/*
        正方形の枠に収めると、横長・縦長の写真で上下（左右）に大きな余白が出る。
        枠の高さを固定せず、写真の縦横比どおりの高さで表示する。
        縦長の写真だけは高さの上限で抑え、はみ出さないようにする。
      */}
      <img
        key={src}
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="main-image-fade block max-h-[360px] w-full object-contain md:max-h-[440px]"
      />
      <span className="pointer-events-none absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-foreground-600 opacity-0 transition-opacity group-hover:opacity-100">
        <i className="ri-zoom-in-line text-[14px] leading-none"></i>
      </span>
    </button>
  );
}

function Thumbnail({
  src,
  alt,
  selected,
  onClick,
}: {
  src: string;
  alt: string;
  selected: boolean;
  onClick: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const showPlaceholder = !src || failed;

  // 選択中のサムネイルだけ枠線を深緑にして、現在の表示位置を示す
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={alt}
      aria-current={selected ? "true" : undefined}
      className={`relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-md border transition-colors focus:outline-none ${
        selected
          ? "border-primary-500"
          : "border-background-200 hover:border-background-400"
      }`}
    >
      {showPlaceholder ? (
        <BisImagePlaceholder size="sm" className="h-full w-full" />
      ) : (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      )}
    </button>
  );
}