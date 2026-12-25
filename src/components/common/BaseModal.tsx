// src/components/common/BaseModal.tsx
import React from 'react';
import {
    StyleSheet,
    Text,
    View,
    Modal,
    TouchableOpacity,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';

type Props = {
    visible: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    children: React.ReactNode;
    footerButtons?: React.ReactNode; // 最下部に固定配置するボタン群
    maxWidth?: number; // 画面幅に応じたカード最大幅（デフォルト 460）
};

export const BaseModal: React.FC<Props> = ({
    visible,
    onClose,
    title,
    subtitle,
    children,
    footerButtons,
    maxWidth = 460,
}) => {
    return (
        <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.modalOverlay}
            >
                <View style={[styles.card, { maxWidth }]}>
                    {/* 1. 固定ヘッダー */}
                    <View style={styles.fixedHeader}>
                        <View style={styles.titleArea}>
                            <Text style={styles.title} numberOfLines={1}>
                                {title}
                            </Text>
                            {subtitle ? (
                                <Text style={styles.subtitle} numberOfLines={1}>
                                    {subtitle}
                                </Text>
                            ) : null}
                        </View>
                        <TouchableOpacity
                            onPress={onClose}
                            style={styles.closeBtn}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Text style={styles.closeBtnText}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    {/* 2. 内部スクロールコンテンツ領域 */}
                    <ScrollView
                        style={styles.scrollArea}
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={true}
                        keyboardShouldPersistTaps="handled"
                    >
                        {children}
                    </ScrollView>

                    {/* 3. 固定フッター（中身がどれだけ伸びても最下部に常駐） */}
                    {footerButtons ? (
                        <View style={styles.fixedFooter}>{footerButtons}</View>
                    ) : null}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        width: '100%',
        maxHeight: '90%', // 画面からはみ出さない防弾設計
        display: 'flex',
        flexDirection: 'column',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
        elevation: 6,
        overflow: 'hidden',
    },
    fixedHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
        backgroundColor: '#ffffff',
    },
    titleArea: {
        flex: 1,
        marginRight: 8,
    },
    title: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    subtitle: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 2,
    },
    closeBtn: {
        padding: 4,
    },
    closeBtnText: {
        fontSize: 16,
        color: '#94a3b8',
        fontWeight: 'bold',
    },
    scrollArea: {
        flexGrow: 1,
    },
    scrollContent: {
        padding: 18,
    },
    fixedFooter: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
        backgroundColor: '#ffffff',
        gap: 8,
    },
});