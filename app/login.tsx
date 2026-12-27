// app/login.tsx
import React, { useState, useEffect } from 'react';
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
import { BaseModal } from '../src/components/common/BaseModal';
import { ConfirmModal } from '../src/components/common/ConfirmModal';

export default function LoginScreen() {
    const router = useRouter();
    const { session, signInWithEmail, signUpWithEmail, signInWithGoogle, sendPasswordResetEmail } = useAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [authError, setAuthError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // パスワードリセットモーダル
    const [isResetModalVisible, setIsResetModalVisible] = useState(false);
    const [resetEmail, setResetEmail] = useState('');
    const [isResetSending, setIsResetSending] = useState(false);

    // 汎用確認ダイアログ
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

    // すでにセッションがあればメインへ直行
    useEffect(() => {
        if (session) {
            router.replace('/app' as any);
        }
    }, [session]);

    const handleSignIn = async () => {
        setAuthError('');
        if (!email || !password) {
            setAuthError('メールアドレスとパスワードを入力してください');
            return;
        }
        setIsSubmitting(true);
        const { error } = await signInWithEmail(email, password);
        setIsSubmitting(false);
        if (error) {
            setAuthError(error.message);
        } else {
            router.replace('/app' as any);
        }
    };

    const handleSignUp = async () => {
        setAuthError('');
        if (!email || !password) {
            setAuthError('メールアドレスとパスワードを入力してください');
            return;
        }
        setIsSubmitting(true);
        const { error } = await signUpWithEmail(email, password);
        setIsSubmitting(false);
        if (error) {
            setAuthError(error.message);
        } else {
            router.replace('/app' as any);
        }
    };

    const handleGoogleSignIn = async () => {
        setAuthError('');
        const { error } = await signInWithGoogle();
        if (error) {
            setAuthError(error.message);
        }
    };

    const handleSendReset = async () => {
        if (!resetEmail.trim()) {
            setConfirmConfig({
                visible: true,
                title: '入力エラー',
                message: 'メールアドレスを入力してください。',
                onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
            });
            return;
        }

        setIsResetSending(true);
        const { error } = await sendPasswordResetEmail(resetEmail.trim());
        setIsResetSending(false);

        if (error) {
            setConfirmConfig({
                visible: true,
                title: '送信エラー',
                message: error.message,
                onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
            });
        } else {
            setIsResetModalVisible(false);
            setResetEmail('');
            setConfirmConfig({
                visible: true,
                title: '📧 メールの送信完了',
                message: 'パスワード再設定用の案内メールを送信しました。\nメールボックスをご確認ください。',
                onConfirm: () => setConfirmConfig((prev) => ({ ...prev, visible: false })),
            });
        }
    };

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <StatusBar style="dark" />

            {/* トップ戻るバー */}
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => router.push('/')} style={styles.backBtn}>
                    <Text style={styles.backBtnText}>◀ トップへ戻る</Text>
                </TouchableOpacity>
                <Text style={styles.topBarTitle}>LifeLogWatch</Text>
                <View style={{ width: 60 }} />
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                    <View style={styles.authCard}>
                        <Text style={styles.authTitle}>🔐 LifeLogWatch</Text>
                        <Text style={styles.authSubTitle}>生活リズムと心のタイムライン</Text>

                        {authError ? <Text style={styles.errorText}>⚠️ {authError}</Text> : null}

                        {/* Googleログインボタン */}
                        <TouchableOpacity style={styles.googleBtn} activeOpacity={0.85} onPress={handleGoogleSignIn}>
                            <Text style={styles.googleIcon}>G</Text>
                            <Text style={styles.googleBtnText}>Googleアカウントでログイン / 新規登録</Text>
                        </TouchableOpacity>

                        {/* 区切り線 */}
                        <View style={styles.dividerRow}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>またはメールアドレスで</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        <Text style={styles.inputLabel}>メールアドレス</Text>
                        <TextInput
                            style={styles.authInput}
                            placeholder="name@example.com"
                            placeholderTextColor="#94a3b8"
                            value={email}
                            onChangeText={setEmail}
                            autoCapitalize="none"
                            keyboardType="email-address"
                        />

                        <Text style={styles.inputLabel}>パスワード (6文字以上)</Text>
                        <TextInput
                            style={styles.authInput}
                            placeholder="••••••••"
                            placeholderTextColor="#94a3b8"
                            value={password}
                            onChangeText={setPassword}
                            autoCapitalize="none"
                            secureTextEntry
                            returnKeyType="go"
                            onSubmitEditing={handleSignIn}
                        />

                        {/* ログイン・新規登録ボタン */}
                        <View style={styles.authBtnRow}>
                            <TouchableOpacity
                                style={[styles.authBtn, styles.loginBtn]}
                                onPress={handleSignIn}
                                disabled={isSubmitting}
                            >
                                <Text style={styles.btnText}>{isSubmitting ? '処理中...' : 'ログイン'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.authBtn, styles.signupBtn]}
                                onPress={handleSignUp}
                                disabled={isSubmitting}
                            >
                                <Text style={styles.btnText}>新規登録</Text>
                            </TouchableOpacity>
                        </View>

                        {/* パスワードリセットボタン */}
                        <TouchableOpacity
                            style={styles.forgotBtn}
                            onPress={() => {
                                setResetEmail(email);
                                setIsResetModalVisible(true);
                            }}
                        >
                            <Text style={styles.forgotText}>パスワードをお忘れですか？</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* パスワード再設定申請モーダル */}
            <BaseModal
                visible={isResetModalVisible}
                onClose={() => setIsResetModalVisible(false)}
                title="🔑 パスワードの再設定"
                subtitle="ご登録のメールアドレスに再設定案内をお送りします"
                maxWidth={400}
                footerButtons={
                    <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
                        <TouchableOpacity
                            style={styles.modalCancelBtn}
                            onPress={() => setIsResetModalVisible(false)}
                            disabled={isResetSending}
                        >
                            <Text style={styles.modalCancelText}>戻る</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.modalSubmitBtn}
                            onPress={handleSendReset}
                            disabled={isResetSending}
                        >
                            <Text style={styles.modalSubmitText}>{isResetSending ? '送信中...' : '再設定メールを送信'}</Text>
                        </TouchableOpacity>
                    </View>
                }
            >
                <Text style={styles.inputLabel}>登録メールアドレス：</Text>
                <TextInput
                    style={styles.authInput}
                    placeholder="name@example.com"
                    placeholderTextColor="#94a3b8"
                    value={resetEmail}
                    onChangeText={setResetEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoFocus
                />
            </BaseModal>

            {/* 汎用ダイアログ */}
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
    topBar: {
        height: 52,
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    backBtn: { paddingVertical: 4 },
    backBtnText: { color: '#0288d1', fontSize: 13, fontWeight: 'bold' },
    topBarTitle: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    authCard: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 24,
        width: '100%',
        maxWidth: 380,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    authTitle: { fontSize: 20, fontWeight: 'bold', color: '#1e293b', textAlign: 'center' },
    authSubTitle: { fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 4, marginBottom: 20 },
    errorText: { color: '#ef4444', fontSize: 12, textAlign: 'center', marginBottom: 12, fontWeight: 'bold' },
    inputLabel: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6 },
    authInput: {
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        padding: 12,
        fontSize: 14,
        marginBottom: 14,
        color: '#1e293b',
    },
    authBtnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    authBtn: { flex: 1, height: 46, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    loginBtn: { backgroundColor: '#0288d1' },
    signupBtn: { backgroundColor: '#059669' },
    btnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 14 },
    forgotBtn: { marginTop: 16, alignItems: 'center', paddingVertical: 4 },
    forgotText: { fontSize: 12, color: '#0288d1', fontWeight: '600' },
    googleBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
        borderWidth: 1.5,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        height: 46,
        marginBottom: 16,
        gap: 10,
    },
    googleIcon: { fontSize: 18, fontWeight: 'bold', color: '#4285F4' },
    googleBtnText: { fontSize: 13, fontWeight: 'bold', color: '#1e293b' },
    dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, gap: 8 },
    dividerLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
    dividerText: { fontSize: 11, color: '#94a3b8', fontWeight: '600' },
    modalCancelBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f1f5f9' },
    modalCancelText: { fontSize: 13, color: '#64748b', fontWeight: 'bold' },
    modalSubmitBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#0288d1' },
    modalSubmitText: { fontSize: 13, color: '#ffffff', fontWeight: 'bold' },
});