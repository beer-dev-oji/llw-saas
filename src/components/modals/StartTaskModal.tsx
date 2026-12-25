// src/components/modals/StartTaskModal.tsx
import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { LIMITS } from '../../constants';
import { SleepType, DbCustomCategory } from '../../types';
import {
    normalizeTimeInput,
    isValidTimeFormat,
    calculateDurationMin,
    isValidDateFormat,
    formatHHMM,
    formatYYYYMMDD,
    sanitizeText,
} from '../../utils/security';
import { BaseModal } from '../common/BaseModal';
import { CategorySelectGroup } from '../views/CategorySelectGroup';

type Props = {
    visible: boolean;
    categories: DbCustomCategory[];
    historySuggestions?: Record<string, string[]>;
    initialDate?: string;      // YYYY-MM-DD
    initialStartTime?: string; // HH:mm
    initialEndTime?: string;   // HH:mm
    onClose: () => void;
    onStartRealtime: (title: string, category: string, sleepType: SleepType | null) => void;
    onSaveManual: (
        title: string,
        category: string,
        sleepType: SleepType | null,
        targetDate: string,
        startTime: string,
        endTime: string,
        comment: string,
        durationMin: number
    ) => void;
};

export const StartTaskModal: React.FC<Props> = ({
    visible,
    categories,
    historySuggestions = {},
    initialDate,
    initialStartTime,
    initialEndTime,
    onClose,
    onStartRealtime,
    onSaveManual,
}) => {
    const [tab, setTab] = useState<'realtime' | 'manual'>('realtime');
    const [selectedCategory, setSelectedCategory] = useState<string>('RW(活動)');
    const [title, setTitle] = useState('');
    const [sleepType, setSleepType] = useState<SleepType>('MAIN');

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const [targetDate, setTargetDate] = useState(formatYYYYMMDD(now));
    const [startTime, setStartTime] = useState(formatHHMM(oneHourAgo));
    const [endTime, setEndTime] = useState(formatHHMM(now));
    const [manualComment, setManualComment] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [pickerMode, setPickerMode] = useState<'date' | 'start' | 'end' | null>(null);

    useEffect(() => {
        if (visible) {
            const cur = new Date();
            setTargetDate(initialDate || formatYYYYMMDD(cur));
            setStartTime(initialStartTime || formatHHMM(new Date(cur.getTime() - 60 * 60 * 1000)));
            setEndTime(initialEndTime || formatHHMM(cur));
            if (initialStartTime) {
                setTab('manual');
            }
        }
    }, [visible, initialDate, initialStartTime, initialEndTime]);

    const resetAndClose = () => {
        setTitle('');
        setSelectedCategory('RW(活動)');
        setManualComment('');
        setErrorMessage('');
        setPickerMode(null);
        onClose();
    };

    const getResolvedTitle = () => {
        const trimmed = title.trim();
        return trimmed.length > 0 ? sanitizeText(trimmed, LIMITS.MAX_TITLE_LENGTH) : selectedCategory;
    };

    const handleStartRealtime = () => {
        const finalTitle = getResolvedTitle();
        const finalSleepType = selectedCategory === '睡眠' ? sleepType : null;
        onStartRealtime(finalTitle, selectedCategory, finalSleepType);
        resetAndClose();
    };

    const handleSaveManual = () => {
        setErrorMessage('');
        const finalTitle = getResolvedTitle();
        const finalSleepType = selectedCategory === '睡眠' ? sleepType : null;

        if (!isValidDateFormat(targetDate)) {
            setErrorMessage('日付は「YYYY-MM-DD」で正しく入力してください。');
            return;
        }

        const normStart = normalizeTimeInput(startTime);
        const normEnd = normalizeTimeInput(endTime);

        if (!isValidTimeFormat(normStart) || !isValidTimeFormat(normEnd)) {
            setErrorMessage('時刻は「14:00」または「1400」のように正しく入力してください。');
            return;
        }

        const duration = calculateDurationMin(normStart, normEnd);
        if (duration === null || duration === 0) {
            setErrorMessage('開始時刻と終了時刻を正しく設定してください。');
            return;
        }

        const cleanComment = sanitizeText(manualComment, LIMITS.MAX_COMMENT_LENGTH);
        onSaveManual(
            finalTitle,
            selectedCategory,
            finalSleepType,
            targetDate,
            normStart,
            normEnd,
            cleanComment,
            duration
        );
        resetAndClose();
    };

    const handleKeyPress = (e: any) => {
        if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (tab === 'realtime') handleStartRealtime();
            else handleSaveManual();
        }
    };

    const onPickerChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
        if (event.type === 'dismissed' || !selectedDate) {
            setPickerMode(null);
            return;
        }
        if (pickerMode === 'date') setTargetDate(formatYYYYMMDD(selectedDate));
        else if (pickerMode === 'start') setStartTime(formatHHMM(selectedDate));
        else if (pickerMode === 'end') setEndTime(formatHHMM(selectedDate));
        setPickerMode(null);
    };

    const currentCategorySuggestions = (historySuggestions[selectedCategory] || []).slice(0, 3);

    // フッター固定ボタン群
    const footerButtons = (
        <View style={styles.footerBtnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={resetAndClose}>
                <Text style={styles.cancelText}>キャンセル</Text>
            </TouchableOpacity>
            <TouchableOpacity
                style={styles.submitBtn}
                onPress={tab === 'realtime' ? handleStartRealtime : handleSaveManual}
            >
                <Text style={styles.submitText}>
                    {tab === 'realtime' ? '⏱ 計測スタート！' : 'ログを保存'}
                </Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <BaseModal
            visible={visible}
            onClose={resetAndClose}
            title={tab === 'realtime' ? '⏱ 計測を始める' : '✍️ 過去の記録を入力'}
            subtitle="カテゴリを選んでタスクを記録します"
            footerButtons={footerButtons}
            maxWidth={460}
        >
            {/* タブ切り替え */}
            <View style={styles.tabRow}>
                <TouchableOpacity
                    style={[styles.tab, tab === 'realtime' && styles.activeTab]}
                    onPress={() => { setTab('realtime'); setErrorMessage(''); }}
                >
                    <Text style={[styles.tabText, tab === 'realtime' && styles.activeTabText]}>
                        ⏱ 今すぐ計測
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, tab === 'manual' && styles.activeTab]}
                    onPress={() => { setTab('manual'); setErrorMessage(''); }}
                >
                    <Text style={[styles.tabText, tab === 'manual' && styles.activeTabText]}>
                        ✍️ 過去の記録を入力
                    </Text>
                </TouchableOpacity>
            </View>

            {errorMessage ? (
                <View style={styles.errorBox}>
                    <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
                </View>
            ) : null}

            {/* カテゴリ選択 */}
            <CategorySelectGroup
                categories={categories}
                selectedCategory={selectedCategory}
                selectedSleepType={sleepType}
                onSelectCategory={setSelectedCategory}
                onSelectSleepType={setSleepType}
            />

            {/* 履歴サジェスト */}
            {currentCategorySuggestions.length > 0 && (
                <View style={styles.suggestionSection}>
                    <Text style={styles.label}>履歴から入力：</Text>
                    <View style={styles.suggestionWrap}>
                        {currentCategorySuggestions.map((sug, i) => (
                            <TouchableOpacity
                                key={i}
                                style={[styles.suggestionChip, title === sug && styles.suggestionChipActive]}
                                onPress={() => setTitle(sug)}
                            >
                                <Text
                                    style={[styles.suggestionText, title === sug && styles.suggestionTextActive]}
                                    numberOfLines={1}
                                >
                                    {sug}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            )}

            {/* タスク名入力 */}
            <Text style={styles.label}>タスク名（空欄なら「{selectedCategory}」になります）：</Text>
            <TextInput
                style={styles.input}
                placeholder="例：図書館、プログラミング、散歩"
                placeholderTextColor="#94a3b8"
                maxLength={LIMITS.MAX_TITLE_LENGTH}
                value={title}
                onChangeText={setTitle}
                onKeyPress={handleKeyPress}
            />

            {/* 手動入力タブ専用フィールド */}
            {tab === 'manual' && (
                <View style={styles.manualFields}>
                    <Text style={styles.label}>日付 (YYYY-MM-DD)：</Text>
                    {Platform.OS === 'web' ? (
                        <TextInput
                            style={styles.input}
                            value={targetDate}
                            onChangeText={setTargetDate}
                            placeholder="YYYY-MM-DD"
                            placeholderTextColor="#94a3b8"
                        />
                    ) : (
                        <TouchableOpacity style={styles.datePickerBtn} onPress={() => setPickerMode('date')}>
                            <Text style={styles.datePickerText}>📅 {targetDate}</Text>
                        </TouchableOpacity>
                    )}

                    <View style={styles.timeRow}>
                        <View style={styles.timeCol}>
                            <Text style={styles.subLabel}>開始時刻</Text>
                            {Platform.OS === 'web' ? (
                                <TextInput
                                    style={styles.input}
                                    value={startTime}
                                    onChangeText={setStartTime}
                                    onBlur={() => setStartTime(normalizeTimeInput(startTime))}
                                    placeholder="HH:mm"
                                    placeholderTextColor="#94a3b8"
                                />
                            ) : (
                                <TouchableOpacity style={styles.datePickerBtn} onPress={() => setPickerMode('start')}>
                                    <Text style={styles.datePickerText}>🕒 {startTime}</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                        <View style={styles.timeCol}>
                            <Text style={styles.subLabel}>終了時刻</Text>
                            {Platform.OS === 'web' ? (
                                <TextInput
                                    style={styles.input}
                                    value={endTime}
                                    onChangeText={setEndTime}
                                    onBlur={() => setEndTime(normalizeTimeInput(endTime))}
                                    placeholder="HH:mm"
                                    placeholderTextColor="#94a3b8"
                                />
                            ) : (
                                <TouchableOpacity style={styles.datePickerBtn} onPress={() => setPickerMode('end')}>
                                    <Text style={styles.datePickerText}>🕒 {endTime}</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    <Text style={styles.label}>メモ・感想（任意）：</Text>
                    <TextInput
                        style={[styles.input, { minHeight: 60 }]}
                        placeholder="例：集中できた、少し疲れが出た"
                        placeholderTextColor="#94a3b8"
                        value={manualComment}
                        onChangeText={setManualComment}
                        onKeyPress={handleKeyPress}
                        multiline
                    />
                </View>
            )}

            {Platform.OS === 'web' && (
                <Text style={styles.webShortcutHint}>💡 Ctrl + Enter で確定</Text>
            )}

            {pickerMode && Platform.OS !== 'web' && (
                <DateTimePicker
                    value={new Date()}
                    mode={pickerMode === 'date' ? 'date' : 'time'}
                    is24Hour={true}
                    display="default"
                    onChange={onPickerChange}
                />
            )}
        </BaseModal>
    );
};

const styles = StyleSheet.create({
    tabRow: {
        flexDirection: 'row',
        backgroundColor: '#f1f5f9',
        borderRadius: 8,
        padding: 4,
        marginBottom: 12,
    },
    tab: {
        flex: 1,
        paddingVertical: 8,
        alignItems: 'center',
        borderRadius: 6,
    },
    activeTab: {
        backgroundColor: '#ffffff',
        elevation: 1,
    },
    tabText: {
        fontSize: 13,
        fontWeight: 'bold',
        color: '#64748b',
    },
    activeTabText: {
        color: '#0288d1',
    },
    errorBox: {
        backgroundColor: '#ffebee',
        padding: 8,
        borderRadius: 6,
        marginBottom: 10,
    },
    errorText: {
        color: '#c62828',
        fontSize: 12,
        fontWeight: 'bold',
    },
    label: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#475569',
        marginTop: 8,
        marginBottom: 6,
    },
    subLabel: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#64748b',
        marginBottom: 4,
    },
    suggestionSection: {
        marginBottom: 6,
    },
    suggestionWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 6,
    },
    suggestionChip: {
        backgroundColor: '#f1f5f9',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
    },
    suggestionChipActive: {
        backgroundColor: '#e0f2fe',
        borderWidth: 1,
        borderColor: '#38bdf8',
    },
    suggestionText: {
        fontSize: 12,
        color: '#334155',
    },
    suggestionTextActive: {
        color: '#0369a1',
        fontWeight: 'bold',
    },
    input: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        padding: 10,
        fontSize: 14,
        color: '#1e293b',
        marginBottom: 10,
    },
    manualFields: {
        marginTop: 4,
    },
    datePickerBtn: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        padding: 10,
        marginBottom: 10,
    },
    datePickerText: {
        fontSize: 14,
        color: '#1e293b',
        fontWeight: '600',
    },
    timeRow: {
        flexDirection: 'row',
        gap: 10,
    },
    timeCol: {
        flex: 1,
    },
    webShortcutHint: {
        fontSize: 11,
        color: '#94a3b8',
        textAlign: 'right',
        marginTop: 4,
    },
    footerBtnRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 10,
        width: '100%',
    },
    cancelBtn: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#f1f5f9',
    },
    cancelText: {
        color: '#64748b',
        fontWeight: '600',
        fontSize: 13,
    },
    submitBtn: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#0288d1',
    },
    submitText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 13,
    },
});