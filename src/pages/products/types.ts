export interface AdminProductImage {
  file_id: string;
  name?: string;
  mime_type?: string;
  view_url?: string;
  display_url: string;
}

export interface ProductTranslation {
  product_id: string;
  locale: string;
  translated_title: string;
  translated_description: string;
  translated_condition?: string;
  translated_box?: string;
  translated_accessories?: string;
  translation_status: string;
  generated_at: string;
}

// 管理画面向け商品詳細レスポンスの product.document（請求書・領収書）。
// 管理画面（商品詳細・商品編集）でのみ表示し、公開ページには表示しない。
// 商品画像（images）とは別枠で扱い、サムネイルやAI生成対象画像にはしない。
export interface ProductDocument {
  file_name: string;
  mime_type?: string;
  view_url?: string;
  display_url?: string;
  size?: number | null;
  attached_at?: string;
  product_id?: string;
}

export interface PokemonCardData {
  product_id?: string;
  card_name: string;
  set_name: string;
  card_number: string;
  rarity: string;
  language: string;
  grading_status: "graded" | "authenticated" | "ungraded";
  grader: string;
  grade: string;
  certification_number: string;
  card_condition: string;
  created_at?: string;
  updated_at?: string;
}

export interface AdminProductDetail {
  product_id: string;
  category: string;
  brand: string;
  product_name: string;
  // 商品のシリーズ名（セットの正式名称）。一括取込（数量管理）の確定時に
  // Gemini の推定、またはスタッフの入力で設定される。未設定は空文字。
  series_name?: string;
  // 商品の作家名（イラストレーターなど）。一括取込（数量管理）の確定時に設定される。
  // 未設定は空文字。一覧 API・詳細 API の両方が返す。
  illustrator?: string;
  // GAS v108: 仕入台帳（オークション等）の商品番号。任意の文字列で、
  // 先頭ゼロ・ハイフンを保持する。未設定は ""。商品ID・メーカー品番・型番とは別項目。
  // 古い応答では項目自体が存在しないことがある（その場合は編集で送らない）。
  auction_item_number?: string;
  condition: string;
  purchase_price: number | null;
  planned_sale_price: number;
  storage_location: string;
  // 数量管理商品の在庫数量。null / 未設定は従来の1点もの商品（数量を表示しない）。
  stock_quantity?: number | null;
  description?: string;
  notes?: string;
  sneaker_sku?: string;
  sneaker_size?: number | null;
  sneaker_colorway?: string;
  sneaker_box?: string;
  sneaker_accessories?: string;
  sneaker_release_year?: string;
  jewelry_type?: string;
  jewelry_material?: string;
  carat?: string;
  shape?: string;
  color_grade?: string;
  clarity?: string;
  cut?: string;
  main_stone?: string;
  jewelry_size?: string;
  weight_g?: string;
  certificate_available?: string;
  certificate_number?: string;
  publish_status: string;
  inventory_status: string;
  record_status: string;
  // Square Production（本番環境）の Square 連携ID
  square_item_id: string;
  square_variation_id: string;
  square_payment_link_id: string;
  square_checkout_url: string;
  images?: AdminProductImage[];
  // AI解析に使う画像（Driveのfile_id）。GAS側の項目名は selected_image_ids /
  // ai_selected_image_ids のどちらかで返るため、両方を任意項目として受ける。
  // 空配列＝指定解除（未選択）。未設定＝従来どおり先頭3枚を使用。
  selected_image_ids?: string[];
  ai_selected_image_ids?: string[];
  translation?: ProductTranslation | null;
  pokemon_card?: PokemonCardData;
  // Curry Kicks のギャラリー（展示ページ）に問い合わせ対象として掲載するか。
  // ポケモンカードだけが対象の任意項目で、未設定は false（非掲載）として扱う。
  gallery_featured?: boolean;
  // 添付済みの書類（未添付は null/未設定）。
  document?: ProductDocument | null;
  is_test?: boolean;
}

export interface AdminProductDetailResponse {
  success: boolean;
  version?: string;
  product: AdminProductDetail;
}

export interface PublishStatusUpdateResponse {
  success: boolean;
  version?: string;
  product_id: string;
  publish_status: string;
  // バックエンドが返す安全なエラー情報（公開拒否などの理由を表示する）
  error?: string;
  error_code?: string;
  message?: string;
}

export interface ProductUpdateResponse {
  success: boolean;
  version?: string;
  product_id: string;
  warning?: string;
  payment_link_status?: "created" | "failed";
}

export interface ProductImagesUpdateResponse {
  success: boolean;
  version?: string;
  product_id: string;
  image_count?: number;
  main_image_url?: string;
  images?: AdminProductImage[];
}

export interface InventoryStatusUpdateResponse {
  success: boolean;
  version?: string;
  product_id: string;
  inventory_status: string;
}

export interface RecordStatusUpdateResponse {
  success: boolean;
  version?: string;
  product_id: string;
  record_status: string;
  // バックエンドが返す安全なエラー情報（アーカイブ拒否などの理由を表示する）
  error?: string;
  error_code?: string;
  message?: string;
}

export interface DeleteProductResponse {
  success: boolean;
  version?: string;
  product_id: string;
  deleted?: boolean;
  error?: string;
}

export interface SquareProductCreateResponse {
  success: boolean;
  version?: string;
  product_id?: string;
  square_item_id?: string;
  square_variation_id?: string;
  sku?: string;
  product_name?: string;
  is_test?: boolean;
  price_amount?: number;
  currency?: string;
  error?: string;
}

export interface SquareProductUpdateResponse {
  success: boolean;
  version?: string;
  product_id?: string;
  square_item_id?: string;
  square_variation_id?: string;
  product_name?: string;
  is_test?: boolean;
  variation_name?: string;
  sku?: string;
  price_amount?: number;
  currency?: string;
  error?: string;
}

export interface SquareProductImageSyncResponse {
  success: boolean;
  version?: string;
  product_id?: string;
  square_item_id?: string;
  square_image_id?: string;
  square_image_url?: string;
  drive_file_id?: string;
  drive_file_name?: string;
  mime_type?: string;
  is_primary?: boolean;
  error?: string;
}

export interface SquareProductInventorySyncResponse {
  success: boolean;
  version?: string;
  product_id?: string;
  inventory_status?: string;
  record_status?: string;
  target_quantity?: string;
  previous_square_quantity?: string;
  square_quantity?: string;
  square_item_id?: string;
  square_variation_id?: string;
  location_id?: string;
  error?: string;
}

export interface ProductTranslationGenerateResponse {
  success: boolean;
  version?: string;
  translation?: ProductTranslation;
  save_result?: { data?: ProductTranslation };
  error?: string;
}

export interface ProductTranslationApproveResponse {
  success: boolean;
  version?: string;
  translation?: ProductTranslation;
  save_result?: { data?: ProductTranslation };
  error?: string;
}

export interface SquareProductionProductResponse {
  success: boolean;
  version?: string;
  product_id?: string;
  square_item_id?: string;
  square_variation_id?: string;
  product_name?: string;
  is_test?: boolean;
  price_amount?: number;
  currency?: string;
  error?: string;
  error_code?: string;
  message?: string;
}

export interface SquarePaymentLinkResponse {
  success: boolean;
  version?: string;
  product_id?: string;
  square_variation_id?: string;
  square_payment_link_id?: string;
  square_checkout_url?: string;
  is_test?: boolean;
  error?: string;
}

export interface SquareProductionDetailsSyncResponse {
  success: boolean;
  version?: string;
  product_id?: string;
  square_item_id?: string;
  square_variation_id?: string;
  error?: string;
}

export interface AdminProduct {
  created_at: string;
  product_id: string;
  category: string;
  brand: string;
  product_name: string;
  // 商品のシリーズ名（セットの正式名称）。未設定は空文字。
  series_name?: string;
  // 商品の作家名（イラストレーターなど）。未設定は空文字。
  illustrator?: string;
  // 一覧API（GAS GET ?mode=admin）が返す保存済みの英語タイトル。
  // 未作成の場合は空文字。スニーカーの先頭タイトル表示・名前順ソートと、
  // 一覧インライン編集（下書きのみ／update_product の translated_title）で使う。
  // 本票の product_name とは別項目（保存時に product_name を書き換えない）。
  translated_title?: string;
  condition: string;
  purchase_price: number | null;
  planned_sale_price: number;
  storage_location: string;
  // 数量管理商品の在庫数量。null / 未設定は従来の1点もの商品（数量を表示しない）。
  stock_quantity?: number | null;
  sneaker_sku?: string;
  sneaker_size?: number | null;
  main_image_display_url: string;
  publish_status: string;
  inventory_status: string;
  record_status: string;
  // Square 連携情報（mode=admin の一覧APIが返す）
  square_item_id?: string;
  square_variation_id?: string;
  square_payment_link_id?: string;
  square_checkout_url?: string;
  // ギャラリー（展示ページ）への掲載フラグ。一覧では目印バッジだけに使う。
  gallery_featured?: boolean;
  // ポケモンカードカテゴリの商品だけが持つ鑑定情報（詳細APIと同じ形）。
  // 鑑定情報の行が無い商品は null / 未設定。グレードの有無はこの値だけで判定する。
  pokemon_card?: PokemonCardData | null;
  is_test?: boolean;
}

export interface AdminProductListResponse {
  success: boolean;
  version?: string;
  count: number;
  products: AdminProduct[];
  // 除外条件（exclude_storage_location_prefix 等）で非表示にした件数。
  // 除外条件を送っていない応答では未設定。
  excluded_count?: number;
  // ページ分割モード（GAS 商品一覧API v3）のレスポンス項目。
  // 旧仕様（admin-product-list-v2）の応答では未設定。
  page?: number;
  page_size?: number;
  total_pages?: number;
  category?: string;
  record_status?: string;
  publish_status?: string;
  inventory_status?: string;
  search?: string;
  sort?: string;
  is_test?: boolean | "all";
}

// 一括公開の結果ステータス（5種類を独立して扱う）
export type BulkPublishStatus =
  | "success"
  | "partial_success"
  | "already_completed"
  | "skipped"
  | "failed";

export interface BulkPublishResultItem {
  product_id: string;
  product_name: string;
  status: BulkPublishStatus;
  reason?: string;
}

// ===== 一括AI生成（バッチ）: AI_BATCH_API_CONTRACT.md 準拠 =====
// 一括AI生成の受付に渡す最小の商品情報。
// product_items 型（/products の一覧）と、取込で得た product_id（/import）の
// どちらからでも渡せるようにするための軽量な型。
// 受付は product_id のみを使い、product_name は表示用の補助に使う。
export interface AiBatchTarget {
  product_id: string;
  product_name?: string;
  is_test?: boolean;
}

// バッチ全体ステータス（即時実行および日時指定予約の統合表示）
export type AiBatchOverallStatus =
  | "scheduled"
  | "starting"
  | "dispatch_retry"
  | "queued"
  | "processing"
  | "completed"
  | "partially_failed"
  | "failed"
  | "cancelled";

// 商品別ステータス（契約 3.2 の item.status ＋ 予約時の事前除外・取消）
export type AiBatchItemStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "excluded"
  | "cancelled";

// 表示用ステータス（pending かつ retry_count>0 を「再試行待ち」として区別する）
// excluded: 予約後に公開済み・アーカイブ済み・画像0枚等になり実行対象外となった商品
// cancelled: 開始前に予約取消された商品
// contract_violation: GAS 契約外応答（status:"completed" と error_code の同時返却）。
export type AiBatchDisplayStatus =
  | "pending"
  | "retry_wait"
  | "processing"
  | "success"
  | "failed"
  | "excluded"
  | "cancelled"
  | "contract_violation";

// create_ai_product_draft_batch の応答
export interface AiBatchCreateResponse {
  success: boolean;
  batch_id?: string;
  request_id?: string;
  status?: AiBatchOverallStatus;
  total_count?: number;
  is_reused?: boolean;
  force_regenerate?: boolean;
  test_only?: boolean;
  non_test_product_ids?: string[];
  conflicting_product_ids?: string[];
  created_at?: string;
  error?: string;
  error_code?: string;
  message?: string;
}

// get_ai_product_draft_batch / get_ai_batch_schedule の items[] 要素
export interface AiBatchItem {
  product_id?: string;
  product_name?: string;
  status?: string;
  draft_id?: string | null;
  draft_version?: number | null;
  model_name?: string | null;
  error_code?: string | null;
  error_message?: string | null;
  retry_count?: number;
  // GAS v102以降: 提案価格・価格根拠（candidate.price_note）・解析に使った画像
  proposed_price?: number | null;
  price_note?: string | null;
  // GAS v103: 価格根拠の種別。"cost_markup_floor" は「原価上乗せ下限」を採用したことを示す。
  price_basis?: string | null;
  source_image_ids?: string[];
}

export interface AiBatchExcludedItem {
  product_id: string;
  product_name: string;
  error_code: string;
  error_message: string;
}

export interface AiBatchScheduleSummary {
  schedule_id: string;
  request_id: string;
  schedule_status: string;
  overall_status: AiBatchOverallStatus;
  can_cancel: boolean;
  all_excluded?: boolean;
  test_only: boolean;
  scheduled_at: string;
  scheduled_at_jst?: string | null;
  started_at?: string | null;
  cancelled_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  batch_id: string | null;
  min_cost_markup_rate: number;
  cost_markup_multiplier?: number;
  total_reserved_count: number;
  eligible_count: number;
  completed_count: number;
  failed_count: number;
  processing_count: number;
  pending_count: number;
  excluded_count: number;
  dispatch_retry_count?: number;
  next_dispatch_retry_at?: string | null;
  dispatch_error_code?: string | null;
  dispatch_error_message?: string | null;
  product_ids: string[];
  excluded_items: AiBatchExcludedItem[];
}

export interface AiBatchScheduleDetailResponse extends AiBatchScheduleSummary {
  success: boolean;
  is_reused?: boolean;
  force_regenerate?: boolean;
  conflicting_product_ids?: string[];
  items?: AiBatchItem[];
  error?: string;
  error_code?: string;
  message?: string;
}

export interface AiBatchScheduleListResponse {
  success: boolean;
  test_only: boolean;
  count: number;
  schedules: AiBatchScheduleSummary[];
  error?: string;
  error_code?: string;
  message?: string;
}

// バックエンド確定形状: run_type は "lite"、execution_mode は "lite" / "standard"
export type AiBatchRunType = "immediate" | "scheduled" | "light" | "lite";

export interface AiBatchRunSummary {
  run_key: string;
  run_type: AiBatchRunType;
  schedule_id: string | null;
  batch_id: string | null;
  job_source: string;
  /** 実行モード（"lite" = ライト版 / "standard" = 通常版）。ライト版判定の推奨キー */
  execution_mode?: string | null;
  /** ライト版ジョブの識別子（通常版では未設定） */
  run_id?: string | null;
  overall_status: AiBatchOverallStatus;
  is_active: boolean;
  can_cancel: boolean;
  all_excluded?: boolean;
  test_only: boolean;
  force_regenerate?: boolean;
  scheduled_at: string | null;
  scheduled_at_jst?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  created_at_jst?: string | null;
  updated_at: string;
  total_count: number;
  eligible_count: number;
  completed_count: number;
  failed_count: number;
  processing_count: number;
  pending_count: number;
  excluded_count: number;
  /** ライト版のスキップ件数（通常版では未設定） */
  skipped_count?: number;
  /** 処理済み件数（実行全体の集計） */
  processed_count?: number;
  min_cost_markup_rate: number;
  dispatch_error_message?: string | null;
}

// ===== 実行履歴の商品別明細（GET /ai-batches/<batch_id>）=====
export type AiBatchLightRunItemStatus =
  | "success"
  | "failed"
  | "skipped"
  | "pending";

export interface AiBatchLightRunItem {
  product_id: string;
  product_name: string;
  status: AiBatchLightRunItemStatus;
  reason: string;
}

export interface AiBatchLightRunDetail {
  run_key: string;
  total_count: number;
  success_count: number;
  failed_count: number;
  skipped_count: number;
  pending_count: number;
  /** 処理済み件数（実行全体の集計） */
  processed_count?: number;
  items: AiBatchLightRunItem[];
}

export interface AiBatchRunListResponse {
  success: boolean;
  test_only: boolean;
  count: number;
  runs: AiBatchRunSummary[];
  error?: string;
  error_code?: string;
  message?: string;
}

// get_ai_product_draft_batch の応答
export interface AiBatchProgressResponse {
  success: boolean;
  batch_id?: string;
  request_id?: string;
  status?: AiBatchOverallStatus;
  total_count?: number;
  completed_count?: number;
  failed_count?: number;
  processing_count?: number;
  created_at?: string;
  updated_at?: string;
  completed_at?: string | null;
  items?: AiBatchItem[];
  error?: string;
  error_code?: string;
  message?: string;
}

// retry_ai_product_draft_batch の応答（契約 2.3）
export interface AiBatchRetryResponse {
  success: boolean;
  batch_id?: string;
  request_id?: string;
  status?: AiBatchOverallStatus;
  total_count?: number;
  retried_count?: number;
  completed_count?: number;
  failed_count?: number;
  is_reused?: boolean;
  test_only?: boolean;
  non_test_product_ids?: string[];
  updated_at?: string;
  error?: string;
  error_code?: string;
  message?: string;
}

// 画面表示用の商品別アイテム
export interface AiBatchDisplayItem {
  product_id: string;
  product_name: string;
  status: AiBatchItemStatus;
  retry_count: number;
  error_code: string | null;
  error_message: string | null;
  // 契約の商品別応答（get_ai_product_draft_batch）に完了時に返る draft 識別子。
  // 進捗表示・商品詳細への導線の補助に使う（表示名の生成には使わない）。
  draft_id?: string | null;
  draft_version?: number | null;
  // GAS が返す提案価格と価格根拠（相場より原価上乗せ下限を優先した場合の理由も含む）
  proposed_price?: number | null;
  price_note?: string | null;
  // GAS v103: 価格根拠の種別（"cost_markup_floor" = 原価上乗せ下限を採用）
  price_basis?: string | null;
}

export const CATEGORY_LABELS: Record<string, string> = {
  sneaker: "スニーカー",
  jewelry: "ジュエリー",
  pokemon_card: "ポケモンカード",
  apparel: "アパレル",
  fashion_goods: "ファッション小物",
  other: "その他",
};

export const PUBLISH_STATUS_LABELS: Record<string, string> = {
  draft: "下書き",
  published: "公開中",
  hidden: "非公開",
};

export const INVENTORY_STATUS_LABELS: Record<string, string> = {
  in_stock: "在庫あり",
  reserved: "取り置き",
  sold: "売却済み",
};

export const RECORD_STATUS_LABELS: Record<string, string> = {
  active: "通常管理",
  archived: "アーカイブ済み",
};

// Square連携の有無（一覧で一目で分かるように表示する）
export const SQUARE_LINK_LABELS = {
  linked: "Square連携済み",
  unlinked: "Square未連携",
} as const;