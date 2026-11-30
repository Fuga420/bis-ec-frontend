import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AdminShell from "@/components/feature/AdminShell";
import { runBulkImportPrecheck, startBulkImport } from "./lib/bulkImportApi";
import {
  buildFolderPayload,
  createBulkImportRequestId,
  type BulkImportKind,
  type BulkImportPrecheckResult,
} from "./lib/bulkImportJob";
import {
  DEFAULT_PARSE_RULE_PRESET,
  buildPreviewRows,
  deletePreset,
  detectSegmentCount,
  fitRoles,
  readPresets,
  savePreset,
  type BulkImportParseRole,
  type ParseRulePreset,
} from "./lib/parseRule";
import WizardStepper from "./components/WizardStepper";
import StepFolder from "./components/StepFolder";
import StepParseRule from "./components/StepParseRule";
import StepPrecheck from "./components/StepPrecheck";

type PrecheckState = "idle" | "loading" | "success" | "error";

export default function BulkImportWizardPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [folderInput, setFolderInput] = useState("");
  const [importKind, setImportKind] = useState<BulkImportKind>("single");
  const [storagePrefix, setStoragePrefix] = useState("");

  const [delimiter, setDelimiter] = useState(
    DEFAULT_PARSE_RULE_PRESET.delimiter
  );
  const [roles, setRoles] = useState<BulkImportParseRole[]>(
    DEFAULT_PARSE_RULE_PRESET.roles
  );

  const [sampleFiles, setSampleFiles] = useState<string[]>([]);
  const [sampleState, setSampleState] = useState<"idle" | "loading" | "error">(
    "idle"
  );
  const [sampleError, setSampleError] = useState("");
  const sampleLoadedRef = useRef(false);

  const [presets, setPresets] = useState<ParseRulePreset[]>(() => readPresets());
  const [presetName, setPresetName] = useState("");

  const [precheckState, setPrecheckState] = useState<PrecheckState>("idle");
  const [precheck, setPrecheck] = useState<BulkImportPrecheckResult | null>(null);
  const [precheckError, setPrecheckError] = useState("");

  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const requestIdRef = useRef("");

  // サンプルから決まる区切りの個数に合わせて役割を揃える（表示・送信ともこの配列を使う）。
  const segmentCount = useMemo(() => {
    const detected = detectSegmentCount(sampleFiles, delimiter);
    return detected > 0 ? detected : roles.length;
  }, [sampleFiles, delimiter, roles.length]);

  const effectiveRoles = useMemo(
    () => fitRoles(roles, segmentCount),
    [roles, segmentCount]
  );

  const previewRows = useMemo(
    () => buildPreviewRows(sampleFiles, delimiter, effectiveRoles),
    [sampleFiles, delimiter, effectiveRoles]
  );

  const parseRule = useMemo(
    () => ({ delimiter, roles: effectiveRoles }),
    [delimiter, effectiveRoles]
  );

  const loadSamples = useCallback(
    async (rule = parseRule) => {
      if (folderInput.trim() === "") {
        setSampleState("error");
        setSampleError("DriveフォルダのURLまたはフォルダIDを入力してください。");
        return;
      }
      setSampleState("loading");
      setSampleError("");
      try {
        const result = await runBulkImportPrecheck({
          ...buildFolderPayload(folderInput),
          parse_rule: rule,
        });
        setSampleFiles(result.sampleFiles);
        setSampleState("idle");
        sampleLoadedRef.current = true;
      } catch (err) {
        setSampleFiles([]);
        setSampleState("error");
        setSampleError(
          err instanceof Error && err.message
            ? err.message
            : "サンプルを取得できませんでした。"
        );
      }
    },
    [folderInput, parseRule]
  );

  // ステップ2に入った時点で、サンプルファイル名を1度だけ取得する。
  useEffect(() => {
    if (step !== 2) return;
    if (sampleLoadedRef.current) return;
    void loadSamples();
    // 入室時の1回だけ取得する（区切り文字の変更ではサンプルは変わらない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const loadPrecheck = useCallback(async () => {
    setPrecheckState("loading");
    setPrecheckError("");
    try {
      const result = await runBulkImportPrecheck({
        ...buildFolderPayload(folderInput),
        parse_rule: parseRule,
      });
      setPrecheck(result);
      if (result.sampleFiles.length > 0 && sampleFiles.length === 0) {
        setSampleFiles(result.sampleFiles);
      }
      setPrecheckState("success");
    } catch (err) {
      setPrecheck(null);
      setPrecheckState("error");
      setPrecheckError(
        err instanceof Error && err.message
          ? err.message
          : "事前チェックに失敗しました。"
      );
    }
  }, [folderInput, parseRule, sampleFiles.length]);

  // ステップ3に入ったら事前チェックを実行する（戻って再入室したときも最新条件で確認する）。
  useEffect(() => {
    if (step !== 3) return;
    void loadPrecheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const handleRoleChange = (index: number, role: BulkImportParseRole) => {
    setRoles((prev) => {
      const next = fitRoles(prev, segmentCount);
      next[index] = role;
      return next;
    });
  };

  const handleSavePreset = () => {
    const name = presetName.trim();
    if (!name) return;
    const next = savePreset({ name, delimiter, roles: effectiveRoles });
    setPresets(next);
    setPresetName("");
  };

  const handleApplyPreset = (name: string) => {
    const preset = presets.find((item) => item.name === name);
    if (!preset) return;
    setDelimiter(preset.delimiter);
    setRoles(preset.roles);
  };

  const handleDeletePreset = (name: string) => {
    setPresets(deletePreset(name));
  };

  const handleStart = async () => {
    if (isStarting) return;
    if (!requestIdRef.current) {
      requestIdRef.current = createBulkImportRequestId();
    }
    setIsStarting(true);
    setStartError("");
    try {
      const trimmedPrefix = storagePrefix.trim();
      const job = await startBulkImport({
        request_id: requestIdRef.current,
        ...buildFolderPayload(folderInput),
        parse_rule: parseRule,
        import_kind: importKind,
        ...(importKind === "single" && trimmedPrefix
          ? { storage_location_prefix: trimmedPrefix }
          : {}),
      });
      navigate(`/bulk-import/${encodeURIComponent(job.jobId)}`);
    } catch (err) {
      setStartError(
        err instanceof Error && err.message
          ? err.message
          : "一括取込を開始できませんでした。"
      );
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <AdminShell
      pageTitle="ポケカ一括取込（スキャンPDF）"
      breadcrumbs={[
        { label: "すべての商品", to: "/products" },
        { label: "Pokémon Card", to: "/pokeka" },
      ]}
      mainClassName="page-fade mx-auto w-full max-w-5xl px-4 py-4 md:px-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <WizardStepper current={step} />
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/bulk-import/history"
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-background-300 bg-white px-3 py-1.5 text-[12px] font-medium text-foreground-700 transition-colors hover:bg-background-100 hover:text-foreground-950"
          >
            <i className="ri-history-line text-[14px]"></i>
            取込履歴
          </Link>
          <Link
            to="/bulk-import/series-name-map"
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-background-300 bg-white px-3 py-1.5 text-[12px] font-medium text-foreground-700 transition-colors hover:bg-background-100 hover:text-foreground-950"
          >
            <i className="ri-list-check-2 text-[14px]"></i>
            シリーズ名対応表
          </Link>
        </div>
      </div>

      {step === 1 && (
        <StepFolder
          folderInput={folderInput}
          onFolderInputChange={setFolderInput}
          importKind={importKind}
          onImportKindChange={setImportKind}
          storagePrefix={storagePrefix}
          onStoragePrefixChange={setStoragePrefix}
          onNext={() => {
            setStartError("");
            setStep(2);
          }}
        />
      )}

      {step === 2 && (
        <StepParseRule
          sampleFiles={sampleFiles}
          sampleState={sampleState}
          sampleError={sampleError}
          onReloadSamples={() => void loadSamples()}
          delimiter={delimiter}
          onDelimiterChange={setDelimiter}
          roles={effectiveRoles}
          onRoleChange={handleRoleChange}
          previewRows={previewRows}
          presets={presets}
          presetName={presetName}
          onPresetNameChange={setPresetName}
          onSavePreset={handleSavePreset}
          onApplyPreset={handleApplyPreset}
          onDeletePreset={handleDeletePreset}
          onBack={() => setStep(1)}
          onNext={() => setStep(3)}
        />
      )}

      {step === 3 && (
        <StepPrecheck
          loadState={precheckState === "success" ? "success" : precheckState === "error" ? "error" : "loading"}
          result={precheck}
          errorMessage={precheckError}
          onReload={() => void loadPrecheck()}
          onBack={() => setStep(2)}
          onStart={() => void handleStart()}
          isStarting={isStarting}
          startError={startError}
        />
      )}
    </AdminShell>
  );
}