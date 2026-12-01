/**
 * ポケカ一括取込（Driveフォルダ）APIの応答を画面表示用に正規化する。
 *
 * 契約は { job } / { items } / { clusters } を基本に、フラット形式や data 配下の
 * ゆれも受けられるようにしておく（キー名の差異で表示が崩れないようにする）。
 */

export type BulkImportKind = "single" | "quantity";

export const BULK_IMPORT_KIND_LABELS: Record<BulkImportKind, string> = {
  single: "一点もの",
  quantity: "数量管理",
};

export type BulkImportJobStatus =
  | "queued"
  | "processing"
  | "awaiting_confirmation"
  | "completed"
  | "partially_failed"
  | "failed"
  | "cancelled"
  | "unknown";

const STATUS_ALIASES: Record<string, BulkImportJobStatus> = {
  queued: "queued",
  pending: "queued",
  accepted: "queued",
  starting: "queued",
  processing: "processing",
  running: "processing",
  analyzing: "processing",
  parsing: "processing",
  importing: "processing",
  awaiting_confirmation: "awaiting_confirmation",
  waiting_confirmation: "awaiting_confirmation",
  needs_confirmation: "awaiting_confirmation",
  pending_confirmation: "awaiting_confirmation",
  completed: "completed",
  complete: "completed",
  done: "completed",
  succeeded: "completed",
  success: "completed",
  confirmed: "completed",
  failed: "failed",
  failure: "failed",
  error: "failed",
  partially_failed: "partially_failed",
  partial_failed: "partially_failed",
  partially_failure: "partially_failed",
  cancelled: "cancelled",
  canceled: "cancelled",
};

export const BULK_IMPORT_STATUS_LABELS: Record<BulkImportJobStatus, string> = {
  queued: "受付済み",
  processing: "処理中",
  awaiting_confirmation: "確認待ち",
  completed: "完了",
  partially_failed: "一部失敗",
  failed: "失敗",
  cancelled: "取消済み",
  unknown: "状態不明",
};

export function normalizeJobStatus(value: unknown): BulkImportJobStatus {
  const key = typeof value === "string" ? value.trim().toLowerCase() : "";
  return STATUS_ALIASES[key] ?? "unknown";
}

/** ポーリングを続ける状態か（確認待ちはスタッフ操作待ちのため停止する）。 */
export function isJobRunning(status: BulkImportJobStatus): boolean {
  return status === "queued" || status === "processing";
}

export interface BulkImportProgress {
  /** 進捗の分母（総ファイル数 / 対象件数）。0 のときは率を出さない。 */
  total: number;
  /** 処理済み件数。 */
  processed: number;
  /** 0〜100 の整数。total が 0 のときは 0。 */
  percent: number;
  /** 進捗率を表示できるか（total が 1 以上）。 */
  hasPercent: boolean;
}

/**
 * ジョブの進捗を1か所で算出する。
 * バックエンドが processed_count を返す場合はそれを優先し、
 * 返らない旧ジョブは内訳（取込済み＋スキップ＋失敗）から求める。
 */
export function computeJobProgress(job: BulkImportJob): BulkImportProgress {
  const byStatusTotal = job.importedCount + job.skippedCount + job.failedCount;
  const total = job.processedCountFromApi
    ? job.targetCount || job.totalFilesCount || job.processedCount
    : Math.max(job.targetCount, byStatusTotal);
  const processed = job.processedCount;
  const hasPercent = total > 0;
  const percent = hasPercent
    ? Math.min(100, Math.max(0, Math.round((processed / total) * 100)))
    : 0;
  return { total, processed, percent, hasPercent };
}

export function normalizeImportKind(value: unknown): BulkImportKind {
  const key = typeof value === "string" ? value.trim().toLowerCase() : "";
  return key === "quantity" || key === "quantity_managed" ? "quantity" : "single";
}

export interface BulkImportJobItem {
  itemId: string;
  fileName: string;
  status: string;
  reason: string;
  boxNumber: string;
  branchNumber: string;
  productId: string;
  clusterId: string;
}

export interface BulkImportClusterItem {
  itemId: string;
  fileName: string;
  boxNumber: string;
  branchNumber: string;
  excluded?: boolean;
}

export interface BulkImportBoxCount {
  label: string;
  count: number;
}

/** 型番＋シリーズ名が一致した既存の数量管理商品（統合先）。 */
export interface BulkImportMatchedProduct {
  productId: string;
  productName: string;
  /** 統合先の現在の在庫数（不明なら null）。 */
  stockQuantity: number | null;
  /** 統合先の現在の保管場所（箱内訳テキスト）。 */
  storageLocation: string;
  /** 統合先のレアリティ（比較表示用）。 */
  rarity: string;
}

export interface BulkImportCluster {
  clusterId: string;
  imageUrl: string;
  cardName: string;
  cardNumber: string;
  setSymbol: string;
  /** シリーズ名（セットの正式名称）。Gemini の推定、またはスタッフの入力。 */
  seriesName: string;
  /** 作家名（イラストレーター）。確認前は proposed_illustrator、確定後は illustrator。 */
  illustrator: string;
  /** 商品説明（取込時に生成された提案文）。確認前は proposed_description。 */
  description: string;
  /** レアリティ。確認前は proposed_rarity、確定後は rarity。 */
  rarity: string;
  count: number;
  boxBreakdown: BulkImportBoxCount[];
  needsConfirmation: boolean;
  reason: string;
  items: BulkImportClusterItem[];
  /** 確定時の扱い（登録する／保留）。未確定・不明なら空。 */
  action: "create" | "hold" | "";
  /** 確定結果の状態（created / held / failed など、APIの生値）。 */
  resultStatus: string;
  /** 統合先の既存商品。一致する商品が無ければ null。 */
  matchedExistingProduct: BulkImportMatchedProduct | null;
  /** 確定時に既存商品へ統合されたか（結果エントリの merged_into_existing）。 */
  mergedIntoExisting: boolean;
  /** 統合後の在庫数（結果に含まれる場合のみ）。 */
  stockAfterMerge: number | null;
  /** 登録された商品（確定後に返る）。 */
  productId: string;
  productName: string;
}

export interface BulkImportJob {
  jobId: string;
  importKind: BulkImportKind;
  status: BulkImportJobStatus;
  statusRaw: string;
  folderId: string;
  storageLocationPrefix: string;
  createdAt: string;
  startedAt: string;
  finishedAt: string;
  totalFilesCount: number;
  targetCount: number;
  importedCount: number;
  skippedCount: number;
  failedCount: number;
  processedCount: number;
  /** processed_count を API が返したか（返らない場合は内訳から算出する）。 */
  processedCountFromApi: boolean;
  items: BulkImportJobItem[];
  clusters: BulkImportCluster[];
}

export interface PrecheckInvalidFile {
  fileName: string;
  reason: string;
}

export interface BulkImportPrecheckResult {
  totalFilesCount: number;
  targetCount: number;
  invalidFiles: string[];
  invalidFileDetails: PrecheckInvalidFile[];
  alreadyImportedCount: number;
  alreadyImportedFiles: string[];
  sampleFiles: string[];
}

function asString(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function toEntryArray(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value.length > 0 ? value : undefined;
  const record = asRecord(value);
  if (!record) return undefined;
  const entries = Object.values(record).filter((entry) => asRecord(entry) !== null);
  return entries.length > 0 ? entries : undefined;
}

function firstNonEmptyArray(...candidates: unknown[]): unknown[] | undefined {
  for (const candidate of candidates) {
    const entries = toEntryArray(candidate);
    if (entries) return entries;
  }
  return undefined;
}

const ITEM_FILE_NAME_KEYS = [
  "file_name",
  "fileName",
  "name",
  "filename",
  "source_file_name",
  "original_file_name",
  "source_file",
  "drive_file_name",
  "pdf_name",
  "document_name",
];

const CLUSTER_ID_KEYS = [
  "cluster_id",
  "clusterId",
  "cluster_key",
  "cluster_uuid",
  "id",
];

/** 応答内の配列を深さ優先で集める（完了後の応答形状のゆれに備える）。 */
function collectArraysDeep(
  root: unknown,
  depth: number,
  acc: unknown[][],
  seen: Set<unknown>
): void {
  if (root == null || depth > 4) return;
  if (Array.isArray(root)) {
    acc.push(root);
    root.slice(0, 100).forEach((entry) => collectArraysDeep(entry, depth + 1, acc, seen));
    return;
  }
  const record = asRecord(root);
  if (!record || seen.has(record)) return;
  seen.add(record);
  Object.values(record).forEach((value) => collectArraysDeep(value, depth + 1, acc, seen));
}

function isItemLike(value: unknown): boolean {
  const record = asRecord(value);
  if (!record) return false;
  return (
    Boolean(pick(record, ITEM_FILE_NAME_KEYS)) ||
    Boolean(pick(record, ["item_id", "itemId"]))
  );
}

function isClusterLike(value: unknown): boolean {
  const record = asRecord(value);
  if (!record) return false;
  const hasId = Boolean(pick(record, CLUSTER_ID_KEYS));
  const hasShape = Boolean(
    pick(record, [
      "representative_image_display_url",
      "representative_image_url",
      "card_name",
      "cardName",
      "box_breakdown",
      "items",
      "cluster_items",
      "item_count",
      "card_number",
      "set_symbol",
    ])
  );
  return hasId && hasShape;
}

function pickBestArray(
  candidates: unknown[][],
  predicate: (value: unknown) => boolean
): unknown[] | undefined {
  let best: unknown[] | undefined;
  let bestScore = 0;
  candidates.forEach((candidate) => {
    const score = candidate.reduce<number>(
      (total, entry) => total + (predicate(entry) ? 1 : 0),
      0
    );
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  });
  return best;
}

function pick<T extends Record<string, unknown>>(
  source: T | null,
  keys: string[]
): unknown {
  if (!source) return undefined;
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) return source[key];
  }
  return undefined;
}

function toStringList(value: unknown): string[] {
  const list = asArray(value);
  const result: string[] = [];
  list.forEach((entry) => {
    if (typeof entry === "string" && entry.trim()) {
      result.push(entry.trim());
      return;
    }
    const record = asRecord(entry);
    if (!record) return;
    const name = asString(pick(record, ["file_name", "fileName", "name"])).trim();
    if (name) result.push(name);
  });
  return result;
}

function normalizeInvalidDetails(value: unknown): PrecheckInvalidFile[] {
  return asArray(value)
    .map((entry) => {
      if (typeof entry === "string") {
        return { fileName: entry, reason: "" };
      }
      const record = asRecord(entry);
      if (!record) return null;
      const fileName = asString(
        pick(record, ["file_name", "fileName", "name"])
      ).trim();
      if (!fileName) return null;
      return {
        fileName,
        reason: asString(
          pick(record, ["reason", "error_message", "message", "detail"])
        ).trim(),
      };
    })
    .filter((entry): entry is PrecheckInvalidFile => entry !== null);
}

/** 事前チェック応答の正規化。 */
export function normalizePrecheck(
  payload: Record<string, unknown>
): BulkImportPrecheckResult {
  const data = asRecord(payload.data) ?? payload;
  const invalidFiles = toStringList(
    pick(data, ["invalid_files", "invalidFiles"])
  );
  const invalidDetails = normalizeInvalidDetails(
    pick(data, ["invalid_file_details", "invalidFileDetails"])
  );
  invalidDetails.forEach((detail) => {
    if (!invalidFiles.includes(detail.fileName)) invalidFiles.push(detail.fileName);
  });
  return {
    totalFilesCount:
      asNumber(pick(data, ["total_files_count", "totalFilesCount", "total_count"])) ?? 0,
    targetCount:
      asNumber(pick(data, ["target_count", "targetCount", "eligible_count"])) ?? 0,
    invalidFiles,
    invalidFileDetails: invalidDetails,
    alreadyImportedCount:
      asNumber(
        pick(data, [
          "already_imported_count",
          "alreadyImportedCount",
          "imported_count",
        ])
      ) ?? 0,
    alreadyImportedFiles: toStringList(
      pick(data, ["already_imported_files", "alreadyImportedFiles"])
    ),
    sampleFiles: toStringList(pick(data, ["sample_files", "sampleFiles"])),
  };
}

function normalizeJobItem(value: unknown): BulkImportJobItem | null {
  const record = asRecord(value);
  if (!record) return null;
  const fileName = asString(pick(record, ITEM_FILE_NAME_KEYS)).trim();
  const itemId = asString(pick(record, ["item_id", "itemId", "id"])).trim();
  const rawStatus = asString(pick(record, ["status", "state", "result"])).trim();
  const rawProductId = asString(pick(record, ["product_id", "productId"])).trim();
  // 完了後はファイル名やアイテムIDを持たず、商品IDと結果だけを返す場合がある。
  if (!fileName && !itemId && !rawProductId && !rawStatus) return null;
  return {
    itemId,
    fileName,
    status: rawStatus,
    reason: asString(
      pick(record, [
        "error_message",
        "reason",
        "message",
        "detail",
        "skip_reason",
        "failure_reason",
        "error_detail",
      ])
    ).trim(),
    boxNumber: asString(pick(record, ["box_number", "boxNumber", "box"])).trim(),
    branchNumber: asString(
      pick(record, ["branch_number", "branchNumber", "branch"])
    ).trim(),
    productId: rawProductId,
    clusterId: asString(
      pick(record, ["cluster_id", "clusterId", "cluster", "cluster_key"])
    ).trim(),
  };
}

function normalizeBoxBreakdown(
  value: unknown,
  fallbackItems: BulkImportClusterItem[]
): BulkImportBoxCount[] {
  const rows = asArray(value)
    .map((entry) => {
      const record = asRecord(entry);
      if (!record) return null;
      const label = asString(
        pick(record, ["box_number", "boxNumber", "label", "box", "name"])
      ).trim();
      const count = asNumber(pick(record, ["count", "item_count", "quantity"])) ?? 0;
      if (!label) return null;
      return { label, count };
    })
    .filter((entry): entry is BulkImportBoxCount => entry !== null);
  if (rows.length > 0) return rows;

  // { "1": 3, "2": 5 } のようなオブジェクト形式にも対応する。
  const mapRecord = asRecord(value);
  if (mapRecord) {
    const mapped = Object.entries(mapRecord)
      .map(([label, count]) => {
        const parsed =
          asNumber(count) ??
          asNumber(pick(asRecord(count), ["count", "item_count", "quantity"]));
        if (!label.trim() || parsed === null) return null;
        return { label: label.trim(), count: parsed };
      })
      .filter((entry): entry is BulkImportBoxCount => entry !== null);
    if (mapped.length > 0) return mapped;
  }

  const map = new Map<string, number>();
  fallbackItems.forEach((item) => {
    if (item.excluded) return;
    const label = item.boxNumber || "箱番なし";
    map.set(label, (map.get(label) ?? 0) + 1);
  });
  return Array.from(map.entries()).map(([label, count]) => ({ label, count }));
}

function normalizeMatchedProduct(
  value: unknown
): BulkImportMatchedProduct | null {
  const record = asRecord(value);
  if (!record) return null;
  const productId = asString(
    pick(record, ["product_id", "productId", "id"])
  ).trim();
  const productName = asString(
    pick(record, ["product_name", "productName", "name", "title"])
  ).trim();
  if (!productId && !productName) return null;
  return {
    productId,
    productName,
    stockQuantity: asNumber(
      pick(record, ["stock_quantity", "stockQuantity", "stock", "quantity"])
    ),
    storageLocation: asString(
      pick(record, [
        "storage_location",
        "storageLocation",
        "box_breakdown",
        "boxBreakdown",
      ])
    ).trim(),
    rarity: asString(pick(record, ["rarity", "proposed_rarity"])).trim(),
  };
}

function normalizeCluster(value: unknown): BulkImportCluster | null {
  const record = asRecord(value);
  if (!record) return null;
  const productId = asString(
    pick(record, [
      "product_id",
      "productId",
      "created_product_id",
      "result_product_id",
      "imported_product_id",
    ])
  ).trim();
  const clusterId =
    asString(pick(record, CLUSTER_ID_KEYS)).trim() ||
    (productId ? `product_${productId}` : "");
  if (!clusterId) return null;
  const items = asArray(pick(record, ["items", "cluster_items"]))
    .map((entry) => {
      const item = asRecord(entry);
      if (!item) return null;
      return {
        itemId: asString(pick(item, ["item_id", "itemId", "id"])).trim(),
        fileName: asString(
          pick(item, [
            "file_name",
            "fileName",
            "name",
            "source_file_name",
            "original_file_name",
          ])
        ).trim(),
        boxNumber: asString(
          pick(item, ["box_number", "boxNumber", "box"])
        ).trim(),
        branchNumber: asString(
          pick(item, ["branch_number", "branchNumber", "branch"])
        ).trim(),
        excluded: Boolean(pick(item, ["excluded", "is_excluded"])),
      } as BulkImportClusterItem;
    })
    .filter((item): item is BulkImportClusterItem => item !== null);

  const needsConfirmationRaw = pick(record, [
    "needs_confirmation",
    "needsConfirmation",
    "requires_confirmation",
  ]);
  const confirmationStatus = asString(
    pick(record, ["confirmation_status", "confirmationStatus"])
  ).toLowerCase();
  const reasons = asArray(pick(record, ["confirmation_reasons", "reasons"]))
    .map((entry) => asString(entry).trim())
    .filter(Boolean);
  const reason =
    asString(
      pick(record, [
        "confirmation_reason",
        "reason",
        "needs_confirmation_reason",
        "message",
      ])
    ).trim() || reasons.join(" / ");

  const resultStatus = asString(
    pick(record, ["status", "result_status", "state", "confirm_status", "decision_status"])
  ).trim();
  const actionRaw = asString(
    pick(record, ["action", "decision", "cluster_action", "import_action"])
  ).toLowerCase();
  const statusKey = resultStatus.toLowerCase();
  let action: BulkImportCluster["action"] = "";
  if (/\bhold|hold_|pending|保留|skip/.test(actionRaw) || /\bhold|held|pending|保留|skip/.test(statusKey)) {
    action = "hold";
  } else if (
    /creat|register|import|approve|登録/.test(actionRaw) ||
    /creat|register|import|success|done|confirmed|complete|登録/.test(statusKey)
  ) {
    action = "create";
  }

  return {
    clusterId,
    imageUrl: asString(
      pick(record, [
        "representative_image_display_url",
        "representative_image_url",
        "image_display_url",
        "image_url",
      ])
    ).trim(),
    // 確定後の応答は判別名を proposed_* で返すため、確認画面と同じ情報を出せるよう
    // proposed_name / proposed_set_code / proposed_collection_number も参照する。
    cardName: asString(
      pick(record, ["proposed_name", "card_name", "cardName", "name"])
    ).trim(),
    cardNumber: asString(
      pick(record, [
        "proposed_collection_number",
        "proposed_card_number",
        "card_number",
        "cardNumber",
        "model_number",
        "number",
      ])
    ).trim(),
    setSymbol: asString(
      pick(record, [
        "proposed_set_code",
        "set_symbol",
        "setSymbol",
        "set_code",
        "setSymbolCode",
      ])
    ).trim(),
    // シリーズ名（セットの正式名称）。確認前は proposed_series_name、
    // 確定後は series_name で返るため両方を参照する。
    seriesName: asString(
      pick(record, ["proposed_series_name", "series_name", "seriesName"])
    ).trim(),
    // 作家名・商品説明・レアリティも series_name と同じく、
    // 確認前は proposed_* 、確定後は素のキーで返るため両方を参照する。
    illustrator: asString(
      pick(record, [
        "proposed_illustrator",
        "illustrator",
        "proposed_artist",
        "artist",
      ])
    ).trim(),
    description: asString(
      pick(record, [
        "proposed_description",
        "description",
        "proposed_product_description",
      ])
    ).trim(),
    rarity: asString(pick(record, ["proposed_rarity", "rarity"])).trim(),
    count:
      asNumber(pick(record, ["count", "item_count", "card_count", "quantity"])) ??
      items.filter((item) => !item.excluded).length,
    boxBreakdown: normalizeBoxBreakdown(
      pick(record, ["box_breakdown", "boxes", "box_counts"]),
      items
    ),
    needsConfirmation:
      needsConfirmationRaw !== undefined
        ? Boolean(needsConfirmationRaw)
        : confirmationStatus === "required" ||
          confirmationStatus === "pending" ||
          Boolean(reason),
    reason,
    items,
    action,
    resultStatus,
    matchedExistingProduct: normalizeMatchedProduct(
      pick(record, ["matched_existing_product", "matchedExistingProduct"])
    ),
    mergedIntoExisting: Boolean(
      pick(record, ["merged_into_existing", "mergedIntoExisting"])
    ),
    stockAfterMerge: asNumber(
      pick(record, [
        "stock_quantity",
        "stockQuantity",
        "stock_after_merge",
        "merged_stock_quantity",
        "result_stock_quantity",
        "total_stock_quantity",
      ])
    ),
    productId,
    productName: asString(
      pick(record, ["product_name", "productName", "created_product_name"])
    ).trim(),
  };
}

/** ジョブ詳細応答の正規化。 */
export function normalizeBulkImportJob(
  payload: Record<string, unknown>,
  fallbackJobId = ""
): BulkImportJob {
  const data = asRecord(payload.data);
  const job =
    asRecord(payload.job) ??
    asRecord(data?.job) ??
    data ??
    payload;

  const statusRaw = asString(pick(job, ["status", "state", "job_status"])).trim();

  // GET /bulk-imports/:id は { success, job, items, clusters } の形で、
  // items と clusters は job ではなく応答のトップレベルに並ぶ。
  // job 側に入っている形式にも引き続き対応できるよう、両方を見る。
  const arrays: unknown[][] = [];
  collectArraysDeep(payload, 0, arrays, new Set<unknown>());

  const itemsSource =
    firstNonEmptyArray(
      pick(job, [
        "items",
        "files",
        "job_items",
        "import_items",
        "processed_items",
      ]),
      payload.items,
      payload.files,
      data?.items,
      data?.files
    ) ?? pickBestArray(arrays, isItemLike);
  const clustersSource =
    firstNonEmptyArray(
      pick(job, [
        "clusters",
        "cluster_list",
        "cluster_results",
        "confirmed_clusters",
      ]),
      payload.clusters,
      payload.cluster_results,
      data?.clusters,
      data?.cluster_results
    ) ?? pickBestArray(arrays, isClusterLike);

  let items = asArray(itemsSource)
    .map(normalizeJobItem)
    .filter((item): item is BulkImportJobItem => item !== null);
  let clusters = asArray(clustersSource)
    .map(normalizeCluster)
    .filter((cluster): cluster is BulkImportCluster => cluster !== null);

  const itemsById = new Map<string, BulkImportJobItem>();
  items.forEach((item) => {
    if (item.itemId) itemsById.set(item.itemId, item);
  });

  clusters.forEach((cluster) => {
    // クラスタ内アイテムが item_id だけの場合は、アイテム一覧からファイル名等を補う。
    cluster.items.forEach((clusterItem) => {
      const source = clusterItem.itemId ? itemsById.get(clusterItem.itemId) : undefined;
      if (!source) return;
      if (!clusterItem.fileName) clusterItem.fileName = source.fileName;
      if (!clusterItem.boxNumber) clusterItem.boxNumber = source.boxNumber;
      if (!clusterItem.branchNumber) clusterItem.branchNumber = source.branchNumber;
    });
    cluster.items = cluster.items.filter(
      (clusterItem) => Boolean(clusterItem.itemId || clusterItem.fileName)
    );
  });

  // クラスタ内のアイテムが別配列（items の cluster_id）で返る形にも対応する。
  clusters.forEach((cluster) => {
    if (cluster.items.length > 0) return;
    cluster.items = items
      .filter((item) => item.clusterId === cluster.clusterId)
      .map((item) => ({
        itemId: item.itemId,
        fileName: item.fileName,
        boxNumber: item.boxNumber,
        branchNumber: item.branchNumber,
      }));
    if (cluster.count === 0 && cluster.items.length > 0) {
      cluster.count = cluster.items.length;
    }
  });

  // クラスタだけが返る応答では、明細をクラスタ内アイテムから組み立てる。
  if (items.length === 0 && clusters.length > 0) {
    const seenItemIds = new Set<string>();
    clusters.forEach((cluster) => {
      cluster.items.forEach((clusterItem) => {
        const key = clusterItem.itemId || clusterItem.fileName;
        if (!key || seenItemIds.has(key)) return;
        seenItemIds.add(key);
        items.push({
          itemId: clusterItem.itemId,
          fileName: clusterItem.fileName,
          status: cluster.action === "hold" ? "held" : "imported",
          reason: "",
          boxNumber: clusterItem.boxNumber,
          branchNumber: clusterItem.branchNumber,
          productId: cluster.productId,
          clusterId: cluster.clusterId,
        });
      });
    });
  }

  // 明細に cluster_id が付いている場合は、クラスタが返らなくても組み立てる。
  if (clusters.length === 0) {
    const grouped = new Map<string, BulkImportJobItem[]>();
    items.forEach((item) => {
      if (!item.clusterId) return;
      const list = grouped.get(item.clusterId) ?? [];
      list.push(item);
      grouped.set(item.clusterId, list);
    });
    clusters = Array.from(grouped.entries()).map(([clusterId, group]) => {
      const clusterItems: BulkImportClusterItem[] = group.map((item) => ({
        itemId: item.itemId,
        fileName: item.fileName,
        boxNumber: item.boxNumber,
        branchNumber: item.branchNumber,
      }));
      return {
        clusterId,
        imageUrl: "",
        cardName: "",
        cardNumber: "",
        setSymbol: "",
        seriesName: "",
        illustrator: "",
        description: "",
        rarity: "",
        count: clusterItems.length,
        boxBreakdown: normalizeBoxBreakdown(undefined, clusterItems),
        needsConfirmation: false,
        reason: "",
        items: clusterItems,
        action: "",
        resultStatus: "",
        matchedExistingProduct: null,
        mergedIntoExisting: false,
        stockAfterMerge: null,
        productId: group.find((item) => item.productId)?.productId ?? "",
        productName: "",
      };
    });
  }

  const totalFilesCount =
    asNumber(pick(job, ["total_files_count", "totalFilesCount", "total_count"])) ??
    items.length;
  const importedCount =
    asNumber(
      pick(job, ["imported_count", "importedCount", "success_count", "completed_count"])
    ) ?? items.filter((item) => /success|imported|completed/i.test(item.status)).length;
  const skippedCount =
    asNumber(pick(job, ["skipped_count", "skippedCount"])) ??
    items.filter((item) => /skip|excluded/i.test(item.status)).length;
  const failedCount =
    asNumber(pick(job, ["failed_count", "failedCount", "error_count"])) ??
    items.filter((item) => /fail|error/i.test(item.status)).length;
  // バックエンドが処理済み件数を返す場合はその値を優先し、
  // 返らない場合だけ従来の内訳（取込済み＋スキップ＋失敗）から算出する。
  const processedFromApi = asNumber(
    pick(job, ["processed_count", "processedCount"])
  );
  const breakdownTotal = importedCount + skippedCount + failedCount;
  // processed_count 導入前に実行されたジョブは 0 のまま返る。
  // 内訳が1件以上あるのに processed_count が 0 の場合は従来計算を使う
  // （新規ジョブは1件でも進めば 1 以上になるため、この条件は起こり得ない）。
  const useApiProcessed =
    processedFromApi !== null && !(processedFromApi === 0 && breakdownTotal >= 1);

  return {
    jobId:
      asString(pick(job, ["job_id", "jobId", "id", "run_id"])).trim() ||
      fallbackJobId,
    importKind: normalizeImportKind(pick(job, ["import_kind", "kind", "type"])),
    status: normalizeJobStatus(statusRaw),
    statusRaw,
    folderId: asString(pick(job, ["folder_id", "folderId"])).trim(),
    storageLocationPrefix: asString(
      pick(job, ["storage_location_prefix", "storageLocationPrefix"])
    ).trim(),
    createdAt: asString(pick(job, ["created_at", "createdAt"])).trim(),
    startedAt: asString(pick(job, ["started_at", "startedAt"])).trim(),
    finishedAt: asString(
      pick(job, ["finished_at", "finishedAt", "completed_at"])
    ).trim(),
    totalFilesCount,
    targetCount:
      asNumber(pick(job, ["target_count", "targetCount", "eligible_count"])) ??
      totalFilesCount,
    importedCount,
    skippedCount,
    failedCount,
    processedCount: useApiProcessed ? (processedFromApi as number) : breakdownTotal,
    processedCountFromApi: useApiProcessed,
    items,
    clusters,
  };
}

/** 履歴一覧の応答からジョブ配列を取り出す。 */
export function normalizeBulkImportJobList(
  payload: Record<string, unknown>
): BulkImportJob[] {
  const data = asRecord(payload.data);
  const candidates = [
    payload.jobs,
    payload.items,
    payload.bulk_imports,
    data?.jobs,
    data?.items,
    data?.bulk_imports,
    Array.isArray(payload) ? payload : undefined,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate
        .map((entry, index) =>
          normalizeBulkImportJob(
            asRecord(entry) ? (entry as Record<string, unknown>) : {},
            String(index)
          )
        )
        .filter((job) => job.jobId !== "");
    }
  }
  return [];
}

/** 受付前に発行する冪等キー。 */
export function createBulkImportRequestId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return `BULK_${crypto.randomUUID()}`;
    }
  } catch {
    // フォールバックへ
  }
  return `BULK_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** 入力されたDriveフォルダ（URLまたはID）をリクエスト項目へ変換する。 */
export function buildFolderPayload(input: string): Record<string, string> {
  const value = input.trim();
  if (!value) return {};
  if (/^https?:\/\//i.test(value) || value.includes("/")) {
    return { folder_url: value };
  }
  return { folder_id: value };
}