import type { BulkImportMatchedProduct } from "../lib/bulkImportJob";

interface ClusterMergeNoticeProps {
  /** 統合先の既存商品。 */
  matched: BulkImportMatchedProduct;
  /** このクラスタの対象枚数（除外を除いた見込み）。 */
  incomingCount: number;
  /** クラスタ側のレアリティ（比較用）。 */
  clusterRarity: string;
  /** true のとき「新規商品として作成する」が選ばれている。 */
  createAsNew: boolean;
  onChangeMode: (createAsNew: boolean) => void;
}

function formatCount(value: number | null): string {
  return value === null ? "不明" : value.toLocaleString("ja-JP");
}

/**
 * 統合先の既存商品がある場合の案内。
 * 統合予定の内容（商品名・現在庫・統合後の見込み）と、
 * 新規作成へ切り替えるスイッチをまとめて表示する。
 */
export default function ClusterMergeNotice({
  matched,
  incomingCount,
  clusterRarity,
  createAsNew,
  onChangeMode,
}: ClusterMergeNoticeProps) {
  const currentStock = matched.stockQuantity;
  const totalStock = currentStock === null ? null : currentStock + incomingCount;
  const rarityDiffers =
    Boolean(clusterRarity.trim()) &&
    Boolean(matched.rarity.trim()) &&
    clusterRarity.trim().toLowerCase() !== matched.rarity.trim().toLowerCase();

  return (
    <div
      className={`mt-2 rounded-md border px-2.5 py-2 ${
        createAsNew
          ? "border-background-200 bg-background-50"
          : "border-accent-300 bg-accent-100/60"
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold leading-none ${
            createAsNew
              ? "bg-background-200 text-foreground-600"
              : "bg-accent-500 text-background-50"
          }`}
        >
          <i
            className={`flex h-3 w-3 items-center justify-center text-[12px] ${
              createAsNew ? "ri-add-circle-line" : "ri-links-line"
            }`}
          ></i>
          {createAsNew ? "新規商品として作成" : "既存商品に統合されます"}
        </span>
        <span className="min-w-0 truncate text-[12px] font-semibold text-foreground-950">
          {matched.productName || "（商品名なし）"}
        </span>
        {matched.productId && (
          <span className="admin-numeric shrink-0 text-[11px] text-foreground-500">
            ID: {matched.productId}
          </span>
        )}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-foreground-700">
        <span>
          現在庫{" "}
          <span className="admin-numeric font-semibold text-foreground-950">
            {formatCount(currentStock)}
          </span>
          枚
        </span>
        <span className="admin-numeric">
          +{incomingCount}枚 → 合計{" "}
          <span className="font-semibold text-foreground-950">
            {formatCount(totalStock)}
          </span>
          枚
        </span>
        {matched.storageLocation && (
          <span className="min-w-0 break-words text-foreground-600">
            保管場所: {matched.storageLocation}
          </span>
        )}
      </div>

      {rarityDiffers && (
        <p className="mt-1.5 flex items-start gap-1.5 rounded border border-amber-300 bg-amber-100 px-2 py-1 text-[11px] font-medium leading-relaxed text-amber-900">
          <i className="ri-error-warning-line mt-[1px] flex h-3.5 w-3.5 shrink-0 items-center justify-center text-[13px]"></i>
          <span className="min-w-0 break-words">
            レアリティが異なります（このカード: {clusterRarity} / 統合先:{" "}
            {matched.rarity}）。同じカードか確認してください。
          </span>
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={createAsNew}
            onChange={(event) => onChangeMode(event.target.checked)}
            className="peer sr-only"
          />
          <span className="relative inline-flex h-[18px] w-[32px] shrink-0 items-center rounded-full bg-background-300 transition-colors peer-checked:bg-foreground-950 peer-focus-visible:ring-2 peer-focus-visible:ring-foreground-900/40 peer-focus-visible:ring-offset-1">
            <span
              aria-hidden="true"
              className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-transform duration-150 ${
                createAsNew ? "translate-x-[16px]" : "translate-x-[2px]"
              }`}
            ></span>
          </span>
          <span className="whitespace-nowrap text-[11.5px] font-medium text-foreground-700">
            新規商品として作成する
          </span>
        </label>
        <span className="min-w-0 text-[11px] leading-relaxed text-foreground-500">
          {createAsNew
            ? "新しい商品を作ります（既存商品の在庫は増えません）。"
            : "既存商品の在庫数と保管場所だけが増えます（商品名・価格は変わりません）。"}
        </span>
      </div>
    </div>
  );
}