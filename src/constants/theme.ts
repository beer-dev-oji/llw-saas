// src/constants/theme.ts
import { DbCustomCategory, JeedPrintPattern } from '../types';

// =================================================================
// 1. シャレオツモダンカラーパレット（洗練された12色のくすみニュアンス）
// =================================================================
export const PALETTE_COLORS = [
    { label: 'ナイトインディゴ', value: '#6366f1' }, // 睡眠・静寂
    { label: 'フォレストセージ', value: '#10b981' }, // 活動・穏やかな前進
    { label: 'スモーキースカイ', value: '#38bdf8' }, // 外出・クリアな空
    { label: 'ウォームハニー', value: '#f59e0b' }, // 食事・温もり
    { label: 'ソフトライラック', value: '#a855f7' }, // 休憩・リラックス
    { label: 'スレートグレー', value: '#64748b' }, // 移動・ニュートラル
    { label: 'ダスティローズ', value: '#fb7185' }, // ケア・メンタル
    { label: 'オーシャンティール', value: '#14b8a6' }, // 読書・集中
    { label: 'アースキャメル', value: '#d97706' }, // カフェ・作業
    { label: 'ディープコバルト', value: '#3b82f6' }, // 運動・アクティブ
    { label: 'ミントグリーン', value: '#34d399' }, // 気分転換
    { label: 'チャコールモーブ', value: '#8b5cf6' }, // 内省・振り返り
] as const;

// =================================================================
// 2. モノクロ印刷用 JEED パターン定義（原本PDF完全準拠）
// =================================================================
export const JEED_PRINT_PATTERNS: { key: JeedPrintPattern; label: string; desc: string }[] = [
    { key: 'DARK_GRAY', label: '濃網（睡眠）', desc: '濃いグレー塗りつぶし' },
    { key: 'DIAGONAL', label: '斜線（外出）', desc: '右下がり斜線ハッチング' },
    { key: 'VERTICAL', label: '縦線（RW）', desc: '縦縞ハッチング' },
    { key: 'HORIZONTAL', label: '横線（移動）', desc: '横縞ハッチング' },
    { key: 'DOT', label: '●印（食事）', desc: 'セル中央に●印字' },
    { key: 'NONE', label: '白抜き', desc: '枠線のみ' },
];

// =================================================================
// 3. 絵文字プリセット（直感で選びやすい厳選18個）
// =================================================================
export const SUGGESTED_EMOJIS = [
    '🌙', '🏢', '🚶', '🍚', '☕', '🚃',
    '💻', '💪', '🏥', '📖', '🧹', '🎮',
    '🎨', '🧘', '🤝', '📝', '🛒', '🛁',
];

// =================================================================
// 4. JEED公認デフォルトカテゴリ（初期マスター ＆ リセット用）
// =================================================================
export const JEED_DEFAULT_CATEGORIES: DbCustomCategory[] = [
    {
        id: 'default_sleep',
        name: '睡眠',
        color: 'rgb(99, 102, 241)', // ナイトインディゴ
        icon: '🌙',
        sort_order: 1,
        print_pattern: 'DARK_GRAY',
    },
    {
        id: 'default_meal',
        name: '食事',
        color: '#f59e0b', // ウォームハニー
        icon: '🍚',
        sort_order: 2,
        print_pattern: 'DOT',
    },
    {
        id: 'default_rw',
        name: 'RW(活動)',
        color: '#10b981', // フォレストセージ
        icon: '🏢',
        sort_order: 3,
        print_pattern: 'VERTICAL',
    },
    {
        id: 'default_out',
        name: '外出',
        color: '#38bdf8', // スモーキースカイ
        icon: '🚶',
        sort_order: 4,
        print_pattern: 'DIAGONAL',
    },
    {
        id: 'default_move',
        name: '移動',
        color: '#64748b', // スレートグレー
        icon: '🚃',
        sort_order: 5,
        print_pattern: 'HORIZONTAL',
    },
    {
        id: 'default_rest',
        name: '休憩',
        color: '#a855f7', // ソフトライラック
        icon: '☕',
        sort_order: 6,
        print_pattern: 'NONE',
    },
];