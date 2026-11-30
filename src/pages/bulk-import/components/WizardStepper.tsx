const STEP_LABELS = [
  "フォルダと種別",
  "解析ルール",
  "事前チェック",
  "実行と進捗",
];

interface WizardStepperProps {
  /** 1始まりの現在ステップ */
  current: number;
}

/** 4ステップの進行表示（現在地だけ強調し、完了はチェックで示す）。 */
export default function WizardStepper({ current }: WizardStepperProps) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {STEP_LABELS.map((label, index) => {
        const step = index + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li key={label} className="flex items-center gap-2">
            {index > 0 && (
              <span
                aria-hidden="true"
                className="h-px w-4 bg-background-300 sm:w-6"
              ></span>
            )}
            <span
              aria-current={active ? "step" : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] leading-none ${
                active
                  ? "font-semibold text-foreground-950"
                  : done
                    ? "text-foreground-600"
                    : "text-foreground-400"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] leading-none ${
                  active
                    ? "bg-primary-500 text-white"
                    : done
                      ? "bg-background-200 text-foreground-700"
                      : "bg-background-100 text-foreground-400"
                }`}
              >
                {done ? <i className="ri-check-line text-[12px]"></i> : step}
              </span>
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}