import { useEffect, useState } from "react";
import { updateProductStockQuantityViaApi } from "@/config/productsApi";

interface StockQuantityPanelProps {
  productId: string;
  /** 保存済みの在庫数量（数量管理商品のみ表示される） */
  value: number;
  onSaved: (next: number) => void;
}

function extractError(data: Record<string, unknown> | null, fallback: string): string {
  if (!data) return fallback;
  for (const key of ["message", "error", "error_message", "detail"]) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return fallback;
}

/**
 * 数量管理商品（stock_quantity が NULL でない商品）の在庫数量コントロール。
 * 保存は POST /products/:id/stock-quantity。
 */
export default function StockQuantityPanel({
  productId,
  value,
  onSaved,
}: StockQuantityPanelProps) {
  const [input, setInput] = useState(String(value));
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    setInput(String(value));
  }, [value, productId]);

  const parsed = Number(input.replace(/,/g, "").trim());
  const isValid = Number.isFinite(parsed) && parsed >= 0 && Number.isInteger(parsed);
  const isChanged = isValid && parsed !== value;

  const handleSave = async () => {
    if (!isValid || !isChanged || isSaving) return;
    setIsSaving(true);
    setErrorMessage("");
    setSavedMessage("");
    try {
      const response = await updateProductStockQuantityViaApi(productId, parsed);
      let data: Record<string, unknown> | null = null;
      try {
        data = (await response.json()) as Record<string, unknown>;
      } catch {
        data = null;
      }
      if (!response.ok || data?.success === false) {
        throw new Error(extractError(data, "数量の保存に失敗しました"));
      }
      const nextRaw = data?.stock_quantity;
      const next =
        typeof nextRaw === "number" && Number.isFinite(nextRaw) ? nextRaw : parsed;
      onSaved(next);
      setInput(String(next));
      setSavedMessage("数量を保存しました");
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : "数量の保存に失敗しました"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-md border border-background-200 bg-background-50 px-3 py-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium leading-none text-foreground-500">
            数量（在庫）
          </p>
          <p className="admin-numeric mt-1.5 text-[18px] font-semibold leading-none text-foreground-950">
            {value.toLocaleString("ja-JP")}
            <span className="ml-0.5 text-[11px] font-normal text-foreground-400">
              点
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            step={1}
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setSavedMessage("");
              setErrorMessage("");
            }}
            aria-label="数量（在庫）"
            className={`bis-field w-[104px]${isValid ? "" : " is-error"}`}
          />
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!isValid || !isChanged || isSaving}
            className="bis-btn bis-btn-primary bis-btn-sm"
          >
            {isSaving ? (
              <>
                <i className="ri-loader-4-line animate-spin"></i>
                保存中
              </>
            ) : (
              "保存"
            )}
          </button>
        </div>
      </div>
      {errorMessage && (
        <p className="mt-2 break-words text-[11px] leading-relaxed text-red-700">
          {errorMessage}
        </p>
      )}
      {savedMessage && (
        <p className="mt-2 text-[11px] leading-relaxed text-foreground-600">
          {savedMessage}
        </p>
      )}
    </div>
  );
}