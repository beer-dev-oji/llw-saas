// app/(protected)/_layout.tsx
import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Redirect, Slot } from 'expo-router';
import { useAuth } from '../../src/contexts/AuthContext';

export default function ProtectedLayout() {
    const { session, loading } = useAuth();

    // 認証チェック中（初期ロード中）はスピナーを表示
    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#0288d1" />
            </View>
        );
    }

    // 🛡️ 門番発動：未ログインなら問答無用で /login へリダイレクト！
    if (!session) {
        return <Redirect href="/login" />;
    }

    // ログイン済みなら子画面（app.tsx）を表示
    return <Slot />;
}

const styles = StyleSheet.create({
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
    },
});