// src/components/modals/FinishTaskModal.tsx
import React, { useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    Platform,
} from 'react-native';
import { LIMITS } from '../../constants';
import { sanitizeText } from '../../utils/security';
import { BaseModal } from '../common/BaseModal';

type Props = {
    visible: boolean;
    title: string;
    category?: string | null;
    startTime: string;
    onClose: () => void;
    onSave: (comment: string, diffMin: number, startStr: string, endStr: string) => void;
};

export const FinishTaskModal: React.FC<Props> = ({
    visible,
    title,
    category,
    startTime,
    onClose,
    onSave,
}) => {
    const [comment, setComment] = useState('');

    const now = Date.now();
    const startMs = new Date(startTime).getTime();
    const diffMin = Math.max(1, Math.round((now - startMs) / 60000));
    const start = new Date(startTime);
    const end = new Date(now);

    const startStr = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
    const endStr = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;

    const handleSave = () => {
        const cleanComment = sanitizeText(comment, LIMITS.MAX_COMMENT_LENGTH);
        onSave(cleanComment, diffMin, startStr, endStr);
        setComment('');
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
                <Text style={styles.cancelText}>戻る</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveText}>ログを確定・保存</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <BaseModal
            visible={visible}
            onClose={onClose}
            title="🎉 計測終了！お疲れ様でした"
            subtitle="活動内容を確認して記録を完了します"
            footerButtons={footerButtons}
            maxWidth={420}
        >
            {/* 実績サマリーカード */}
            <View style={styles.summaryCard}>
                <View style={styles.taskTitleRow}>
                    <Text style={styles.taskName}>{title}</Text>
                    {category ? <Text style={styles.categoryBadge}>{category}</Text> : null}
                </View>
                <Text style={styles.timeInfo}>
                    {startStr} 〜 {endStr} ({diffMin}分間)
                </Text>
            </View>

            <Text style={styles.label}>ひとことメモ・感想（任意）：</Text>
            <TextInput
                style={styles.input}
                placeholder="例：集中して取り組めた。少し肩が凝った。"
                placeholderTextColor="#94a3b8"
                value={comment}
                onChangeText={setComment}
                onKeyPress={handleKeyPress}
                multiline
                maxLength={LIMITS.MAX_COMMENT_LENGTH}
            />

            {Platform.OS === 'web' && (
                <Text style={styles.webShortcutHint}>💡 Ctrl + Enter で確定</Text>
            )}
        </BaseModal>
    );
};

const styles = StyleSheet.create({
    summaryCard: {
        backgroundColor: '#f0fdf4',
        borderWidth: 1,
        borderColor: '#bbf7d0',
        borderRadius: 10,
        padding: 12,
        marginBottom: 14,
    },
    taskTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    taskName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#15803d',
    },
    categoryBadge: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#475569',
        backgroundColor: '#e2e8f0',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    timeInfo: {
        fontSize: 13,
        color: '#166534',
        marginTop: 4,
        fontWeight: '600',
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        color: '#475569',
        marginBottom: 6,
    },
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
    webShortcutHint: {
        fontSize: 11,
        color: '#94a3b8',
        textAlign: 'right',
        marginBottom: 6,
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
        paddingHorizontal: 18,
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