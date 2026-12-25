// src/components/EditLogModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
    StyleSheet,
    Text,
    View,
    Modal,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Platform,
    KeyboardAvoidingView,
    Switch,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { UnifiedLogItem, SleepType } from '../../types';
import { DEFAULT_CATEGORIES, LIMITS } from '../../constants';
import {
    sanitizeText,
    normalizeTimeInput,
    isValidTimeFormat,
    calculateDurationMin,
    isValidDateFormat,
    formatHHMM,
    formatYYYYMMDD,
} from '../../utils/security';
import { DbCustomCategory } from '../../types';
import { CategorySelectGroup } from './../views/CategorySelectGroup';

type Props = {
    visible: boolean;
    categories: DbCustomCategory[];
    targetLog: UnifiedLogItem | null;
    onClose: () => void;
    onSaveTask: (
        id: string,
        title: string,
        category: string,
        sleepType: SleepType | null,
        targetDate: string,
        startTime: string,
        endTime: string,
        comment: string,
        durationMin: number
    ) => void;
    onSaveTweet: (id: string, content: string, isSharedToSheet: boolean) => void;
};

export const EditLogModal: React.FC<Props> = ({
    visible,
    categories,
    targetLog,
    onClose,
    onSaveTask,
    onSaveTweet,
}) => {
    // 最新ReactのRef型不整合を防ぐため any で定義
    const scrollViewRef = useRef<any>(null);

    const [title, setTitle] = useState('');
    const [category, setCategory] = useState<string>('RW(活動)');      
    const [sleepType, setSleepType] = useState<SleepType>('MAIN');       
    const [comment, setComment] = useState('');
    const [targetDate, setTargetDate] = useState('');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [isSharedToSheet, setIsSharedToSheet] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [pickerMode, setPickerMode] = useState<'date' | 'start' | 'end' | null>(null);

    useEffect(() => {
        if (targetLog) {
            setTitle(targetLog.title || '');
            setCategory(targetLog.category || 'RW(活動)');
            setSleepType(targetLog.sleepType || 'MAIN');
            setComment(targetLog.comment || '');
            setIsSharedToSheet(targetLog.isSharedToSheet || false);
            setErrorMessage('');
            setPickerMode(null);

            if (targetLog.type === 'TASK' && targetLog.rawActivity) {
                const startDate = new Date(targetLog.rawActivity.start_time);
                const endDate = new Date(targetLog.rawActivity.end_time);
                setTargetDate(formatYYYYMMDD(startDate));
                setStartTime(formatHHMM(startDate));
                setEndTime(formatHHMM(endDate));
            }
        }
    }, [targetLog]);

    if (!targetLog) return null;

    const isTask = targetLog.type === 'TASK';

    const triggerError = (msg: string) => {
        setErrorMessage(msg);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    };

    const handleSave = () => {
        setErrorMessage('');
        const cleanComment = sanitizeText(comment, LIMITS.MAX_COMMENT_LENGTH);

        if (!isTask) {
            if (!cleanComment.trim()) {
                triggerError('つぶやき内容を入力してください。');
                return;
            }
            onSaveTweet(targetLog.id, cleanComment, isSharedToSheet);
            onClose();
            return;
        }

        if (!isValidDateFormat(targetDate)) {
            triggerError('日付は「YYYY-MM-DD」で正しく入力してください。');
            return;
        }

        const normStart = normalizeTimeInput(startTime);
        const normEnd = normalizeTimeInput(endTime);

        if (!isValidTimeFormat(normStart) || !isValidTimeFormat(normEnd)) {
            triggerError('時刻は「14:00」のように正しく入力してください。');
            return;
        }

        const duration = calculateDurationMin(normStart, normEnd);
        if (duration === null || duration === 0) {
            triggerError('開始時刻と終了時刻を正しく設定してください。');
            return;
        }

        const cleanTitle = title.trim() || targetLog.category || '活動';
        const finalSleepType = category === '睡眠' ? sleepType : null; // ◀ 睡眠時のみ保持
        onSaveTask(
            targetLog.id,
            cleanTitle,
            category,
            finalSleepType,
            targetDate,
            normStart,
            normEnd,
            cleanComment,
            duration
        );
        onClose();
    };

    const handleKeyPress = (e: any) => {
        if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            handleSave();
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

    return (
        <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.modalOverlay}
            >
                <View style={styles.card}>
                    <ScrollView
                        ref={scrollViewRef}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Text style={styles.title}>
                            ✏️ {isTask ? 'タスク記録の編集' : 'つぶやきの編集'}
                        </Text>

                        {errorMessage ? (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
                            </View>
                        ) : null}

                        {isTask ? (
                            <>
                                {/* カテゴリ選択 */}
                                <CategorySelectGroup
                                    categories={categories}
                                    selectedCategory={category}
                                    selectedSleepType={sleepType}
                                    onSelectCategory={setCategory}
                                    onSelectSleepType={setSleepType}
                                />

                                {/* タスク名入力 */}
                                <Text style={styles.label}>タスク名：</Text>
                                <TextInput
                                    style={styles.input}
                                    value={title}
                                    onChangeText={setTitle}
                                    onKeyPress={handleKeyPress}
                                    maxLength={LIMITS.MAX_TITLE_LENGTH}
                                />

                                {/* 日付・時刻入力 */}
                                <Text style={styles.label}>日付 (YYYY-MM-DD)：</Text>
                                {Platform.OS === 'web' ? (
                                    <TextInput
                                        style={styles.input}
                                        value={targetDate}
                                        onChangeText={setTargetDate}
                                        placeholder="YYYY-MM-DD"
                                    />
                                ) : (
                                    <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerMode('date')}>
                                        <Text style={styles.pickerText}>📅 {targetDate}</Text>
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
                                            />
                                        ) : (
                                            <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerMode('start')}>
                                                <Text style={styles.pickerText}>🕒 {startTime}</Text>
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
                                            />
                                        ) : (
                                            <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerMode('end')}>
                                                <Text style={styles.pickerText}>🕒 {endTime}</Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>
                            </>
                        ) : null}

                        <Text style={styles.label}>{isTask ? 'メモ・感想：' : 'つぶやき内容：'}</Text>
                        <TextInput
                            style={[styles.input, styles.multilineInput]}
                            value={comment}
                            onChangeText={setComment}
                            onKeyPress={handleKeyPress}
                            maxLength={LIMITS.MAX_COMMENT_LENGTH}
                            multiline
                        />

                        {!isTask && (
                            <View style={styles.switchBox}>
                                <View style={styles.switchTextCol}>
                                    <Text style={styles.switchTitle}>📑 提出用・生活リズム表に載せる</Text>
                                    <Text style={styles.switchDesc}>
                                        {isSharedToSheet ? 'オン：生活リズム表に反映されます' : 'オフ：非公開'}
                                    </Text>
                                </View>
                                <Switch
                                    value={isSharedToSheet}
                                    onValueChange={setIsSharedToSheet}
                                    trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
                                    thumbColor={isSharedToSheet ? '#0288d1' : '#f8fafc'}
                                />
                            </View>
                        )}

                        {/* 下部エラー（見落としゼロ） */}
                        {errorMessage ? (
                            <Text style={styles.bottomErrorText}>⚠️ {errorMessage}</Text>
                        ) : null}

                        {Platform.OS === 'web' && (
                            <Text style={styles.webShortcutHint}>💡 Ctrl + Enter で変更を保存</Text>
                        )}

                        <View style={styles.buttonRow}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                <Text style={styles.cancelText}>キャンセル</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                                <Text style={styles.saveText}>変更を保存</Text>
                            </TouchableOpacity>
                        </View>

                        {pickerMode && Platform.OS !== 'web' && (
                            <DateTimePicker
                                value={new Date()}
                                mode={pickerMode === 'date' ? 'date' : 'time'}
                                is24Hour={true}
                                display="default"
                                onChange={onPickerChange}
                            />
                        )}
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 20,
        width: '100%',
        maxWidth: 440,
        maxHeight: '90%',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
        elevation: 6,
    },
    title: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#1e293b',
        marginBottom: 12,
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
    bottomErrorText: {
        color: '#c62828',
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        textAlign: 'center',
    },
    label: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#475569',
        marginTop: 8,
        marginBottom: 4,
    },
    subLabel: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#64748b',
        marginBottom: 4,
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
    multilineInput: {
        minHeight: 70,
        textAlignVertical: 'top',
    },
    pickerBtn: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        padding: 10,
        marginBottom: 10,
    },
    pickerText: {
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
    switchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#f8fafc',
        borderRadius: 10,
        padding: 12,
        marginVertical: 10,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    switchTextCol: {
        flex: 1,
        marginRight: 10,
    },
    switchTitle: {
        fontSize: 13,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    switchDesc: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 2,
    },
    webShortcutHint: {
        fontSize: 11,
        color: '#94a3b8',
        textAlign: 'right',
        marginBottom: 6,
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
        marginTop: 10,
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
    saveBtn: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#0288d1',
    },
    saveText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 13,
    },
    categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
    categoryChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
    categoryChipText: { fontSize: 12, color: '#475569', fontWeight: '600' },
    categoryChipTextActive: { color: '#ffffff', fontWeight: 'bold' },
    sleepToggleBox: { backgroundColor: '#f1f5f9', borderRadius: 8, padding: 8, marginBottom: 10 },
    sleepToggleRow: { flexDirection: 'row', gap: 8 },
    sleepBtn: { flex: 1, paddingVertical: 6, borderRadius: 6, backgroundColor: '#ffffff', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' },
    sleepBtnActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
    sleepBtnText: { fontSize: 11, color: '#475569', fontWeight: 'bold' },
    sleepBtnTextActive: { color: '#ffffff' },
});