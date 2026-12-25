// src/constants/errors.ts

/**
 * アプリケーション共通エラーコード体系
 */
export const ERROR_CODES = {
    // 認証ドメイン [AUTH]
    AUTH_SIGN_IN_FAILED: 'ERR_AUTH_001',
    AUTH_SIGN_UP_FAILED: 'ERR_AUTH_002',
    AUTH_SESSION_EXPIRED: 'ERR_AUTH_003',

    // DB・通信ドメイン [DB]
    DB_FETCH_FAILED: 'ERR_DB_001',
    DB_ACTIVITY_SAVE_FAILED: 'ERR_DB_002',
    DB_CONDITION_SAVE_FAILED: 'ERR_DB_003',
    DB_TWEET_SAVE_FAILED: 'ERR_DB_004',
    DB_GOAL_SAVE_FAILED: 'ERR_DB_005',
    DB_CATEGORY_SAVE_FAILED: 'ERR_DB_006',

    // 入力バリデーションドメイン [VAL]
    VAL_TIME_INVALID: 'ERR_VAL_001',
    VAL_DATE_INVALID: 'ERR_VAL_002',
    VAL_REQUIRED_FIELD: 'ERR_VAL_003',

    // 帳票エクスポートドメイン [EXP]
    EXP_EXCELJS_LOAD_FAILED: 'ERR_EXP_001', // ExcelJS動的読み込みエラー
    EXP_WORKBOOK_BUILD_FAILED: 'ERR_EXP_002', // ワークブック構築エラー
    EXP_FILE_WRITE_FAILED: 'ERR_EXP_003', // ファイル書き込みエラー
    EXP_FILE_SHARE_FAILED: 'ERR_EXP_004', // 共有シート起動エラー
} as const;

export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];

/**
 * エラーコードからユーザー向け日本語メッセージを取得
 */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
    [ERROR_CODES.AUTH_SIGN_IN_FAILED]: 'ログインに失敗しました。メールアドレスとパスワードを確認してください。',
    [ERROR_CODES.AUTH_SIGN_UP_FAILED]: 'アカウント登録に失敗しました。入力内容を確認してください。',
    [ERROR_CODES.AUTH_SESSION_EXPIRED]: 'セッションの有効期限が切れました。再度ログインしてください。',

    [ERROR_CODES.DB_FETCH_FAILED]: 'データの取得に失敗しました。電波状況を確認してください。',
    [ERROR_CODES.DB_ACTIVITY_SAVE_FAILED]: '活動ログの保存に失敗しました。',
    [ERROR_CODES.DB_CONDITION_SAVE_FAILED]: '体調ログの保存に失敗しました。',
    [ERROR_CODES.DB_TWEET_SAVE_FAILED]: 'つぶやきの投稿に失敗しました。',
    [ERROR_CODES.DB_GOAL_SAVE_FAILED]: '目標の保存に失敗しました。',
    [ERROR_CODES.DB_CATEGORY_SAVE_FAILED]: 'カテゴリの更新に失敗しました。',

    [ERROR_CODES.VAL_TIME_INVALID]: '時刻の入力形式が不正です。「14:00」形式で入力してください。',
    [ERROR_CODES.VAL_DATE_INVALID]: '日付の形式が不正です。「YYYY-MM-DD」形式で入力してください。',
    [ERROR_CODES.VAL_REQUIRED_FIELD]: '必要な項目が入力されていません。',

    [ERROR_CODES.EXP_EXCELJS_LOAD_FAILED]: 'Excel生成モジュールの初期化に失敗しました。端末の環境を確認してください。',
    [ERROR_CODES.EXP_WORKBOOK_BUILD_FAILED]: '帳票データの構築中にエラーが発生しました。',
    [ERROR_CODES.EXP_FILE_WRITE_FAILED]: 'ファイルの保存に失敗しました。端末の空き容量を確認してください。',
    [ERROR_CODES.EXP_FILE_SHARE_FAILED]: '共有シートの起動に失敗しました。',
};