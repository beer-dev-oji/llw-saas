// src/utils/logger.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ErrorCode } from '../constants/errors';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export type LogEntry = {
    timestamp: string;
    level: LogLevel;
    tag: string;
    message: string;
    errorCode?: ErrorCode;
    detail?: any;
};

const STORAGE_KEY_LOGS = '@LLW:systemLogs';
const MAX_MEMORY_LOGS = 200;
const MAX_PERSISTED_LOGS = 100;

class AppLogger {
    private inMemoryLogs: LogEntry[] = [];
    private isPersisting = false;

    constructor() {
        this.loadPersistedLogs();
    }

    // アプリ起動時に直近の保存ログをメモリへ復元
    private async loadPersistedLogs() {
        try {
            const json = await AsyncStorage.getItem(STORAGE_KEY_LOGS);
            if (json) {
                this.inMemoryLogs = JSON.parse(json);
            }
        } catch (e) {
            console.warn('[Logger] ログ読み込み失敗:', e);
        }
    }

    // ログの記録（コンソール出力 ＋ メモリ保持 ＋ 非同期永続化）
    private record(level: LogLevel, tag: string, message: string, errorCode?: ErrorCode, detail?: any) {
        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            tag,
            message,
            errorCode,
            detail: detail instanceof Error ? { message: detail.message, stack: detail.stack } : detail,
        };

        // コンソールへも通常出力（開発環境用）
        const prefix = `[${entry.timestamp}] [${level}] [${tag}]${errorCode ? ` [${errorCode}]` : ''}`;
        if (level === 'ERROR') {
            console.error(prefix, message, detail || '');
        } else if (level === 'WARN') {
            console.warn(prefix, message, detail || '');
        } else {
            console.log(prefix, message, detail || '');
        }

        // リングバッファ追加（古いログから自動破棄）
        this.inMemoryLogs.unshift(entry);
        if (this.inMemoryLogs.length > MAX_MEMORY_LOGS) {
            this.inMemoryLogs = this.inMemoryLogs.slice(0, MAX_MEMORY_LOGS);
        }

        this.schedulePersist();
    }

    // 非同期ローテーション永続化
    private async schedulePersist() {
        if (this.isPersisting) return;
        this.isPersisting = true;
        setTimeout(async () => {
            try {
                const toSave = this.inMemoryLogs.slice(0, MAX_PERSISTED_LOGS);
                await AsyncStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(toSave));
            } catch (e) {
                // ロガー自体のエラーでクラッシュさせない
            } finally {
                this.isPersisting = false;
            }
        }, 1000);
    }

    debug(tag: string, message: string, detail?: any) {
        this.record('DEBUG', tag, message, undefined, detail);
    }

    info(tag: string, message: string, detail?: any) {
        this.record('INFO', tag, message, undefined, detail);
    }

    warn(tag: string, message: string, detail?: any) {
        this.record('WARN', tag, message, undefined, detail);
    }

    error(tag: string, message: string, errorCode?: ErrorCode, detail?: any) {
        this.record('ERROR', tag, message, errorCode, detail);
    }

    // 全ログを改行区切りテキストとしてエクスポート（クリップボード共有用）
    getFormattedLogs(): string {
        return this.inMemoryLogs
            .map((l) => {
                const err = l.errorCode ? ` [${l.errorCode}]` : '';
                const det = l.detail ? `\nDetail: ${JSON.stringify(l.detail)}` : '';
                return `[${l.timestamp}] [${l.level}] [${l.tag}]${err} ${l.message}${det}`;
            })
            .join('\n');
    }

    // ログ全消去
    async clearLogs() {
        this.inMemoryLogs = [];
        await AsyncStorage.removeItem(STORAGE_KEY_LOGS);
    }
}

export const logger = new AppLogger();