// src/components/modals/WeeklyGoalModal.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    Platform,
} from 'react-native';
import { BaseModal } from '../common/BaseModal';

type Props = {
    visible: boolean;
    weekStartDate: string; // YYYY-MM-DD (月曜)
    initialGoal?: string;
    onClose: () => void;
    onSave: (weekStartDate: string, goalText: string) => void;
};

export const WeeklyGoalModal: React.FC<Props> = ({
    visible,
    weekStartDate,
    initialGoal = '',
    onClose,
    onSave,
}) => {
    const [goalText, setGoalText] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        if (visible) {
            setGoalText(initialGoal);
            setErrorMessage('');
        }
    }, [visible, initialGoal]);

    const periodDisplay = useMemo(() => {
        if (!weekStartDate) return '';
        const [y, m, d] = weekStartDate.split('-').map(Number);
        const start = new Date(y, m - 1, d);
        const end = new Date(y, m - 1, d + 6);

        const sStr = `${start.getFullYear()}/${start.getMonth() + 1}/${start.getDate()}(月)`;
        const eStr = `${end.getFullYear()}/${end.getMonth() + 1}/${end.getDate()}(日)`;
        return `${sStr} 〜 ${eStr}`;
    }, [weekStartDate]);

    const handleSave = () => {
        const trimmed = goalText.trim();
        if (!trimmed) {
            setErrorMessage('目標内容を入力してください。');
            return;
        }
        onSave(weekStartDate, trimmed);
        onClose();
    };

    const handleKeyPress = (e: any) => {
        if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            handleSave();
        }
    };

    const footerButtons = (
        <View style={styles.footerBtnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>キャンセル</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveText}>目標を保存</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <BaseModal
            visible={visible}
            onClose={onClose}
            title="🎯 今週の目標設定"
            subtitle="生活リズムや過ごし方の指標をセットします"
            footerButtons={footerButtons}
        >
            <View style={styles.periodBanner}>
                <Text style={styles.periodLabel}>対象期間：</Text>
                <Text style={styles.periodValue}>{periodDisplay}</Text>
            </View>

            {errorMessage ? (
                <View style={styles.errorBox}>
                    <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
                </View>
            ) : null}

            <Text style={styles.label}>目標：</Text>
            <TextInput
                style={styles.input}
                placeholder="例：どんな時に気分の波があるか把握する。無理せず休む。"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                maxLength={100}
                value={goalText}
                onChangeText={setGoalText}
                onKeyPress={handleKeyPress}
                autoFocus
            />

            {Platform.OS === 'web' && (
                <Text style={styles.shortcutHint}>💡 Ctrl + Enter で保存</Text>
            )}
        </BaseModal>
    );
};

const styles = StyleSheet.create({
    periodBanner: {
        backgroundColor: '#eff6ff',
        padding: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#bfdbfe',
        marginBottom: 12,
    },
    periodLabel: { fontSize: 11, fontWeight: 'bold', color: '#1e40af' },
    periodValue: { fontSize: 13, fontWeight: 'bold', color: '#1d4ed8', marginTop: 2 },
    errorBox: { backgroundColor: '#ffebee', padding: 8, borderRadius: 6, marginBottom: 10 },
    errorText: { color: '#c62828', fontSize: 12, fontWeight: 'bold' },
    label: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginBottom: 6 },
    input: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        padding: 10,
        fontSize: 14,
        color: '#1e293b',
        minHeight: 70,
        textAlignVertical: 'top',
        marginBottom: 6,
    },
    shortcutHint: { fontSize: 11, color: '#94a3b8', textAlign: 'right', marginBottom: 6 },
    footerBtnRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 10,
        width: '100%',
    },
    cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: '#f1f5f9' },
    cancelText: { color: '#64748b', fontWeight: '600', fontSize: 13 },
    saveBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, backgroundColor: '#0288d1' },
    saveText: { color: '#ffffff', fontWeight: 'bold', fontSize: 13 },
});