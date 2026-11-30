import { useState } from "react";
import {
  DEFAULT_PARSE_RULE_PRESET,
  PARSE_ROLE_LABELS,
  PARSE_ROLE_OPTIONS,
  isDefaultPreset,
  type BulkImportParseRole,
  type ParsePreviewRow,
  type ParseRulePreset,
} from "../lib/parseRule";

interface StepParseRuleProps {
  sampleFiles: string[];
  sampleState: "idle" | "loading" | "error";
  sampleError: string;
  onReloadSamples: () => void;
  delimiter: string;
  onDelimiterChange: (value: string) => void;
  roles: BulkImportParseRole[];
  onRoleChange: (index: number, role: BulkImportParseRole) => void;
  previewRows: ParsePreviewRow[];
  presets: ParseRulePreset[];
  presetName: string;
  onPresetNameChange: (value: string) => void;
  onSavePreset: () => void;
  onApplyPreset: (name: string) => void;
  onDeletePreset: (name: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export default function StepParseRule({
  sampleFiles,
  sampleState,
  sampleError,
  onReloadSamples,
  delimiter,
  onDelimiterChange,
  roles,
  onRoleChange,
  previewRows,
  presets,
  presetName,
  onPresetNameChange,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onBack,
  onNext,
}: StepParseRuleProps) {
  const invalidCount = previewRows.filter((row) => !row.valid).length;
  // 無視以外の役割が1つ以上あるか（すべて無視だと項目を判定できない）
  const hasEffectiveRole = roles.some((role) => role !== "ignore");
  // 選択中のプリセット（削除・適用の対象を1つに絞る）
  // 初期状態ではアプリ組み込みの初期プリセットを選択しておく
  const [selectedPreset, setSelectedPreset] = useState(
    DEFAULT_PARSE_RULE_PRESET.name
  );
  const isDefaultSelected = isDefaultPreset(selectedPreset);

  return (
    <div className="flex flex-col gap-3">
      <div className="ui-card rounded-lg p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-foreground-700">プリセット</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <select
                aria-label="保存済みプリセット"
                value={selectedPreset}
                onChange={(event) => {
                  setSelectedPreset(event.target.value);
                  if (event.target.value) onApplyPreset(event.target.value);
                }}
                className="bis-field w-full sm:w-[264px]"
              >
                <option value="">プリセットを選択</option>
                {presets.map((preset) => (
                  <option key={preset.name} value={preset.name}>
                    {isDefaultPreset(preset.name)
                      ? `${preset.name}（初期プリセット）`
                      : preset.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={presetName}
                onChange={(event) => onPresetNameChange(event.target.value)}
                placeholder="プリセット名"
                maxLength={40}
                className="bis-field w-[160px]"
                aria-label="プリセット名"
              />
              <button
                type="button"
                onClick={onSavePreset}
                disabled={presetName.trim() === "" || !hasEffectiveRole}
                className="bis-btn bis-btn-secondary bis-btn-sm"
              >
                保存
              </button>
              {selectedPreset !== "" && (
                <button
                  type="button"
                  onClick={() => {
                    onDeletePreset(selectedPreset);
                    setSelectedPreset("");
                  }}
                  disabled={isDefaultSelected}
                  title={
                    isDefaultSelected
                      ? "初期プリセットは削除できません"
                      : undefined
                  }
                  className={`bis-btn bis-btn-ghost bis-btn-sm ${
                    isDefaultSelected
                      ? "cursor-not-allowed opacity-50"
                      : "cursor-pointer"
                  }`}
                >
                  削除
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-500">
              {"「"}
              {DEFAULT_PARSE_RULE_PRESET.name}
              {"」はアプリに組み込まれた初期プリセットです（削除できません）。"}
              {"編集して別名で保存すると、自分用のプリセットとして追加されます。"}
            </p>
          </div>
        </div>
      </div>

      <div className="ui-card rounded-lg p-4 md:p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[200px_minmax(0,1fr)]">
          <div>
            <label
              htmlFor="bulk-import-delimiter"
              className="text-[12px] font-medium text-foreground-700"
            >
              区切り文字
            </label>
            <input
              id="bulk-import-delimiter"
              type="text"
              value={delimiter}
              onChange={(event) => onDelimiterChange(event.target.value)}
              maxLength={3}
              className="bis-field mt-1.5 w-full"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-foreground-700">
                サンプルファイル
              </p>
              <button
                type="button"
                onClick={onReloadSamples}
                disabled={sampleState === "loading"}
                className="bis-btn bis-btn-ghost bis-btn-sm"
              >
                {sampleState === "loading" ? "取得中..." : "再取得"}
              </button>
            </div>
            {sampleState === "error" ? (
              <p className="mt-1.5 break-words text-[11.5px] leading-relaxed text-amber-800">
                サンプルを取得できませんでした。{sampleError}
              </p>
            ) : sampleFiles.length === 0 ? (
              <p className="mt-1.5 text-[11.5px] text-foreground-500">
                {sampleState === "loading"
                  ? "サンプルを取得しています。"
                  : "サンプルがありません。区切り文字と役割を指定してください。"}
              </p>
            ) : (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {sampleFiles.slice(0, 8).map((file) => (
                  <li
                    key={file}
                    className="max-w-full truncate rounded border border-background-200 bg-background-50 px-1.5 py-1 font-mono text-[11px] leading-none text-foreground-600"
                    title={file}
                  >
                    {file}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="ui-card rounded-lg p-4 md:p-5">
        <p className="text-[12px] font-medium text-foreground-700">役割の割り当て</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {roles.map((role, index) => (
            <label key={index} className="min-w-0">
              <span className="block text-[11px] leading-none text-foreground-500">
                {index + 1}番目
              </span>
              <select
                value={role}
                onChange={(event) =>
                  onRoleChange(index, event.target.value as BulkImportParseRole)
                }
                aria-label={`${index + 1}番目の役割`}
                className="bis-field mt-1 w-full"
              >
                {PARSE_ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      <div className="ui-card rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-background-200 px-4 py-2.5">
          <p className="text-[12px] font-medium text-foreground-700">プレビュー</p>
          <p className="text-[11px] leading-none text-foreground-500">
            形式外れ{" "}
            <span
              className={`admin-numeric font-semibold ${
                invalidCount > 0 ? "text-amber-700" : "text-foreground-950"
              }`}
            >
              {invalidCount}
            </span>{" "}
            件 / {previewRows.length} 件
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-background-200 bg-background-50 text-left text-[11px] text-foreground-500">
                <th className="px-4 py-2 font-medium">ファイル名</th>
                {roles.map((role, index) => (
                  <th key={index} className="px-3 py-2 font-medium">
                    {PARSE_ROLE_LABELS[role]}
                  </th>
                ))}
                <th className="px-3 py-2 font-medium">形式</th>
              </tr>
            </thead>
            <tbody>
              {previewRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={roles.length + 2}
                    className="px-4 py-6 text-center text-[11.5px] text-foreground-500"
                  >
                    サンプルが取得できるとプレビューが表示されます。
                  </td>
                </tr>
              ) : (
                previewRows.map((row) => (
                  <tr
                    key={row.fileName}
                    className={`border-b border-background-200/70 last:border-b-0 ${
                      row.valid ? "" : "bg-amber-50"
                    }`}
                  >
                    <td className="max-w-[260px] truncate px-4 py-2 font-mono text-[11.5px] text-foreground-800">
                      <span title={row.fileName}>{row.fileName}</span>
                    </td>
                    {roles.map((role, index) => (
                      <td
                        key={index}
                        className="px-3 py-2 text-foreground-700"
                      >
                        {role === "ignore"
                          ? "—"
                          : (row.segments[index] ?? "—")}
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      {row.valid ? (
                        <span className="whitespace-nowrap text-[11px] text-foreground-500">
                          対象
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium leading-none text-amber-900">
                          <i className="ri-error-warning-line text-[12px]"></i>
                          形式外れ
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-between gap-2">
        <button type="button" onClick={onBack} className="bis-btn bis-btn-secondary">
          戻る
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!hasEffectiveRole}
          className="bis-btn bis-btn-primary"
        >
          事前チェックへ
          <i className="ri-arrow-right-line"></i>
        </button>
      </div>
    </div>
  );
}