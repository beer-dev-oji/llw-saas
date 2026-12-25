// src/components/ConfirmModal.tsx
import React from 'react';
import { StyleSheet, Text, View, Modal, TouchableOpacity } from 'react-native';

type Props = {
    visible: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
};

export const ConfirmModal: React.FC<Props> = ({
    visible,
    title,
    message,
    confirmText = 'OK',
    cancelText = 'キャンセル',
    isDestructive = false,
    onConfirm,
    onCancel,
}) => {
    return (
        <Modal visible={visible} animationType="fade" transparent onRequestClose={onCancel || onConfirm}>
            <View style={styles.overlay}>
                <View style={styles.card}>
                    <Text style={styles.title}>{title}</Text>
                    <Text style={styles.message}>{message}</Text>

                    <View style={styles.buttonRow}>
                        {onCancel && (
                            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
                                <Text style={styles.cancelText}>{cancelText}</Text>
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity
                            style={[styles.confirmBtn, isDestructive && styles.destructiveBtn]}
                            onPress={onConfirm}
                        >
                            <Text style={styles.confirmText}>{confirmText}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 20,
        width: '100%',
        maxWidth: 380,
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
        marginBottom: 8,
    },
    message: {
        fontSize: 14,
        color: '#64748b',
        lineHeight: 20,
        marginBottom: 20,
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
    },
    cancelBtn: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#f1f5f9',
    },
    cancelText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#64748b',
    },
    confirmBtn: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#0288d1',
    },
    destructiveBtn: {
        backgroundColor: '#ef4444',
    },
    confirmText: {
        fontSize: 13,
        fontWeight: 'bold',
        color: '#ffffff',
    },
});