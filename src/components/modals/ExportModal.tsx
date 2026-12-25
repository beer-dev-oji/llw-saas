import React, { useState, useMemo } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    TextInput,
    ActivityIndicator,
    Platform,
    Linking,
} from 'react-native';

import {
    DbActivityLog,
    DbConditionLog,
    DbTweetLog,
    DbWeeklyGoal,
    ExportPeriodType,
} from '../../types';

import { formatYYYYMMDD, formatHHMM } from '../../utils/security';
import { generateAndExportJeedExcel } from '../../utils/exportEngine';
import { generateAndPrintJeedPdf } from '../../utils/pdfEngine';

import { BaseModal } from '../common/BaseModal';
import { ConfirmModal } from '../common/ConfirmModal';

type Props = {
    visible: boolean;
    onClose: () => void;
    activities: DbActivityLog[];
    conditions: DbConditionLog[];
    tweets: DbTweetLog[];
    weeklyGoals?: DbWeeklyGoal[];
    showActiveGuide?: boolean;
    onSuccessToast: (msg: string) => void;
};

/**
 * 生活リズム表エクスポート設定・出力モーダル
 * - 期間選択（直近1週間、月前半、月後半、カスタム）
 * - 提出者氏名の一時入力（揮発性設計）
 * - つぶやきの備考欄印字アコーディオン管理
 * - 直PDFプレビュー起動 ＆ Excel出力（Web版 / モバイル誘導）
 */
export const ExportModal: React.FC<Props> = ({
    visible,
    onClose,
    activities,
    conditions,
    tweets,
    weeklyGoals = [],
    showActiveGuide = true,
    onSuccessToast,
}) => {
    const today = new Date();

    // 選択期間種別
    const [periodType, setPeriodType] = useState<ExportPeriodType>('THIS_WEEK');

    // 提出者氏名（完全揮発性ステート：サーバー・端末には一切保存しない）
    const [guestName, setGuestName] = useState('');

    // カスタム日付用ステート
    const [customStart, setCustomStart] = useState(() => formatYYYYMMDD(today));
    const [customEnd, setCustomEnd] = useState(() => formatYYYYMMDD(today));

    // 備考印字から除外するつぶやきID配列
    const [excludedTweetIds, setExcludedTweetIds] = useState<string[]>([]);

    // 日付アコーディオンの開閉ステート（日付文字列 -> boolean）
    const [collapsedDates, setCollapsedDates] = useState<Record<string, boolean>>({});

    // 処理中ローディングステート
    const [isExportingExcel, setIsExportingExcel] = useState(false);
    const [isExportingPdf, setIsExportingPdf] = useState(false);

    // モバイル用：Excel出力Web誘導ダイアログステート
    const [webRedirectModalVisible, setWebRedirectModalVisible] = useState(false);

    // 期間計算（直近1週間：日曜締め）
    const { startDate, endDate } = useMemo(() => {
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth();

        if (periodType === 'THIS_WEEK') {
            const day = now.getDay();
            const diffToLastSunday = day === 0 ? 0 : -day;
            const lastSunday = new Date(y, m, now.getDate() + diffToLastSunday);
            const lastMonday = new Date(lastSunday);
            lastMonday.setDate(lastSunday.getDate() - 6);

            return { startDate: formatYYYYMMDD(lastMonday), endDate: formatYYYYMMDD(lastSunday) };
        } else if (periodType === 'FIRST_HALF') {
            const start = new Date(y, m, 1);
            const end = new Date(y, m, 15);
            return { startDate: formatYYYYMMDD(start), endDate: formatYYYYMMDD(end) };
        } else if (periodType === 'SECOND_HALF') {
            const start = new Date(y, m, 16);
            const lastDay = new Date(y, m + 1, 0).getDate();
            const end = new Date(y, m, lastDay);
            return { startDate: formatYYYYMMDD(start), endDate: formatYYYYMMDD(end) };
        } else {
            return { startDate: customStart, endDate: customEnd };
        }
    }, [periodType, customStart, customEnd]);

    // 確定期間内のタスク抽出
    const targetActivities = useMemo(() => {
        return activities.filter((act) => {
            const d = formatYYYYMMDD(new Date(act.start_time));
            return d >= startDate && d <= endDate;
        });
    }, [activities, startDate, endDate]);

    // 時間重複の検出
    const overlappingDates = useMemo(() => {
        const map: Record<string, DbActivityLog[]> = {};
        targetActivities.forEach((act) => {
            const d = formatYYYYMMDD(new Date(act.start_time));
            if (!map[d]) map[d] = [];
            map[d].push(act);
        });

        const duplicates: string[] = [];
        Object.entries(map).forEach(([dStr, acts]) => {
            const sorted = [...acts].sort(
                (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
            );
            for (let i = 0; i < sorted.length - 1; i++) {
                const currentEnd = new Date(sorted[i].end_time).getTime();
                const nextStart = new Date(sorted[i + 1].start_time).getTime();
                if (currentEnd > nextStart) {
                    duplicates.push(dStr);
                    break;
                }
            }
        });
        return duplicates;
    }, [targetActivities]);

    // シート連携対象のつぶやき抽出
    const targetTweets = useMemo(() => {
        return tweets.filter((tw) => {
            const d = formatYYYYMMDD(new Date(tw.posted_at));
            return d >= startDate && d <= endDate && tw.is_shared_to_sheet;
        });
    }, [tweets, startDate, endDate]);

    // つぶやきの日付別グループ化
    const tweetsByDate = useMemo(() => {
        const groups: Record<string, DbTweetLog[]> = {};
        targetTweets.forEach((tw) => {
            const d = formatYYYYMMDD(new Date(tw.posted_at));
            if (!groups[d]) groups[d] = [];
            groups[d].push(tw);
        });
        return groups;
    }, [targetTweets]);

    // アコーディオン開閉トグル
    const toggleDateCollapse = (dateStr: string) => {
        setCollapsedDates((prev) => ({
            ...prev,
            [dateStr]: !prev[dateStr],
        }));
    };

    // つぶやき個別の除外トグル
    const toggleExcludeTweet = (id: string) => {
        setExcludedTweetIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    // 全選択（すべて備考に印字＝除外リストを空にする）
    const handleSelectAllTweets = () => {
        setExcludedTweetIds([]);
    };

    // 全解除（すべて除外する）
    const handleDeselectAllTweets = () => {
        setExcludedTweetIds(targetTweets.map((t) => t.id));
    };

    // Excel出力実行（モバイル環境ではWeb版誘導ダイアログを起動）
    const handleExecuteExcel = async () => {
        if (Platform.OS !== 'web') {
            setWebRedirectModalVisible(true);
            return;
        }

        setIsExportingExcel(true);
        try {
            await generateAndExportJeedExcel(
                {
                    startDate,
                    endDate,
                    periodType,
                    guestName,
                    includeTweets: true,
                    excludedTweetIds,
                    format: 'EXCEL',
                },
                activities,
                conditions,
                tweets,
                weeklyGoals,
                showActiveGuide,
                8,
                17
            );
            onSuccessToast('📊 Excel生活リズム表を出力しました！');
        } catch (e: any) {
            alert(`Excel出力失敗: ${e.message}`);
        } finally {
            setIsExportingExcel(false);
        }
    };

    // PDF出力・プレビュー実行
    const handleExecutePdf = async () => {
        setIsExportingPdf(true);
        try {
            await generateAndPrintJeedPdf(
                {
                    startDate,
                    endDate,
                    periodType,
                    guestName,
                    includeTweets: true,
                    excludedTweetIds,
                    format: 'PDF',
                },
                activities,
                conditions,
                tweets,
                weeklyGoals,
                showActiveGuide,
                8,
                17
            );
            onSuccessToast('📄 印刷・PDFプレビューを起動しました');
        } catch (e: any) {
            alert(`PDFプレビュー失敗: ${e.message}`);
        } finally {
            setIsExportingPdf(false);
        }
    };

    // フッターボタン群（最下部固定）
    const footerButtons = (
        <View style={styles.footerBtnContainer}>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Text style={styles.closeBtnText}>閉じる</Text>
            </TouchableOpacity>

            <View style={styles.exportActionGroup}>
                {/* PDF/印刷プレビューボタン */}
                <TouchableOpacity
                    style={[styles.pdfBtn, isExportingPdf && styles.btnDisabled]}
                    onPress={handleExecutePdf}
                    disabled={isExportingPdf || isExportingExcel}
                >
                    {isExportingPdf ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                        <Text style={styles.pdfBtnText}>📄 プレビュー / PDF</Text>
                    )}
                </TouchableOpacity>

                {/* Excel出力ボタン（アプリ版ではWeb誘導ラベル） */}
                <TouchableOpacity
                    style={[
                        styles.excelBtn,
                        Platform.OS !== 'web' && styles.excelBtnMobile,
                        isExportingExcel && styles.btnDisabled,
                    ]}
                    onPress={handleExecuteExcel}
                    disabled={isExportingExcel || isExportingPdf}
                >
                    {isExportingExcel ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                            <Text style={styles.excelBtnText}>📊 Excel{Platform.OS !== 'web' ? ' (Web)' : ''}</Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );

    return (
        <>
            <BaseModal
                visible={visible}
                onClose={onClose}
                title="📑 生活リズム表のエクスポート"
                subtitle="公的標準（JEED様式準拠）の帳票を出力します"
                footerButtons={footerButtons}
                maxWidth={500}
            >
                {/* 提出者氏名入力（揮発性） */}
                <View style={styles.inputSection}>
                    <Text style={styles.label}>提出者氏名（任意）：</Text>
                    <TextInput
                        style={styles.textInput}
                        placeholder="例：山田 太郎"
                        placeholderTextColor="#94a3b8"
                        value={guestName}
                        onChangeText={setGuestName}
                    />
                    <Text style={styles.subHint}>
                        ※氏名は端末やサーバーに保存されず、帳票ヘッダーにのみ印字されます。
                    </Text>
                </View>

                {/* 出力期間選択チップ群 */}
                <View style={styles.section}>
                    <Text style={styles.label}>出力期間：</Text>
                    <View style={styles.periodRow}>
                        <TouchableOpacity
                            style={[styles.periodChip, periodType === 'THIS_WEEK' && styles.periodChipActive]}
                            onPress={() => setPeriodType('THIS_WEEK')}
                        >
                            <Text
                                style={[
                                    styles.periodChipText,
                                    periodType === 'THIS_WEEK' && styles.periodChipTextActive,
                                ]}
                            >
                                直近1週間（月〜日）
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.periodChip, periodType === 'FIRST_HALF' && styles.periodChipActive]}
                            onPress={() => setPeriodType('FIRST_HALF')}
                        >
                            <Text
                                style={[
                                    styles.periodChipText,
                                    periodType === 'FIRST_HALF' && styles.periodChipTextActive,
                                ]}
                            >
                                今月前半 (1〜15)
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.periodChip, periodType === 'SECOND_HALF' && styles.periodChipActive]}
                            onPress={() => setPeriodType('SECOND_HALF')}
                        >
                            <Text
                                style={[
                                    styles.periodChipText,
                                    periodType === 'SECOND_HALF' && styles.periodChipTextActive,
                                ]}
                            >
                                今月後半 (16〜末)
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* 確定期間バナー */}
                    <View style={styles.periodBanner}>
                        <Text style={styles.periodBannerText}>
                            📅 対象範囲：{startDate} 〜 {endDate} （活動 {targetActivities.length}件）
                        </Text>
                    </View>
                </View>

                {/* 時間重複アラート */}
                {overlappingDates.length > 0 && (
                    <View style={styles.warningBox}>
                        <Text style={styles.warningTitle}>⚠️ 時間重複アラート</Text>
                        <Text style={styles.warningText}>
                            タスクの重複があります。帳票では優先順位・後勝ちで調停印字されます：
                        </Text>
                        <Text style={styles.warningDates}>{overlappingDates.join(', ')}</Text>
                    </View>
                )}

                {/* 備考欄印字つぶやき管理（アコーディオン ＆ 全選択/全解除） */}
                <View style={styles.tweetSection}>
                    <View style={styles.tweetHeaderRow}>
                        <Text style={styles.label}>備考欄に印字するつぶやき：</Text>
                        {targetTweets.length > 0 && (
                            <View style={styles.tweetBatchBtns}>
                                <TouchableOpacity onPress={handleSelectAllTweets} style={styles.batchBtn}>
                                    <Text style={styles.batchBtnText}>全選択</Text>
                                </TouchableOpacity>
                                <Text style={styles.batchDivider}>|</Text>
                                <TouchableOpacity onPress={handleDeselectAllTweets} style={styles.batchBtn}>
                                    <Text style={styles.batchBtnText}>全解除</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>

                    {targetTweets.length === 0 ? (
                        <Text style={styles.emptyTweetText}>
                            ※この期間に対象のつぶやき（シート連携ON）はありません。
                        </Text>
                    ) : (
                        Object.entries(tweetsByDate).map(([dateStr, dTweets]) => {
                            const isCollapsed = !!collapsedDates[dateStr];
                            const includedCount = dTweets.filter((t) => !excludedTweetIds.includes(t.id)).length;

                            return (
                                <View key={dateStr} style={styles.dateGroupCard}>
                                    {/* 日付アコーディオン見出し */}
                                    <TouchableOpacity
                                        style={styles.accordionHeader}
                                        activeOpacity={0.7}
                                        onPress={() => toggleDateCollapse(dateStr)}
                                    >
                                        <Text style={styles.accordionTitle}>
                                            📅 {dateStr} ({includedCount}/{dTweets.length}件印字)
                                        </Text>
                                        <Text style={styles.accordionArrow}>{isCollapsed ? '▶' : '▼'}</Text>
                                    </TouchableOpacity>

                                    {/* つぶやきリスト（展開時のみ表示） */}
                                    {!isCollapsed && (
                                        <View style={styles.accordionBody}>
                                            {dTweets.map((tw) => {
                                                const isExcluded = excludedTweetIds.includes(tw.id);
                                                const timeStr = formatHHMM(new Date(tw.posted_at));

                                                return (
                                                    <TouchableOpacity
                                                        key={tw.id}
                                                        style={[styles.tweetItem, isExcluded && styles.tweetItemExcluded]}
                                                        activeOpacity={0.7}
                                                        onPress={() => toggleExcludeTweet(tw.id)}
                                                    >
                                                        <Text style={styles.checkboxIcon}>{isExcluded ? '⬜️' : '✅'}</Text>
                                                        <View style={styles.tweetTextCol}>
                                                            <Text style={styles.tweetItemTime}>{timeStr}</Text>
                                                            <Text
                                                                style={[
                                                                    styles.tweetItemContent,
                                                                    isExcluded && styles.tweetContentExcludedText,
                                                                ]}
                                                                numberOfLines={2}
                                                            >
                                                                {tw.content}
                                                            </Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    )}
                                </View>
                            );
                        })
                    )}
                </View>
            </BaseModal>

            {/* モバイル専用：Web版誘導ダイアログ */}
            <ConfirmModal
                visible={webRedirectModalVisible}
                title="📊 Excel出力はWeb版専用です"
                message={`Excel形式（.xlsx）の出力は、Web版でのみご利用いただけます。\n\nブラウザを開いて出力しますか？`}
                confirmText="ブラウザで開く"
                cancelText="閉じる"
                onConfirm={() => {
                    setWebRedirectModalVisible(false);
                    const webUrl = process.env.EXPO_PUBLIC_WEB_APP_URL || 'https://lifelog-watch.vercel.app';
                    Linking.openURL(webUrl).catch(() => {
                        alert('ブラウザの起動に失敗しました。');
                    });
                }}
                onCancel={() => setWebRedirectModalVisible(false)}
            />
        </>
    );
};

const styles = StyleSheet.create({
    inputSection: {
        marginBottom: 14,
    },
    section: {
        marginBottom: 14,
    },
    label: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#475569',
        marginBottom: 6,
    },
    textInput: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        padding: 10,
        fontSize: 14,
        color: '#1e293b',
    },
    subHint: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 4,
    },
    periodRow: {
        flexDirection: 'row',
        gap: 6,
        marginBottom: 8,
    },
    periodChip: {
        flex: 1,
        paddingVertical: 8,
        paddingHorizontal: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        backgroundColor: '#f8fafc',
        alignItems: 'center',
    },
    periodChipActive: {
        backgroundColor: '#e0f2fe',
        borderColor: '#38bdf8',
    },
    periodChipText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#64748b',
    },
    periodChipTextActive: {
        color: '#0288d1',
        fontWeight: 'bold',
    },
    periodBanner: {
        backgroundColor: '#f1f5f9',
        padding: 8,
        borderRadius: 6,
        alignItems: 'center',
    },
    periodBannerText: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#334155',
    },
    warningBox: {
        backgroundColor: '#fffbeb',
        borderWidth: 1,
        borderColor: '#fde68a',
        borderRadius: 8,
        padding: 10,
        marginBottom: 14,
    },
    warningTitle: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#b45309',
    },
    warningText: {
        fontSize: 11,
        color: '#92400e',
        marginTop: 2,
    },
    warningDates: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#b45309',
        marginTop: 2,
    },
    tweetSection: {
        marginBottom: 8,
    },
    tweetHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    tweetBatchBtns: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    batchBtn: {
        paddingVertical: 2,
        paddingHorizontal: 4,
    },
    batchBtnText: {
        fontSize: 11,
        color: '#0288d1',
        fontWeight: 'bold',
    },
    batchDivider: {
        fontSize: 11,
        color: '#cbd5e1',
    },
    emptyTweetText: {
        fontSize: 12,
        color: '#94a3b8',
        fontStyle: 'italic',
        paddingVertical: 8,
    },
    dateGroupCard: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 8,
        marginBottom: 8,
        overflow: 'hidden',
        backgroundColor: '#ffffff',
    },
    accordionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    accordionTitle: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#334155',
    },
    accordionArrow: {
        fontSize: 10,
        color: '#64748b',
    },
    accordionBody: {
        padding: 8,
        backgroundColor: '#ffffff',
        gap: 6,
    },
    tweetItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 8,
        backgroundColor: '#f8fafc',
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#f1f5f9',
    },
    tweetItemExcluded: {
        opacity: 0.45,
        backgroundColor: '#f1f5f9',
    },
    checkboxIcon: {
        fontSize: 13,
        marginRight: 8,
    },
    tweetTextCol: {
        flex: 1,
    },
    tweetItemTime: {
        fontSize: 10,
        color: '#94a3b8',
        fontWeight: '600',
    },
    tweetItemContent: {
        fontSize: 12,
        color: '#1e293b',
        marginTop: 1,
    },
    tweetContentExcludedText: {
        color: '#64748b',
    },
    footerBtnContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
    },
    closeBtn: {
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#f1f5f9',
    },
    closeBtnText: {
        fontSize: 12,
        color: '#64748b',
        fontWeight: 'bold',
    },
    exportActionGroup: {
        flexDirection: 'row',
        gap: 6,
    },
    pdfBtn: {
        backgroundColor: '#0288d1',
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    pdfBtnText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 12,
    },
    excelBtn: {
        backgroundColor: '#059669',
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    excelBtnMobile: {
        backgroundColor: '#64748b',
    },
    excelBtnText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 12,
    },
    btnDisabled: {
        opacity: 0.6,
    },
});