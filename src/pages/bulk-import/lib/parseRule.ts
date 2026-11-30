/**
 * ポケカ一括取込のファイル名解析ルール。
 *
 * ファイル名を区切り文字で分割し、左から順に役割（箱番・枝番・連番・日付・ラベル・無視）を
 * 割り当てる。プレビュー表とプリセット（localStorage）をここに集約する。
 */

export type BulkImportParseRole =
  | "box"
  | "branch"
  | "seq"
  | "date"
  | "label"
  | "ignore";

export const PARSE_ROLE_LABELS: Record<BulkImportParseRole, string> = {
  box: "箱番",
  branch: "枝番",
  seq: "連番",
  date: "日付",
  label: "ラベル",
  ignore: "無視",
};

export const PARSE_ROLE_OPTIONS: {
  value: BulkImportParseRole;
  label: string;
}[] = (
  ["box", "branch", "seq", "date", "label", "ignore"] as BulkImportParseRole[]
).map((value) => ({ value, label: PARSE_ROLE_LABELS[value] }));

function isParseRole(value: unknown): value is BulkImportParseRole {
  return (
    typeof value === "string" &&
    (PARSE_ROLE_OPTIONS as { value: string }[]).some((o) => o.value === value)
  );
}

/** 区切り文字で分割した1ファイル分のプレビュー。 */
export interface ParsePreviewRow {
  fileName: string;
  segments: string[];
  /** 役割ごとの値（無視・空欄は含めない） */
  values: Partial<Record<BulkImportParseRole, string>>;
  /** 区切りの個数と役割の個数が一致しない、必須の値が空 などは形式外れ */
  valid: boolean;
}

/** 拡張子を除いたファイル名を返す（解析は拡張子を除いた部分で行う）。 */
export function stripExtension(fileName: string): string {
  const index = fileName.lastIndexOf(".");
  return index > 0 ? fileName.slice(0, index) : fileName;
}

/** ファイル名を区切り文字で分割する（区切りが空のときは1要素）。 */
export function splitFileName(fileName: string, delimiter: string): string[] {
  const base = stripExtension(fileName);
  if (!delimiter) return [base];
  return base.split(delimiter);
}

/** サンプルから決まる区切りの個数（最大）に合わせて役割の数を調整する。 */
export function fitRoles(
  roles: BulkImportParseRole[],
  count: number
): BulkImportParseRole[] {
  if (count <= 0) return roles;
  if (roles.length === count) return roles;
  const next = roles.slice(0, count);
  while (next.length < count) next.push("ignore");
  return next;
}

/** サンプルファイル名の分割数の最大値。 */
export function detectSegmentCount(
  sampleFiles: string[],
  delimiter: string
): number {
  if (sampleFiles.length === 0) return 0;
  return sampleFiles.reduce(
    (max, file) => Math.max(max, splitFileName(file, delimiter).length),
    0
  );
}

/** プレビュー行を作る（形式外れは valid=false）。 */
export function buildPreviewRows(
  sampleFiles: string[],
  delimiter: string,
  roles: BulkImportParseRole[]
): ParsePreviewRow[] {
  return sampleFiles.map((fileName) => {
    const segments = splitFileName(fileName, delimiter);
    const values: Partial<Record<BulkImportParseRole, string>> = {};
    let valid = segments.length === roles.length;
    roles.forEach((role, index) => {
      if (role === "ignore") return;
      const value = (segments[index] ?? "").trim();
      if (value) values[role] = value;
      if (!value) valid = false;
    });
    return { fileName, segments, values, valid };
  });
}

// ===== プリセット（当面 localStorage） =====

export interface ParseRulePreset {
  name: string;
  delimiter: string;
  roles: BulkImportParseRole[];
}

const PRESET_STORAGE_KEY = "bis.bulk_import.parse_rule_presets.v1";

/**
 * アプリ組み込みの初期プリセット（ラベル / 日付 / 箱番 / 連番）。
 * ブラウザ保存に関係なく常に一覧へ表示し、削除はできない。
 */
export const DEFAULT_PARSE_RULE_PRESET: ParseRulePreset = {
  name: "標準（カード名_日付_箱番_連番）",
  delimiter: "_",
  roles: ["label", "date", "box", "seq"],
};

/** アプリ組み込みの初期プリセットかどうか（同名のユーザー保存プリセットも対象）。 */
export function isDefaultPreset(name: string): boolean {
  return name === DEFAULT_PARSE_RULE_PRESET.name;
}

function normalizePreset(value: unknown): ParseRulePreset | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  if (!name) return null;
  const delimiter =
    typeof record.delimiter === "string" ? record.delimiter : "_";
  const rawRoles = Array.isArray(record.roles) ? record.roles : [];
  // 旧バージョンで保存された 'serial'（連番）は 'seq' に読み替える
  const roles = rawRoles.map((role) => {
    if (role === "serial") return "seq" as BulkImportParseRole;
    return isParseRole(role) ? role : "ignore";
  });
  return { name, delimiter, roles };
}

/** 保存済みプリセット（初期プリセットを必ず含む）。 */
export function readPresets(): ParseRulePreset[] {
  let stored: ParseRulePreset[] = [];
  try {
    const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      stored = parsed
        .map(normalizePreset)
        .filter((p): p is ParseRulePreset => p !== null);
    }
  } catch {
    stored = [];
  }
  const hasDefault = stored.some(
    (preset) => preset.name === DEFAULT_PARSE_RULE_PRESET.name
  );
  return hasDefault ? stored : [DEFAULT_PARSE_RULE_PRESET, ...stored];
}

/** プリセットを保存する（同名は上書き）。 */
export function savePreset(preset: ParseRulePreset): ParseRulePreset[] {
  const name = preset.name.trim();
  if (!name) return readPresets();
  const next = readPresets().filter((item) => item.name !== name);
  next.push({ ...preset, name });
  try {
    window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 保存できない環境でも画面上の操作は継続する
  }
  return next;
}

/** プリセットを削除する（初期プリセットは残す）。 */
export function deletePreset(name: string): ParseRulePreset[] {
  const next = readPresets().filter(
    (preset) => preset.name !== name || preset.name === DEFAULT_PARSE_RULE_PRESET.name
  );
  try {
    window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 保存できない環境でも画面上の操作は継続する
  }
  return next;
}