// src/components/modals/TweetModal.tsx
import React, { useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    Platform,
    Switch,
} from 'react-native';
import { LIMITS } from '../../constants';
import { sanitizeText } from '../../utils/security';
import { BaseModal } from '../common/BaseModal';

type Props = {
    visible: boolean;
    onClose: () => void;
    onSubmit: (content: string, isSharedToSheet: boolean) => void;
};

export const TweetModal: React.FC<Props> = ({ visible, onClose, onSubmit }) => {
    const [content, setContent] = useState('');
    const [isSharedToSheet, setIsSharedToSheet] = useState(false);

    const handleSubmit = () => {
        if (!content.trim()) return;
        const cleanContent = sanitizeText(content, LIMITS.MAX_COMMENT_LENGTH);
        onSubmit(cleanContent, isSharedToSheet);
        setContent('');
        setIsSharedToSheet(false);
        onClose();
    };

    const handleClose = () => {
        setContent('');
        setIsSharedToSheet(false);
        onClose();
    };

    const handleKeyPress = (e: any) => {
        if (Platform.OS === 'web' && e.nativeEvent.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            handleSubmit();
        }
    };

    // 最下部固定フッターボタン
    const footerButtons = (
        <View style={styles.footerBtnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleClose}>
                <Text style={styles.cancelText}>キャンセル</Text>
            </TouchableOpacity>
            <TouchableOpacity
                style={[styles.submitBtn, !content.trim() && styles.disabledBtn]}
                onPress={handleSubmit}
                disabled={!content.trim()}
            >
                <Text style={styles.submitText}>💬 つぶやく</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <BaseModal
            visible={visible}
            onClose={handleClose}
            title="💬 心のタイムライン（つぶやき）"
            subtitle="いまの気分や不安、体の調子を自由につぶやこう"
            footerButtons={footerButtons}
        >
            <TextInput
                style={styles.input}
                placeholder="例：少し不安感がある。深呼吸してハーブティーを飲んだ。"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={4}
                maxLength={LIMITS.MAX_COMMENT_LENGTH}
                value={content}
                onChangeText={setContent}
                onKeyPress={handleKeyPress}
                autoFocus
            />

            <View style={styles.countRow}>
                <Text style={styles.shortcutHint}>
                    {Platform.OS === 'web' ? '💡 Ctrl + Enter で即送信' : ''}
                </Text>
                <Text style={styles.charCount}>
                    {content.length} / {LIMITS.MAX_COMMENT_LENGTH}
                </Text>
            </View>

            <View style={styles.switchBox}>
                <View style={styles.switchTextCol}>
                    <Text style={styles.switchTitle}>📑 提出用・生活リズム表に載せる</Text>
                    <Text style={styles.switchDesc}>
                        {isSharedToSheet
                            ? 'オン：生活リズム表に印字されます'
                            : 'オフ：完全プライベート（提出用には非公開）'}
                    </Text>
                </View>
                <Switch
                    value={isSharedToSheet}
                    onValueChange={setIsSharedToSheet}
                    trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
                    thumbColor={isSharedToSheet ? '#0288d1' : '#f8fafc'}
                />
            </View>
        </BaseModal>
    );
};

const styles = StyleSheet.create({
    input: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 10,
        padding: 12,
        fontSize: 15,
        color: '#1e293b',
        minHeight: 100,
        textAlignVertical: 'top',
    },
    countRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 6,
        marginBottom: 10,
    },
    shortcutHint: {
        fontSize: 11,
        color: '#94a3b8',
    },
    charCount: {
        fontSize: 11,
        color: '#94a3b8',
    },
    switchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#f8fafc',
        borderRadius: 10,
        padding: 12,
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
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#0288d1',
    },
    disabledBtn: {
        backgroundColor: '#90caf9',
    },
    submitText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 13,
    },
});