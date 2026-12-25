// src/constants.ts

import { JEED_DEFAULT_CATEGORIES } from './constants/theme';

// 入力文字数制限
export const LIMITS = {
    MAX_TITLE_LENGTH: 30,
    MAX_COMMENT_LENGTH: 140, // つぶやき＆タスクメモは140文字
} as const;

// ◀ JEED_DEFAULT_CATEGORIES をそのまま参照
export const DEFAULT_CATEGORIES = JEED_DEFAULT_CATEGORIES;

// 体調観測の4点タイミング（JEED公的標準）
export const CONDITION_TIMING_KEYS = {
    WAKE: 'wake',   // 起床
    START: 'start', // 活動前
    END: 'end',     // 活動後
    SLEEP: 'sleep', // 就寝
} as const;

// ローカルストレージキー（オフラインキャッシュやUI設定用）
export const STORAGE_KEYS = {
    OFFLINE_QUEUE: '@LLW:offlineQueue',
    SAVED_CATEGORY_HISTORY: '@LLW:categoryHistory',
} as const;