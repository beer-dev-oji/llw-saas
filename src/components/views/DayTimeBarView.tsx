// src/components/DayTimeBarView.tsx
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    ScrollView,
    TouchableOpacity,
    Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { BaseModal } from '../common/BaseModal';
import { DbActivityLog, DbConditionLog, DbTweetLog, UnifiedLogItem, DbCustomCategory } from '../../types';
import { DEFAULT_CATEGORIES, CONDITION_TIMING_KEYS } from '../../constants';
import { formatHHMM, formatYYYYMMDD, scoreToLevel } from '../../utils/security';

type Props = {
    currentDate: string; // ターゲット日付（YYYY-MM-DD）
    onDateChange: (dateStr: string) => void;
    activities: DbActivityLog[];
    tweets: DbTweetLog[];
    conditions: DbConditionLog[];
    categories?: DbCustomCategory[];
    showActiveTimeGuide?: boolean; // ◀ 目安線を表示するか
    activeStartHour?: number;      // ◀ デフォルト 8
    activeEndHour?: number;        // ◀ デフォルト 17
    onOpenConditionModal: (targetDate: string, timingKey: string, timingLabel: string, fatigue?: number, mood?: number) => void;
    onEditTask: (item: UnifiedLogItem) => void;
    onSelectEmptyTime: (targetDate: string, startTimeHHMM: string) => void;
};

type ActivitySlice = {
    sliceId: string;
    act: DbActivityLog;
    startMin: number;      // その日の0:00からの開始分数 (0〜1440)
    durationMin: number;   // その日の中での表示分数
    startHHMM: string;     // 全体の開始時刻
    endHHMM: string;       // 全体の終了時刻
};

// 1時間あたりの高さ（px）
const HOUR_HEIGHT = 44;
const MINUTE_HEIGHT = HOUR_HEIGHT / 60;
// const DAY_BLOCK_HEIGHT の定義を正確に設定
const DAY_BLOCK_HEIGHT = 1162;

const TIMING_DEFS = [
    { key: CONDITION_TIMING_KEYS.WAKE, label: '起床', icon: '☀️' },
    { key: CONDITION_TIMING_KEYS.START, label: '活動前', icon: '🏃' },
    { key: CONDITION_TIMING_KEYS.END, label: '活動後', icon: '☕' },
    { key: CONDITION_TIMING_KEYS.SLEEP, label: '就寝', icon: '🌙' },
];

export const DayTimeBarView: React.FC<Props> = ({
    currentDate,
    onDateChange,
    activities,
    tweets,
    conditions,
    categories = [],
    showActiveTimeGuide = true,
    activeStartHour = 8,
    activeEndHour = 17,
    onOpenConditionModal,
    onEditTask,
    onSelectEmptyTime,
}) => {
    const scrollViewRef = useRef<any>(null);    // ScrollViewの参照
    const isProgrammaticScroll = useRef(false); // プログラムによるスクロール中かどうかのフラグ
    const [showDatePicker, setShowDatePicker] = useState(false);    // 日付ピッカー表示フラグ
    const [conflictModalSlices, setConflictModalSlices] = useState<ActivitySlice[] | null>(null);   // 📋 重なりタスク調停モーダル用ステート
    
    // --- 範囲外日付へのスクロール予約Ref ---
    const pendingScrollDateRef = useRef<string | null>(null);

    // 【初期設計】過去7日 ＋ 今日 ＋ 未来1日
    const [pastDaysCount, setPastDaysCount] = useState(7);
    const [futureDaysCount, setFutureDaysCount] = useState(1);
    const [hasInitialScrolled, setHasInitialScrolled] = useState(false);

    // 今日を起点とした連続日付配列を生成
    const displayDates = useMemo(() => {
        const list: string[] = [];
        const today = new Date();
        const baseDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        for (let i = -pastDaysCount; i <= futureDaysCount; i++) {
            const target = new Date(baseDate);
            target.setDate(baseDate.getDate() + i);
            list.push(formatYYYYMMDD(target));
        }
        return list;
    }, [pastDaysCount, futureDaysCount]);

    // --- 配列拡張完了時に予約スクロールを実行するフック ---
    useEffect(() => {
        if (pendingScrollDateRef.current) {
            const target = pendingScrollDateRef.current;
            pendingScrollDateRef.current = null;
            setTimeout(() => {
                scrollToDate(target);
            }, 80);
        }
    }, [displayDates]);

    // 【初期フォーカス】初回マウント時に「今日の現在時刻」へ自動スクロール
    useEffect(() => {
        if (!hasInitialScrolled && displayDates.length > 0) {
            const todayStr = formatYYYYMMDD(new Date());
            const todayIndex = displayDates.indexOf(todayStr);

            if (todayIndex !== -1) {
                const currentHour = new Date().getHours();
                // 今日のブロック先頭Y座標 ＋ 現在時刻（-2時間ほど手前にして見やすく）
                const targetHourOffset = Math.max(0, currentHour - 2) * HOUR_HEIGHT;
                const targetY = todayIndex * DAY_BLOCK_HEIGHT + targetHourOffset + 40;

                setTimeout(() => {
                    scrollViewRef.current?.scrollTo({ y: targetY, animated: false });
                    setHasInitialScrolled(true);
                }, 150);
            }
        }
    }, [displayDates, hasInitialScrolled]);

    // ナビボタンで日付が変わった時のスクロール（フラグを立てて追従検知を一時休止）
    const scrollToDate = (dateStr: string) => {
        const index = displayDates.indexOf(dateStr);
        if (index !== -1) {
            isProgrammaticScroll.current = true;
            const targetY = index * DAY_BLOCK_HEIGHT + 40;
            scrollViewRef.current?.scrollTo({ y: targetY, animated: true });

            setTimeout(() => {
                isProgrammaticScroll.current = false;
            }, 500);
        }
    };

    // --- 範囲外の日付でも配列を自動拡張して確実にジャンプするナビゲーション関数 ---
    const navigateToDate = (targetDateStr: string) => {
        onDateChange(targetDateStr);

        const today = new Date();
        const baseDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const [ty, tm, td] = targetDateStr.split('-').map(Number);
        const targetDate = new Date(ty, tm - 1, td);
        const diffDays = Math.round((targetDate.getTime() - baseDate.getTime()) / (1000 * 60 * 60 * 24));

        let needsExpand = false;
        if (diffDays < -pastDaysCount) {
            setPastDaysCount(Math.abs(diffDays) + 3); // 余裕を持って3日多く拡張
            needsExpand = true;
        } else if (diffDays > futureDaysCount) {
            setFutureDaysCount(diffDays + 3);
            needsExpand = true;
        }

        if (needsExpand) {
            pendingScrollDateRef.current = targetDateStr;
        } else {
            scrollToDate(targetDateStr);
        }
    };

    // 手動スクロール時に現在の日付を検知してヘッダーを追従更新
    const handleScroll = (event: any) => {
        if (isProgrammaticScroll.current) return;

        const scrollY = event.nativeEvent.contentOffset.y;
        // 上部ボタン(約43px)を差し引き、画面の上部〜中央付近（+250px）で判定
        const relativeY = Math.max(0, scrollY - 43 + 250);
        const index = Math.floor(relativeY / DAY_BLOCK_HEIGHT);
        const clampedIndex = Math.max(0, Math.min(displayDates.length - 1, index));

        const detectedDate = displayDates[clampedIndex];
        if (detectedDate && detectedDate !== currentDate) {
            onDateChange(detectedDate);
        }
    };

    // 日付ナビボタンで前日・翌日を切り替え
    const handleShiftDay = (diffDays: number) => {
        const [y, m, d] = currentDate.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        date.setDate(date.getDate() + diffDays);
        navigateToDate(formatYYYYMMDD(date));
    };

    // --- 日またぎタスクを前日と翌日のViewスライスに切り分ける ---
    const activitiesByDate = useMemo(() => {
        const map: Record<string, ActivitySlice[]> = {};

        activities.forEach((act) => {
            const start = new Date(act.start_time);
            const end = new Date(act.end_time);
            const startDateStr = formatYYYYMMDD(start);
            const endDateStr = formatYYYYMMDD(end);

            const startHHMM = formatHHMM(start);
            const endHHMM = formatHHMM(end);

            if (startDateStr === endDateStr) {
                // 同一日で完結するタスク
                const startMin = start.getHours() * 60 + start.getMinutes();
                if (!map[startDateStr]) map[startDateStr] = [];
                map[startDateStr].push({
                    sliceId: act.id,
                    act,
                    startMin,
                    durationMin: act.duration_min,
                    startHHMM,
                    endHHMM,
                });
            } else {
                // 日またぎタスク（例: 23:00 〜 翌07:00）
                // ① 開始日側（開始時刻 〜 24:00）
                const startDayStartMin = start.getHours() * 60 + start.getMinutes();
                const startDayDuration = Math.max(0, 1440 - startDayStartMin);
                if (startDayDuration > 0) {
                    if (!map[startDateStr]) map[startDateStr] = [];
                    map[startDateStr].push({
                        sliceId: `${act.id}_start`,
                        act,
                        startMin: startDayStartMin,
                        durationMin: startDayDuration,
                        startHHMM,
                        endHHMM,
                    });
                }

                // ② 終了日側（00:00 〜 終了時刻）
                const endDayDuration = end.getHours() * 60 + end.getMinutes();
                if (endDayDuration > 0) {
                    if (!map[endDateStr]) map[endDateStr] = [];
                    map[endDateStr].push({
                        sliceId: `${act.id}_end`,
                        act,
                        startMin: 0,
                        durationMin: endDayDuration,
                        startHHMM,
                        endHHMM,
                    });
                }
            }
        });

        return map;
    }, [activities]);

    // 全つぶやきをローカル日付＆hourごとに集計
    const tweetsByDateAndHour = useMemo(() => {
        const map: Record<string, Record<number, number>> = {};
        tweets.forEach((tw) => {
            const date = new Date(tw.posted_at);
            const dateStr = formatYYYYMMDD(date);
            const hour = date.getHours();
            if (!map[dateStr]) map[dateStr] = {};
            map[dateStr][hour] = (map[dateStr][hour] || 0) + 1;
        });
        return map;
    }, [tweets]);

    // 全体調データを日付＆timingKeyごとに集計
    const conditionsByDate = useMemo(() => {
        const map: Record<string, Record<string, DbConditionLog>> = {};
        conditions.forEach((c) => {
            if (!map[c.target_date]) map[c.target_date] = {};
            map[c.target_date][c.timing_key] = c;
        });
        return map;
    }, [conditions]);

    // カテゴリ色マップの生成を動的カテゴリ優先に変更
    const categoryColorMap = useMemo(() => {
        const map: Record<string, string> = {};
        (categories.length > 0 ? categories : DEFAULT_CATEGORIES).forEach((c) => {
            map[c.name] = c.color;
        });
        return map;
    }, [categories]);

    // 0:00〜23:00の時間帯配列
    const hours = Array.from({ length: 24 }, (_, i) => i);

    // 日付ピッカーで選択された日付を反映
    const onNativeDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
        setShowDatePicker(false);
        if (event.type !== 'dismissed' && selectedDate) {
            navigateToDate(formatYYYYMMDD(selectedDate));
        }
    };

    // 日付文字列から曜日を取得するユーティリティ関数
    const getDayOfWeekStr = (dateStr: string) => {
        const [y, m, d] = dateStr.split('-').map(Number);
        const day = new Date(y, m - 1, d).getDay();
        const days = ['日', '月', '火', '水', '木', '金', '土'];
        return days[day];
    };

    // 編集モーダルを起動する共通関数
    const triggerEditTask = (slice: ActivitySlice) => {
        const act = slice.act;
        onEditTask({
            id: act.id,
            type: 'TASK',
            timestamp: act.start_time,
            displayTime: `${slice.startHHMM}-${slice.endHHMM}`,
            title: act.task_name,
            category: act.category,
            sleepType: act.sleep_type,
            duration: `${act.duration_min}m`,
            durationMin: act.duration_min,
            comment: act.comment || '',
            rawActivity: act,
        });
    };

    // タスクバータップ時の重なり判定ハンドラー
    const handleTaskBarPress = (targetSlice: ActivitySlice, daySlices: ActivitySlice[]) => {
        // minHeight: 20px に相当する表示上の有効分数（約27.3分）
        const visualMin = 20 / MINUTE_HEIGHT;

        const targetStart = targetSlice.startMin;
        const targetEnd = targetSlice.startMin + Math.max(targetSlice.durationMin, visualMin);

        // タップされた位置と重なっているタスクをすべて抽出
        const overlapping = daySlices.filter((s) => {
            const sStart = s.startMin;
            const sEnd = s.startMin + Math.max(s.durationMin, visualMin);
            return targetStart < sEnd && sStart < targetEnd;
        }).sort((a, b) => new Date(a.act.start_time).getTime() - new Date(b.act.start_time).getTime());

        if (overlapping.length <= 1) {
            triggerEditTask(targetSlice);
        } else {
            setConflictModalSlices(overlapping);
        }
    };

    return (
        <View style={styles.container}>
            {/* 上部ナビゲーション（◀前日 ターゲット日付 翌日▶） */}
            <View style={styles.dateNav}>
                <TouchableOpacity style={styles.navBtn} onPress={() => handleShiftDay(-1)}>
                    <Text style={styles.navBtnText}>◀ 前日</Text>
                </TouchableOpacity>

                {Platform.OS === 'web' ? (
                    <View style={styles.webDateWrap}>
                        <Text style={styles.dateText}>📅 {currentDate} ▼</Text>
                        <input
                            type="date"
                            value={currentDate}
                            onChange={(e) => {
                                if (e.target.value) {
                                    navigateToDate(e.target.value);
                                }
                            }}
                            style={styles.webDateInput}
                        />
                    </View>
                ) : (
                    <TouchableOpacity style={styles.dateCenterBtn} onPress={() => setShowDatePicker(true)}>
                        <Text style={styles.dateText}>📅 {currentDate} ▼</Text>
                    </TouchableOpacity>
                )}

                <TouchableOpacity style={styles.navBtn} onPress={() => handleShiftDay(1)}>
                    <Text style={styles.navBtnText}>翌日 ▶</Text>
                </TouchableOpacity>
            </View>

            {showDatePicker && Platform.OS !== 'web' && (
                <DateTimePicker
                    value={new Date(currentDate)}
                    mode="date"
                    display="default"
                    onChange={onNativeDateChange}
                />
            )}

            {/* 2. 縦シームレス連続スクロール領域 */}
            <ScrollView
                ref={scrollViewRef}
                style={styles.scrollArea}
                showsVerticalScrollIndicator={true}
                keyboardShouldPersistTaps="handled"
                onScroll={handleScroll}       // 追従スクロール検知
                scrollEventThrottle={64}      // 64msごとに間引いて超軽量に検知
            >
                {/* 過去方向へ 7日間（1週間単位）追加読み込み */}
                <TouchableOpacity
                    style={styles.loadMoreBtn}
                    onPress={() => setPastDaysCount((prev) => prev + 7)}
                >
                    <Text style={styles.loadMoreText}>▲ さらに1週間分（7日）過去を表示</Text>
                </TouchableOpacity>

                {/* 各日付のブロック */}
                {displayDates.map((dateStr) => {
                    const dayActs = activitiesByDate[dateStr] || [];
                    const dayTweets = tweetsByDateAndHour[dateStr] || {};
                    const dayConds = conditionsByDate[dateStr] || {};
                    const dayOfWeek = getDayOfWeekStr(dateStr);
                    const isToday = dateStr === formatYYYYMMDD(new Date());

                    return (
                        <View key={dateStr} style={styles.daySection}>
                            {/* 日付ヘッダー */}
                            <View style={[styles.dayHeader, isToday && styles.dayHeaderToday]}>
                                <Text style={[styles.dayHeaderText, isToday && styles.dayHeaderTextToday]}>
                                    {dateStr} ({dayOfWeek}) {isToday ? '⭐️ 本日' : ''}
                                </Text>
                            </View>

                            {/* 体調4点スマートチップ */}
                            <View style={styles.conditionRow}>
                                {TIMING_DEFS.map((def) => {
                                    const log = dayConds[def.key];
                                    const hasRecord = !!log;
                                    const fatigueLevel = scoreToLevel(log?.fatigue_score);
                                    const moodLevel = scoreToLevel(log?.mood_score);
                                    const moodEmojis = ['', '😞', '🙁', '😐', '🙂', '😊'];

                                    return (
                                        <TouchableOpacity
                                            key={def.key}
                                            style={[styles.conditionChip, hasRecord && styles.conditionChipActive]}
                                            onPress={() =>
                                                onOpenConditionModal(
                                                    dateStr,
                                                    def.key,
                                                    def.label,
                                                    log?.fatigue_score,
                                                    log?.mood_score
                                                )
                                            }
                                        >
                                            <Text style={styles.conditionChipLabel}>
                                                {def.icon} {def.label}
                                            </Text>
                                            {hasRecord ? (
                                                <Text style={styles.conditionChipStatus}>
                                                    {moodEmojis[moodLevel]} 疲{fatigueLevel}
                                                </Text>
                                            ) : (
                                                <Text style={styles.conditionChipEmpty}>＋</Text>
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {/* 24時間タイムテーブル */}
                            <View style={styles.dayGridArea}>
                                {hours.map((hour) => {
                                    const hourStr = `${String(hour).padStart(2, '0')}:00`;
                                    const tweetCount = dayTweets[hour] || 0;

                                    return (
                                        <TouchableOpacity
                                            key={hour}
                                            style={styles.gridRow}
                                            activeOpacity={0.7}
                                            onPress={() => onSelectEmptyTime(dateStr, hourStr)}
                                        >
                                            <View style={styles.timeLabelCol}>
                                                <Text style={styles.timeLabelText}>{hourStr}</Text>
                                            </View>
                                            <View style={styles.gridLineArea}>
                                                <View style={styles.gridLine} />
                                                
                                                {/* 💬 つぶやき件数バブル */}
                                                {tweetCount > 0 && (
                                                    <View style={styles.tweetBubble}>
                                                        <Text style={styles.tweetBubbleText}>💬 {tweetCount}</Text>
                                                    </View>
                                                )}
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })}

                                {/* タスクバー描画 */}
                                {[...dayActs]
                                    .sort((a, b) => b.durationMin - a.durationMin)
                                    .map((slice) => {
                                        const act = slice.act;
                                        const top = slice.startMin * MINUTE_HEIGHT;
                                        const height = Math.max(20, slice.durationMin * MINUTE_HEIGHT);
                                        const barColor = categoryColorMap[act.category] || '#0288d1';
                                        // ◀ 短いタスクほど手前に浮き出るよう動的zIndex（最大1440）
                                        const dynamicZIndex = Math.max(1, 1440 - slice.durationMin);

                                        return (
                                            <TouchableOpacity
                                                key={slice.sliceId}
                                                style={[
                                                    styles.taskBar,
                                                    {
                                                        top,
                                                        height,
                                                        backgroundColor: barColor,
                                                        zIndex: dynamicZIndex,
                                                    },
                                                ]}
                                                activeOpacity={0.85}
                                                // ◀ 重なり判定ハンドラーを呼び出し
                                                onPress={() => handleTaskBarPress(slice, dayActs)}
                                            >
                                                <View style={styles.taskBarContent}>
                                                    <Text style={styles.taskBarTitle} numberOfLines={1}>
                                                        {act.task_name}
                                                    </Text>
                                                    <Text style={styles.taskBarTime} numberOfLines={1}>
                                                        {slice.startHHMM}-{slice.endHHMM} ({act.duration_min}m)
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                
                                {/* 🚩 最前面に貫通する活動目安線（8:00開始 ＆ 17:00終了） */}
                                {showActiveTimeGuide && (
                                    <>
                                        <View
                                            style={[styles.globalGuideLineContainer, { top: activeStartHour * HOUR_HEIGHT }]}
                                            pointerEvents="none"
                                        >
                                            <View style={styles.guideLineRed} />
                                            <View style={styles.guideBadge}>
                                                <Text style={styles.guideBadgeText}>🚩 活動開始目安 ({activeStartHour}:00)</Text>
                                            </View>
                                        </View>
                                        <View
                                            style={[styles.globalGuideLineContainer, { top: activeEndHour * HOUR_HEIGHT }]}
                                            pointerEvents="none"
                                        >
                                            <View style={styles.guideLineRed} />
                                            <View style={styles.guideBadge}>
                                                <Text style={styles.guideBadgeText}>☕️ 活動終了目安 ({activeEndHour}:00)</Text>
                                            </View>
                                        </View>
                                    </>
                                )}
                                    
                            </View>
                        </View>
                    );
                })}

                {/* 未来方向へ追加読み込み */}
                <TouchableOpacity
                    style={styles.loadMoreBtn}
                    onPress={() => setFutureDaysCount((prev) => prev + 3)}
                >
                    <Text style={styles.loadMoreText}>▼ さらに先の生活リズムを表示（＋3日）</Text>
                </TouchableOpacity>
            </ScrollView>
            {/* 今日以外を見ている時だけ出現する「今日へ戻る」スマートボタン */}
            {currentDate !== formatYYYYMMDD(new Date()) && (
                <TouchableOpacity
                    style={styles.backToTodayBtn}
                    activeOpacity={0.85}
                    onPress={() => {
                        const todayStr = formatYYYYMMDD(new Date());
                        onDateChange(todayStr);
                        scrollToDate(todayStr);
                    }}
                >
                    <Text style={styles.backToTodayText}>⭐️ 今日へ戻る</Text>
                </TouchableOpacity>
            )}
            
            {/* 📋 重複タスク調停（選択）モーダル */}
            <BaseModal
                visible={conflictModalSlices !== null}
                onClose={() => setConflictModalSlices(null)}
                title="📋 タスクの選択"
                subtitle="編集したいタスクをタップしてください"
                maxWidth={400}
            >
                <View style={styles.conflictList}>
                    {conflictModalSlices?.map((slice) => {
                        const act = slice.act;
                        const barColor = categoryColorMap[act.category] || '#0288d1';
                        return (
                            <TouchableOpacity
                                key={slice.sliceId}
                                style={styles.conflictItem}
                                activeOpacity={0.7}
                                onPress={() => {
                                    setConflictModalSlices(null);
                                    triggerEditTask(slice);
                                }}
                            >
                                <View style={[styles.conflictColorBar, { backgroundColor: barColor }]} />
                                <View style={styles.conflictItemInfo}>
                                    <Text style={styles.conflictTitle} numberOfLines={1}>
                                        {act.task_name}
                                    </Text>
                                    <Text style={styles.conflictTime}>
                                        {slice.startHHMM}〜{slice.endHHMM} ({act.duration_min}分) / {act.category}
                                    </Text>
                                </View>
                                <Text style={styles.conflictArrow}>✏️</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </BaseModal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    dateNav: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#ffffff',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    navBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        backgroundColor: '#f1f5f9',
    },
    navBtnText: { fontSize: 12, fontWeight: 'bold', color: '#475569' },
    dateCenterBtn: { paddingVertical: 4, paddingHorizontal: 8 },
    webDateWrap: { position: 'relative', paddingVertical: 4, paddingHorizontal: 8 },
    webDateInput: {
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        opacity: 0,
        cursor: 'pointer',
    },
    dateText: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
    scrollArea: { flex: 1 },
    loadMoreBtn: {
        paddingVertical: 12,
        backgroundColor: '#f8fafc',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderTopWidth: 1,
        borderColor: '#e2e8f0',
    },
    loadMoreText: { fontSize: 12, fontWeight: 'bold', color: '#0288d1' },
    daySection: {
        backgroundColor: '#ffffff',
        borderBottomWidth: 4,
        borderBottomColor: '#cbd5e1',
        marginBottom: 8,
    },
    dayHeader: {
        backgroundColor: '#f8fafc',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    dayHeaderToday: {
        backgroundColor: '#eff6ff',
        borderLeftWidth: 4,
        borderLeftColor: '#0288d1',
    },
    dayHeaderText: { fontSize: 14, fontWeight: 'bold', color: '#334155' },
    dayHeaderTextToday: { color: '#0288d1' },
    conditionRow: {
        flexDirection: 'row',
        backgroundColor: '#ffffff',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
        gap: 6,
    },
    conditionChip: {
        flex: 1,
        paddingVertical: 6,
        paddingHorizontal: 4,
        borderRadius: 8,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        alignItems: 'center',
    },
    conditionChipActive: { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' },
    conditionChipLabel: { fontSize: 10, fontWeight: 'bold', color: '#64748b' },
    conditionChipStatus: { fontSize: 11, fontWeight: 'bold', color: '#0288d1', marginTop: 2 },
    conditionChipEmpty: { fontSize: 12, fontWeight: 'bold', color: '#94a3b8', marginTop: 1 },
    dayGridArea: {
        height: 24 * HOUR_HEIGHT,
        position: 'relative',
    },
    gridRow: {
        height: HOUR_HEIGHT,
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    timeLabelCol: {
        width: 52,
        paddingRight: 6,
        alignItems: 'flex-end',
        transform: [{ translateY: -7 }],
    },
    timeLabelText: {
        fontSize: 11,
        color: '#94a3b8',
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    gridLineArea: { flex: 1, height: '100%', position: 'relative' },
    gridLine: { borderTopWidth: 1, borderTopColor: '#f1f5f9', width: '100%' },
    tweetBubble: {
        position: 'absolute',
        right: 12,
        top: 4,
        backgroundColor: '#e0f2fe',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#bae6fd',
        zIndex: 10,
    },
    tweetBubbleText: { fontSize: 10, fontWeight: 'bold', color: '#0369a1' },
    taskBar: {
        position: 'absolute',
        left: 56,
        right: 14,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 4,
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    taskBarContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    taskBarTitle: {
        color: '#ffffff',
        fontSize: 12,
        fontWeight: 'bold',
        flex: 1,
        marginRight: 6,
    },
    taskBarTime: {
        color: 'rgba(255, 255, 255, 0.9)',
        fontSize: 10,
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    backToTodayBtn: {
        position: 'absolute',
        bottom: 90,
        right: 20,
        backgroundColor: '#1e293b', // ダークトーンで上品に
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
        elevation: 6,
        flexDirection: 'row',
        alignItems: 'center',
        zIndex: 99,
    },
    backToTodayText: {
        color: '#ffffff',
        fontSize: 13,
        fontWeight: 'bold',
    },
    guideLineContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        zIndex: 5,
    },
    guideLineRed: {
        flex: 1,
        borderTopWidth: 1.5,
        borderColor: '#ef4444',
        borderStyle: 'dashed',
    },
    guideBadge: {
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 4,
        marginLeft: 8,
    },
    guideBadgeText: {
        fontSize: 9,
        fontWeight: 'bold',
        color: '#dc2626',
    },
    // src/components/views/DayTimeBarView.tsx

    // 📋 重なりタスク調停モーダル用スタイル
    conflictList: {
        gap: 8,
        paddingVertical: 4,
    },
    conflictItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        borderRadius: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    conflictColorBar: {
        width: 5,
        height: 32,
        borderRadius: 3,
        marginRight: 10,
    },
    conflictItemInfo: {
        flex: 1,
    },
    conflictTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    conflictTime: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 2,
    },
    conflictArrow: {
        fontSize: 14,
        marginLeft: 8,
    },
    // 最前面貫通・目安線コンテナ
    globalGuideLineContainer: {
        position: 'absolute',
        left: 52, // 時間軸ラベルの右端からスタート
        right: 10,
        flexDirection: 'row',
        alignItems: 'center',
        zIndex: 2000, // ◀ 全タスクバーを貫通する圧倒的最前面
    },
});