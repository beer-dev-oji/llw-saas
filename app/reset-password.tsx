// app/reset-password.tsx
import React, { useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
    ScrollView,
    TouchableOpacity,
    TextInput,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { ConfirmModal } from '../src/components/common/ConfirmModal';

export default function ResetPasswordScreen() {
    const router = useRouter();
    const { updatePassword, signOut } = useAuth();
    const [newPassword, setNewPassword] = useState('');
    const [isUpdating, setIsUpdating] = useState(false);

    const [confirmConfig, setConfirmConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        onConfirm: () => void;
    }>({
        visible: false,
        title: '',
        message: '',
        onConfirm: () => { },
    });

    const handleUpdate = async () => {
        if (newPassword.trim().length < 6) {
            setConfirmConfig({
                visible: true,
                title: '入力エラー',
                message: '新しいパスワードは6文字以上で入力してください。',
                onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
            });
            return;
        }

        setIsUpdating(true);
        const { error } = await updatePassword(newPassword.trim());
        setIsUpdating(false);

        if (error) {
            setConfirmConfig({
                visible: true,
                title: '更新エラー',
                message: error.message,
                onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
            });
        } else {
            setConfirmConfig({
                visible: true,
                title: '🎉 パスワード変更完了',
                message: '新しいパスワードを設定しました。\nアプリへ移動します。',
                onConfirm: () => {
                    setConfirmConfig((prev) => ({ ...prev, visible: false }));
                    router.replace('/app' as any);
                },
            });
        }
    };

    const handleCancel = async () => {
        await signOut();
        router.replace('/login');
    };

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <StatusBar style="dark" />
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                    <View style={styles.card}>
                        <Text style={styles.title}>🔒 新しいパスワードの設定</Text>
                        <Text style={styles.subtitle}>
                            アカウントの新しいパスワード（6文字以上）を入力してください
                        </Text>

                        <Text style={styles.label}>新しいパスワード</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="••••••••"
                            placeholderTextColor="#94a3b8"
                            value={newPassword}
                            onChangeText={setNewPassword}
                            autoCapitalize="none"
                            secureTextEntry
                            autoFocus
                        />

                        <View style={styles.btnRow}>
                            <TouchableOpacity
                                style={[styles.btn, styles.cancelBtn]}
                                onPress={handleCancel}
                                disabled={isUpdating}
                            >
                                <Text style={styles.cancelBtnText}>キャンセル</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.btn, styles.submitBtn]}
                                onPress={handleUpdate}
                                disabled={isUpdating}
                            >
                                <Text style={styles.submitBtnText}>
                                    {isUpdating ? '変更中...' : '決定してログイン'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            <ConfirmModal
                visible={confirmConfig.visible}
                title={confirmConfig.title}
                message={confirmConfig.message}
                confirmText="了解"
                onConfirm={confirmConfig.onConfirm}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 24,
        width: '100%',
        maxWidth: 380,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    title: { fontSize: 18, fontWeight: 'bold', color: '#1e293b', textAlign: 'center' },
    subtitle: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 20 },
    label: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6 },
    input: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        padding: 12,
        fontSize: 14,
        marginBottom: 16,
        color: '#1e293b',
    },
    btnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    btn: { flex: 1, height: 46, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    cancelBtn: { backgroundColor: '#f1f5f9' },
    cancelBtnText: { color: '#64748b', fontWeight: 'bold', fontSize: 13 },
    submitBtn: { backgroundColor: '#0288d1' },
    submitBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 13 },
});