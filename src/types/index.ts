// src/types/index.ts

// Supabase テーブルレコード型定義
export type DbProfile = {
    id: string;
    display_name: string | null;
    condition_style: 'JEED_4POINTS' | 'DAILY_1POINT' | 'SIMPLE_2POINTS';
    condition_labels: Record<string, string>;
    default_tweet_share: boolean;
    print_style: 'MONO_HATCH' | 'COLOR';
    category_print_mapping: Record<string, string>;
    created_at: string;
    updated_at: string;
};

// 睡眠タイプの型
export type SleepType = 'MAIN' | 'NAP'; // MAIN: 本睡眠(夜間), NAP: 昼寝・仮眠

// 活動ログの型
export type DbActivityLog = {
    id: string;
    user_id: string;
    category: string;
    task_name: string;
    sleep_type: SleepType | null;
    start_time: string; // ISO 8601
    end_time: string;   // ISO 8601
    duration_min: number;
    comment: string | null;
    is_deleted: boolean;
    created_at: string;
    updated_at: string;
};

// 体調ログレの型
export type DbConditionLog = {
    id: string;
    user_id: string;
    target_date: string; // YYYY-MM-DD
    timing_key: string;  // 'wake', 'start', 'end', 'sleep' 等
    fatigue_score: number; // 0〜100 (5段階時は 20, 40, 60, 80, 100)
    mood_score: number;    // 0〜100
    created_at: string;
    updated_at: string;
};

// つぶやきログの型
export type DbTweetLog = {
    id: string;
    user_id: string;
    posted_at: string; // ISO 8601
    content: string;
    is_shared_to_sheet: boolean;
    is_deleted: boolean;
    created_at: string;
    updated_at: string;
};

// 計測中タスクの型
export type DbActiveTask = {
    user_id: string;
    title: string;
    category: string | null;
    start_time: string; // ISO 8601
    device_info: string | null;
    updated_at: string;
};

// タイムライン表示用（活動ログとつぶやきを混在ソートするためのUI統一型）
export type UnifiedLogItem = {
    id: string;
    type: 'TASK' | 'TWEET';
    timestamp: string;      // ソート基準用 ISO文字列
    displayTime: string;    // 表示用時刻（M/D HH:mm または HH:mm）
    title?: string;         // タスク名
    category?: string;      // カテゴリ名
    sleepType?: SleepType | null;
    duration?: string;      // "60m (14:00-15:00)"
    durationMin?: number;
    comment: string;
    isSharedToSheet?: boolean; // つぶやきのシート連携フラグ
    rawActivity?: DbActivityLog;
    rawTweet?: DbTweetLog;
};

// エクスポート用設定（氏名一時保持など）
// 期間タイプ
export type ExportPeriodType = 'THIS_WEEK' | 'FIRST_HALF' | 'SECOND_HALF' | 'CUSTOM';

// エクスポート用設定
export type ExportOptions = {
    startDate: string; // YYYY-MM-DD
    endDate: string;   // YYYY-MM-DD
    periodType?: ExportPeriodType;
    guestName?: string; // 提出者氏名（※DB保存・永続化しない一時データ）
    includeTweets: boolean;
    excludedTweetIds?: string[]; // 提出から除外するつぶやきID
    format: 'EXCEL' | 'PDF';
};

// 週次目標レコード型
export type DbWeeklyGoal = {
    id: string;
    user_id: string;
    week_start_date: string; // YYYY-MM-DD (月曜日)
    goal_text: string;
    reflection?: string | null;
    achievement_score?: number | null; // 0〜100
    created_at: string;
    updated_at: string;
};

// モノクロ印刷時のJEEDハッチングパターン種別
export type JeedPrintPattern =
    | 'DARK_GRAY'   // 睡眠（濃いグレー網掛け / 塗りつぶし）
    | 'DIAGONAL'    // 外出（斜線 lightDown）
    | 'VERTICAL'    // RW・活動（縦線 lightVertical）
    | 'HORIZONTAL'  // 移動（横線 lightHorizontal）
    | 'DOT'         // 食事（●ドット印字）
    | 'NONE';       // 枠線のみ・白抜き

// ユーザー定義カテゴリ型（Supabase custom_categories テーブル準拠）
export type DbCustomCategory = {
    id: string;
    user_id?: string;
    name: string;
    color: string;
    icon: string;
    sort_order: number;
    print_pattern: JeedPrintPattern;
    created_at?: string;
};