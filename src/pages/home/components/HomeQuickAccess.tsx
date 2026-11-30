import { Link } from "react-router-dom";

// 既存画面への導線のみ。新しい画面・機能は作らない。
const QUICK_LINKS = [
  { label: "商品登録（1点ずつ）", to: "/register" },
  { label: "写真から一括取込", to: "/import" },
  { label: "仕入・書類", to: "/documents" },
  { label: "Pokémon Card", to: "/pokeka" },
];

/**
 * よく使う機能への導線。アイコンや説明文は付けず、
 * スマートフォンは2列×2行、タブレット以上は従来どおり横並びの小さなリンク。
 * タップ領域は共通のスマートフォン用ルール（44px）に従う。
 */
export default function HomeQuickAccess() {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {QUICK_LINKS.map((item) => (
        <li key={item.to} className="min-w-0">
          <Link
            to={item.to}
            className="bis-btn bis-btn-secondary bis-btn-sm w-full cursor-pointer sm:w-auto"
          >
            <span className="truncate">{item.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}