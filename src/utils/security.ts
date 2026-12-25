// src/utils/security.ts
import { LIMITS } from '../constants';
import { SleepType } from '../types';

/**
 * テキストサニタイズ（数式インジェクション遮断 ＆ 文字数制限）
 */
export const sanitizeText = (text: string, maxLength: number = LIMITS.MAX_COMMENT_LENGTH): string => {
    let cleaned = text.trim();
    // 先頭が =, +, -, @ の場合はシングルクォートで無力化（Excel/CSV出力時のインジェクション防止）
    if (/^[=+\-@]/.test(cleaned)) {
        cleaned = `'${cleaned}`;
    }
    return cleaned.slice(0, maxLength);
};

/**
 * 4桁数字（1430）や「14:30」を「HH:mm」に自動整形
 */
export const normalizeTimeInput = (input: string): string => {
    const digits = input.replace(/[^\d]/g, '');
    if (digits.length === 4) {
        const h = digits.slice(0, 2);
        const m = digits.slice(2, 4);
        return `${h}:${m}`;
    }
    return input.trim();
};

/**
 * 正しい時刻（00:00〜23:59）かどうかの厳密チェック
 */
export const isValidTimeFormat = (timeStr: string): boolean => {
    const normalized = normalizeTimeInput(timeStr);
    const match = normalized.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return false;

    const h = Number(match[1]);
    const m = Number(match[2]);
    return h >= 0 && h <= 23 && m >= 0 && m <= 59;
};

/**
 * 2つの時刻から所要時間（分）を計算（23:00〜07:00等の日付またぎにも対応）
 */
export const calculateDurationMin = (startStr: string, endStr: string): number | null => {
    if (!isValidTimeFormat(startStr) || !isValidTimeFormat(endStr)) return null;

    const [sh, sm] = startStr.split(':').map(Number);
    const [eh, em] = endStr.split(':').map(Number);

    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;

    if (endMin >= startMin) {
        return endMin - startMin;
    } else {
        // 日をまたいだ場合
        return (24 * 60 - startMin) + endMin;
    }
};

/**
 * 正しい日付（YYYY-MM-DD かつ 実在する日付）かどうかの厳格チェック
 */
export const isValidDateFormat = (dateStr: string): boolean => {
    const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return false;

    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);

    if (m < 1 || m > 12 || d < 1 || d > 31) return false;

    const date = new Date(y, m - 1, d);
    return (
        date.getFullYear() === y &&
        date.getMonth() === m - 1 &&
        date.getDate() === d
    );
};

/**
 * 睡眠タイプ自動判定：
 * 基本時間帯（20:00〜翌10:00）に開始された睡眠は自動で「本睡眠(MAIN)」、
 * それ以外（日中）は「昼寝・仮眠(NAP)」と初期判定する。
 */
export const judgeSleepTypeByDefault = (startTimeStr: string): SleepType => {
    if (!isValidTimeFormat(startTimeStr)) return 'MAIN';
    const hour = Number(startTimeStr.split(':')[0]);
    // 20時〜23時、または 0時〜9時台なら「夜間本睡眠」
    if (hour >= 20 || hour < 10) {
        return 'MAIN';
    }
    return 'NAP';
};

/**
 * 体調スコア変換（0〜100正規化 ⇔ 5段階UI）
 */
// UIの「1〜5」を DB保存用の「20〜100」に変換
export const levelToScore = (level: number): number => {
    const clamped = Math.max(1, Math.min(5, level));
    return clamped * 20;
};

// DBの「0〜100」を UI表示用の「1〜5」に変換
export const scoreToLevel = (score: number | null | undefined): number => {
    if (score == null) return 3; // デフォルト普通
    return Math.max(1, Math.min(5, Math.round(score / 20)));
};

/**
 * 日付・時刻フォーマッター
 */
export const formatHHMM = (date: Date): string => {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
};

export const formatYYYYMMDD = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};