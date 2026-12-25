// src/components/modals/ConditionModal.tsx
import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
} from 'react-native';
import { levelToScore, scoreToLevel } from '../../utils/security';
import { BaseModal } from '../common/BaseModal';

type Props = {
    visible: boolean;
    targetDate: string; // YYYY-MM-DD
    timingKey: string; // 'wake' | 'start' | 'end' | 'sleep'
    timingLabel: string; // '起床' | '活動前' | '活動後' | '就寝'
    currentFatigueScore?: number | null; // 0-100
    currentMoodScore?: number | null; // 0-100
    onClose: () => void;
    onSave: (targetDate: string, timingKey: string, fatigueScore: number, moodScore: number) => void;
};

const FATIGUE_OPTIONS = [
    { level: 1, label: '極少', emoji: '⚡1' },
    { level: 2, label: '少', emoji: '⚡2' },
    { level: 3, label: '普通', emoji: '⚡3' },
    { level: 4, label: '多', emoji: '⚡4' },
    { level: 5, label: '極多', emoji: '⚡5' },
];

const MOOD_OPTIONS = [
    { level: 1, label: '最悪', emoji: '😞' },
    { level: 2, label: '低め', emoji: '🙁' },
    { level: 3, label: '普通', emoji: '😐' },
    { level: 4, label: '良好', emoji: '🙂' },
    { level: 5, label: '絶好調', emoji: '😊' },
];

export const ConditionModal: React.FC<Props> = ({
    visible,
    targetDate,
    timingKey,
    timingLabel,
    currentFatigueScore,
    currentMoodScore,
    onClose,
    onSave,
}) => {
    const [fatigueLevel, setFatigueLevel] = useState<number>(3);
    const [moodLevel, setMoodLevel] = useState<number>(3);

    useEffect(() => {
        if (visible) {
            setFatigueLevel(scoreToLevel(currentFatigueScore));
            setMoodLevel(scoreToLevel(currentMoodScore));
        }
    }, [visible, currentFatigueScore, currentMoodScore]);

    const handleSave = () => {
        onSave(targetDate, timingKey, levelToScore(fatigueLevel), levelToScore(moodLevel));
        onClose();
    };

    const footerButtons = (
        <View style={styles.footerBtnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>キャンセル</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveText}>体調を保存</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <BaseModal
            visible={visible}
            onClose={onClose}
            title={`🌱 体調観測（${timingLabel}）`}
            subtitle={`${targetDate} のコンディションを記録します`}
            footerButtons={footerButtons}
            maxWidth={420}
        >
            {/* 疲労度選択 */}
            <Text style={styles.sectionLabel}>疲労度（1: 疲れなし ➔ 5: 極度の疲労）：</Text>
            <View style={styles.optionsRow}>
                {FATIGUE_OPTIONS.map((opt) => {
                    const isSelected = fatigueLevel === opt.level;
                    return (
                        <TouchableOpacity
                            key={opt.level}
                            style={[styles.chip, isSelected && styles.fatigueChipActive]}
                            onPress={() => setFatigueLevel(opt.level)}
                        >
                            <Text style={[styles.chipEmoji, isSelected && styles.textActive]}>{opt.emoji}</Text>
                            <Text style={[styles.chipLabel, isSelected && styles.textActive]}>{opt.label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* 気分選択 */}
            <Text style={styles.sectionLabel}>気分・メンタル（1: 落ち込み ➔ 5: 絶好調）：</Text>
            <View style={styles.optionsRow}>
                {MOOD_OPTIONS.map((opt) => {
                    const isSelected = moodLevel === opt.level;
                    return (
                        <TouchableOpacity
                            key={opt.level}
                            style={[styles.chip, isSelected && styles.moodChipActive]}
                            onPress={() => setMoodLevel(opt.level)}
                        >
                            <Text style={styles.chipEmoji}>{opt.emoji}</Text>
                            <Text style={[styles.chipLabel, isSelected && styles.textActive]}>{opt.label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </BaseModal>
    );
};

const styles = StyleSheet.create({
    sectionLabel: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#475569',
        marginBottom: 8,
        marginTop: 4,
    },
    optionsRow: {
        flexDirection: 'row',
        gap: 6,
        marginBottom: 16,
    },
    chip: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        backgroundColor: '#f8fafc',
        alignItems: 'center',
    },
    fatigueChipActive: {
        backgroundColor: '#f97316',
        borderColor: '#f97316',
    },
    moodChipActive: {
        backgroundColor: '#0288d1',
        borderColor: '#0288d1',
    },
    chipEmoji: {
        fontSize: 15,
        marginBottom: 2,
    },
    chipLabel: {
        fontSize: 11,
        fontWeight: '600',
        color: '#64748b',
    },
    textActive: {
        color: '#ffffff',
        fontWeight: 'bold',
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
    saveBtn: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#059669',
    },
    saveText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 13,
    },
});