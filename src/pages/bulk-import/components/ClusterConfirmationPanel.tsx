import { useEffect, useMemo, useState } from "react";
import BisImagePlaceholder from "@/components/base/BisImagePlaceholder";
import { confirmBulkImportClusters } from "../lib/bulkImportApi";
import ClusterMergeNotice from "./ClusterMergeNotice";
import type {
  BulkImportCluster,
  BulkImportJob,
} from "../lib/bulkImportJob";

interface ClusterConfig {
  action: "create" | "hold";
  name: string;
  // シリーズ名（セットの正式名称）。Gemini の推定は誤ることがあるため、
  // スタッフが確認・修正してから確定できるようにする。
  seriesName: string;
  // 作家名（イラストレーター）。AIの読み取り結果を前提に、スタッフが修正できる。
  illustrator: string;
  // 商品説明（取込時に生成された提案文）。公開前に内容を確認する。
  description: string;
  // レアリティ。シリーズ名と同じく確認・修正できる。
  rarity: string;
  price: string;
  excludeItemIds: string[];
  mergedInto: string | null;
  // 統合先の既存商品がある場合の選択。
  // false（デフォルト）＝既存商品に統合、true＝新規商品として作成。
  createAsNew: boolean;
}

function createConfig(cluster: BulkImportCluster): ClusterConfig {
  return {
    action: cluster.needsConfirmation ? "hold" : "create",
    name: cluster.cardName,
    seriesName: cluster.seriesName,
    illustrator: cluster.illustrator,
    description: cluster.description,
    rarity: cluster.rarity,
    price: "",
    excludeItemIds: [],
    mergedInto: null,
    createAsNew: false,
  };
}

interface ClusterConfirmationPanelProps {
  job: BulkImportJob;
  onConfirmed: (job: BulkImportJob) => void;
}

export default function ClusterConfirmationPanel({
  job,
  onConfirmed,
}: ClusterConfirmationPanelProps) {
  const clusters = job.clusters;
  const clustersKey = clusters.map((cluster) => cluster.clusterId).join("|");

  const [configs, setConfigs] = useState<Record<string, ClusterConfig>>({});
  const [mergeSelection, setMergeSelection] = useState<string[]>([]);
  // スタッフが「登録する／保留」を選んだグループ。未確認件数の算出に使う。
  const [decidedIds, setDecidedIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const next: Record<string, ClusterConfig> = {};
    clusters.forEach((cluster) => {
      next[cluster.clusterId] = createConfig(cluster);
    });
    setConfigs(next);
    setMergeSelection([]);
    setDecidedIds([]);
    setErrorMessage("");
    setSuccessMessage("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.jobId, clustersKey]);

  const updateConfig = (clusterId: string, patch: Partial<ClusterConfig>) => {
    setConfigs((prev) => {
      const base: ClusterConfig = prev[clusterId] ?? {
        action: "create",
        name: "",
        seriesName: "",
        illustrator: "",
        description: "",
        rarity: "",
        price: "",
        excludeItemIds: [],
        mergedInto: null,
        createAsNew: false,
      };
      return { ...prev, [clusterId]: { ...base, ...patch } };
    });
  };

  const toggleExclude = (clusterId: string, itemId: string) => {
    setConfigs((prev) => {
      const current = prev[clusterId];
      if (!current) return prev;
      const excluded = current.excludeItemIds.includes(itemId)
        ? current.excludeItemIds.filter((id) => id !== itemId)
        : [...current.excludeItemIds, itemId];
      return { ...prev, [clusterId]: { ...current, excludeItemIds: excluded } };
    });
  };

  // 登録する／保留を選んだ時点で「確認済み」として記録する。
  const handleActionChange = (clusterId: string, action: "create" | "hold") => {
    updateConfig(clusterId, { action });
    setDecidedIds((prev) =>
      prev.includes(clusterId) ? prev : [...prev, clusterId]
    );
  };

  const toggleMergeSelection = (clusterId: string) => {
    setMergeSelection((prev) =>
      prev.includes(clusterId)
        ? prev.filter((id) => id !== clusterId)
        : [...prev, clusterId]
    );
  };

  const handleMerge = () => {
    if (mergeSelection.length < 2) return;
    const [target, ...others] = mergeSelection;
    setConfigs((prev) => {
      const next = { ...prev };
      others.forEach((id) => {
        next[id] = { ...next[id], mergedInto: target };
      });
      next[target] = { ...next[target], mergedInto: null };
      return next;
    });
    setMergeSelection([]);
    setSuccessMessage("選択したクラスタを1商品に統合しました。");
  };

  const handleUnmerge = (clusterId: string) => {
    updateConfig(clusterId, { mergedInto: null });
  };

  const counts = useMemo(() => {
    let create = 0;
    let hold = 0;
    let merge = 0;
    let fresh = 0;
    clusters.forEach((cluster) => {
      const config = configs[cluster.clusterId];
      if (!config || config.mergedInto) return;
      if (config.action === "create") {
        create += 1;
        if (cluster.matchedExistingProduct && !config.createAsNew) merge += 1;
        else fresh += 1;
      } else {
        hold += 1;
      }
    });
    return { create, hold, merge, fresh };
  }, [clusters, configs]);

  // 未確認＝AIが「要確認」としたグループのうち、まだ登録する／保留を選んでいないもの。
  const undecidedCount = useMemo(() => {
    return clusters.filter((cluster) => {
      const config = configs[cluster.clusterId];
      if (!config || config.mergedInto) return false;
      return cluster.needsConfirmation && !decidedIds.includes(cluster.clusterId);
    }).length;
  }, [clusters, configs, decidedIds]);

  const handleConfirm = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const payloadClusters = clusters
        .filter((cluster) => !configs[cluster.clusterId]?.mergedInto)
        .map((cluster) => {
          const config = configs[cluster.clusterId] ?? createConfig(cluster);
          const mergedWith = clusters
            .filter((other) => configs[other.clusterId]?.mergedInto === cluster.clusterId)
            .map((other) => other.clusterId);
          const payload: Record<string, unknown> = {
            cluster_id: cluster.clusterId,
            action: config.action,
          };
          const name = config.name.trim();
          if (name) payload.name = name;
          const seriesName = config.seriesName.trim();
          if (seriesName) payload.series_name = seriesName;
          const illustrator = config.illustrator.trim();
          if (illustrator) payload.illustrator = illustrator;
          const description = config.description.trim();
          if (description) payload.description = description;
          const rarity = config.rarity.trim();
          if (rarity) payload.rarity = rarity;
          const priceText = config.price.replace(/,/g, "").trim();
          if (priceText) {
            const price = Number(priceText);
            if (Number.isFinite(price) && price >= 0) payload.price = price;
          }
          if (mergedWith.length > 0) payload.merge_with = mergedWith;
          if (config.excludeItemIds.length > 0) {
            payload.exclude_item_ids = config.excludeItemIds;
          }
          // 統合先があり「統合する」のままなら、既存商品へ在庫を加算する。
          // 複数クラスタを1商品にまとめる場合は新規作成として扱う。
          const matched = cluster.matchedExistingProduct;
          if (
            matched?.productId &&
            !config.createAsNew &&
            config.action === "create" &&
            mergedWith.length === 0
          ) {
            payload.merge_into_product_id = matched.productId;
          }
          return payload;
        });
      const updated = await confirmBulkImportClusters(job.jobId, payloadClusters);
      onConfirmed(updated);
      setSuccessMessage("内容を確定しました。");
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : "数量管理の確定に失敗しました。"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="ui-card rounded-lg px-4 py-3.5">
        <p className="text-[12px] leading-relaxed text-foreground-700">
          同じカードをまとめたグループです。内容を確認し、問題なければそのまま確定してください。
        </p>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <p className="text-[12px] text-foreground-600">
                グループ{" "}
                <span className="admin-numeric font-semibold text-foreground-950">
                  {clusters.length}
                </span>
                件
              </p>
              <p className="text-[12px] text-foreground-600">
                登録{" "}
                <span className="admin-numeric font-semibold text-foreground-950">
                  {counts.create}
                </span>{" "}
                / 保留{" "}
                <span className="admin-numeric font-semibold text-foreground-950">
                  {counts.hold}
                </span>
                {counts.merge > 0 && (
                  <span className="ml-2 text-foreground-500">
                    （新規 {counts.fresh}・既存に統合 {counts.merge}）
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {undecidedCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-[11.5px] font-medium leading-none text-amber-900">
                  <i className="ri-error-warning-line flex h-3.5 w-3.5 items-center justify-center text-[13px]"></i>
                  未確認のグループが あと {undecidedCount} 件あります
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-primary-100 px-2 py-1 text-[11.5px] font-medium leading-none text-primary-700">
                  <i className="ri-checkbox-circle-line flex h-3.5 w-3.5 items-center justify-center text-[13px]"></i>
                  すべてのグループを確認済みです
                </span>
              )}
              <span className="text-[11px] leading-relaxed text-foreground-500">
                各グループで「登録する」か「保留」を選ぶと確認済みになります。
              </span>
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMerge}
                disabled={mergeSelection.length < 2}
                className="bis-btn bis-btn-secondary bis-btn-sm"
              >
                選択した{mergeSelection.length > 0 ? mergeSelection.length : ""}件を統合
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={isSaving || clusters.length === 0}
                className="bis-btn bis-btn-primary bis-btn-sm"
              >
                {isSaving ? (
                  <>
                    <i className="ri-loader-4-line animate-spin"></i>
                    確定中...
                  </>
                ) : (
                  "確定する"
                )}
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-foreground-500 sm:text-right">
              確定すると、登録するグループごとに商品が作成または既存商品へ統合されます。
            </p>
          </div>
        </div>
      </div>

      {errorMessage && (
        <p className="break-words rounded-md bg-red-50 px-3 py-2 text-[11.5px] leading-relaxed text-red-700">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p className="break-words rounded-md bg-background-100 px-3 py-2 text-[11.5px] leading-relaxed text-foreground-700">
          {successMessage}
        </p>
      )}

      {clusters.length === 0 ? (
        <div className="ui-card rounded-lg px-4 py-10 text-center text-[12px] text-foreground-500">
          確認できるクラスタがありません。
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {clusters.map((cluster) => {
            const config = configs[cluster.clusterId] ?? createConfig(cluster);
            const mergedAway = Boolean(config.mergedInto);
            if (mergedAway) {
              const target = clusters.find((c) => c.clusterId === config.mergedInto);
              return (
                <div
                  key={cluster.clusterId}
                  className="ui-card flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-2.5"
                >
                  <p className="min-w-0 truncate text-[12px] text-foreground-500">
                    {cluster.cardName || "（判別なし）"} は「
                    {target?.cardName || config.mergedInto}」に統合されます
                  </p>
                  <button
                    type="button"
                    onClick={() => handleUnmerge(cluster.clusterId)}
                    className="bis-btn bis-btn-ghost bis-btn-sm"
                  >
                    統合を解除
                  </button>
                </div>
              );
            }
            const excludedCount = config.excludeItemIds.length;
            return (
              <div key={cluster.clusterId} className="ui-card rounded-lg p-3.5 md:p-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="flex items-start gap-3">
                    <label className="mt-1 flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={mergeSelection.includes(cluster.clusterId)}
                        onChange={() => toggleMergeSelection(cluster.clusterId)}
                        aria-label="統合するクラスタとして選択"
                        className="h-4 w-4 cursor-pointer accent-primary-500"
                      />
                    </label>
                    <div className="h-20 w-14 shrink-0 overflow-hidden rounded border border-background-200 bg-background-50">
                      {cluster.imageUrl ? (
                        <img
                          src={cluster.imageUrl}
                          alt={cluster.cardName || "代表画像"}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <BisImagePlaceholder size="sm" className="h-full w-full" />
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <p className="min-w-0 truncate text-[13px] font-semibold text-foreground-950">
                        {cluster.cardName || "（カード名なし）"}
                      </p>
                      <span className="admin-numeric shrink-0 text-[11.5px] text-foreground-500">
                        {cluster.cardNumber || "型番なし"}
                      </span>
                      <span className="admin-numeric shrink-0 text-[11.5px] text-foreground-500">
                        {cluster.setSymbol || "セット記号なし"}
                      </span>
                      <span className="shrink-0 rounded border border-background-300 px-1.5 py-0.5 text-[11px] leading-none text-foreground-600">
                        {cluster.count}枚
                        {excludedCount > 0 && `（除外 ${excludedCount}）`}
                      </span>
                    </div>

                    {cluster.boxBreakdown.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {cluster.boxBreakdown.map((box) => (
                          <span
                            key={box.label}
                            className="rounded bg-background-100 px-1.5 py-0.5 text-[11px] leading-none text-foreground-600"
                          >
                            {box.label}・{box.count}枚
                          </span>
                        ))}
                      </div>
                    )}

                    {cluster.matchedExistingProduct && (
                      <ClusterMergeNotice
                        matched={cluster.matchedExistingProduct}
                        incomingCount={Math.max(
                          0,
                          cluster.count - config.excludeItemIds.length
                        )}
                        clusterRarity={config.rarity || cluster.rarity}
                        createAsNew={config.createAsNew}
                        onChangeMode={(createAsNew) =>
                          updateConfig(cluster.clusterId, { createAsNew })
                        }
                      />
                    )}

                    {cluster.needsConfirmation && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-800">
                        <span className="shrink-0 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium leading-none text-amber-900">
                          要確認
                        </span>
                        <span className="min-w-0 break-words">
                          {cluster.reason || "判別結果を確認してください。"}
                        </span>
                      </p>
                    )}

                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="min-w-0">
                        <span className="block text-[11px] leading-none text-foreground-500">
                          商品名
                        </span>
                        <input
                          type="text"
                          value={config.name}
                          onChange={(event) =>
                            updateConfig(cluster.clusterId, {
                              name: event.target.value,
                            })
                          }
                          className="bis-field mt-1 w-full"
                        />
                      </label>
                      <label className="min-w-0">
                        <span className="block text-[11px] leading-none text-foreground-500">
                          シリーズ名
                        </span>
                        <input
                          type="text"
                          value={config.seriesName}
                          onChange={(event) =>
                            updateConfig(cluster.clusterId, {
                              seriesName: event.target.value,
                            })
                          }
                          placeholder="未入力"
                          className="bis-field mt-1 w-full"
                        />
                      </label>
                      <label className="min-w-0">
                        <span className="block text-[11px] leading-none text-foreground-500">
                          作家名
                        </span>
                        <input
                          type="text"
                          value={config.illustrator}
                          onChange={(event) =>
                            updateConfig(cluster.clusterId, {
                              illustrator: event.target.value,
                            })
                          }
                          placeholder="未入力"
                          className="bis-field mt-1 w-full"
                        />
                      </label>
                      <label className="min-w-0">
                        <span className="block text-[11px] leading-none text-foreground-500">
                          レアリティ
                        </span>
                        <input
                          type="text"
                          value={config.rarity}
                          onChange={(event) =>
                            updateConfig(cluster.clusterId, {
                              rarity: event.target.value,
                            })
                          }
                          placeholder="未入力"
                          className="bis-field mt-1 w-full"
                        />
                      </label>
                    </div>

                    <p className="mt-1 text-[10.5px] leading-relaxed text-foreground-400">
                      AIの読み取り結果です。誤りは修正してください。
                    </p>

                    <div className="mt-2 grid grid-cols-1 items-start gap-2 sm:grid-cols-[minmax(0,1fr)_128px]">
                      <label className="min-w-0">
                        <span className="block text-[11px] leading-none text-foreground-500">
                          商品説明
                        </span>
                        <textarea
                          value={config.description}
                          onChange={(event) =>
                            updateConfig(cluster.clusterId, {
                              description: event.target.value,
                            })
                          }
                          placeholder="未入力"
                          rows={3}
                          className="bis-field mt-1 min-h-[70px] w-full resize-y leading-relaxed"
                        />
                      </label>
                      <label className="min-w-0">
                        <span className="block text-[11px] leading-none text-foreground-500">
                          価格
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={config.price}
                          onChange={(event) =>
                            updateConfig(cluster.clusterId, {
                              price: event.target.value,
                            })
                          }
                          placeholder="未入力"
                          className="bis-field mt-1 w-full"
                        />
                      </label>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <div className="inline-flex items-center gap-1 rounded-full bg-background-100 p-1">
                        {(["create", "hold"] as const).map((action) => {
                          const active = config.action === action;
                          return (
                            <button
                              key={action}
                              type="button"
                              onClick={() => handleActionChange(cluster.clusterId, action)}
                              aria-pressed={active}
                              className={`h-7 cursor-pointer whitespace-nowrap rounded-full px-3 text-[11.5px] transition-colors ${
                                active
                                  ? "bg-white font-semibold text-foreground-950"
                                  : "font-medium text-foreground-600 hover:text-foreground-900"
                              }`}
                            >
                              {action === "create" ? "登録する" : "保留"}
                            </button>
                          );
                        })}
                      </div>
                      {cluster.needsConfirmation &&
                        !decidedIds.includes(cluster.clusterId) && (
                          <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium leading-none text-amber-900">
                            未確認
                          </span>
                        )}
                      <p className="text-[11px] text-foreground-400">
                        チェックしたクラスタは統合用に選択されます。
                      </p>
                    </div>

                    {cluster.items.length > 0 && (
                      <details className="group mt-2">
                        <summary className="flex cursor-pointer list-none items-center gap-1 text-[11.5px] font-medium text-foreground-600 [&::-webkit-details-marker]:hidden">
                          <i className="ri-arrow-right-s-line flex h-3.5 w-3.5 items-center justify-center transition-transform group-open:rotate-90"></i>
                          アイテム（{cluster.items.length}件）
                        </summary>
                        <ul className="mt-1.5 max-h-[180px] overflow-y-auto rounded-md border border-background-200">
                          {cluster.items.map((item, index) => {
                            const disabled = !item.itemId;
                            const excluded = item.itemId
                              ? config.excludeItemIds.includes(item.itemId)
                              : false;
                            return (
                              <li
                                key={item.itemId || `${item.fileName}-${index}`}
                                className="flex items-center gap-2 border-b border-background-200/70 px-2.5 py-1.5 last:border-b-0"
                              >
                                <label
                                  className={`flex items-center gap-1.5 text-[11px] ${
                                    disabled
                                      ? "cursor-not-allowed text-foreground-400"
                                      : "cursor-pointer text-foreground-600"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={excluded}
                                    disabled={disabled}
                                    onChange={() =>
                                      item.itemId && toggleExclude(cluster.clusterId, item.itemId)
                                    }
                                    className="h-3.5 w-3.5 accent-primary-500"
                                  />
                                  除外
                                </label>
                                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground-700">
                                  {item.fileName}
                                </span>
                                {(item.boxNumber || item.branchNumber) && (
                                  <span className="shrink-0 text-[11px] text-foreground-400">
                                    {item.boxNumber}
                                    {item.boxNumber && item.branchNumber ? "-" : ""}
                                    {item.branchNumber}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </details>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}