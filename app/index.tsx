// app/index.tsx
import React from 'react';
import {
    StyleSheet,
    Text,
    View,
    ScrollView,
    TouchableOpacity,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { PublicLandingSection } from '../src/components/views/PublicLandingSection';

export default function LandingPage() {
    const router = useRouter();
    const { session } = useAuth();

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <StatusBar style="dark" />

            {/* トップヘッダー */}
            <View style={styles.header}>
                <Text style={styles.logoTitle}>LifeLogWatch</Text>
                <View style={styles.headerActions}>
                    {session ? (
                        <TouchableOpacity
                            style={styles.headerAppBtn}
                            onPress={() => router.push('/app' as any)}
                        >
                            <Text style={styles.headerAppBtnText}>アプリを開く ➔</Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            style={styles.headerLoginBtn}
                            onPress={() => router.push('/login')}
                        >
                            <Text style={styles.headerLoginBtnText}>ログイン / 新規登録</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* メインコンテンツ */}
            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* ヒーローエリア */}
                <View style={styles.heroArea}>
                    <Text style={styles.heroBadge}>公的標準（JEED）準拠 ライフログSaaS</Text>
                    <Text style={styles.heroTitle}>
                        生活リズムと、{'\n'}こころのタイムライン。
                    </Text>
                    <Text style={styles.heroLead}>
                        復職・社会復帰を目指す方のための生活リズム記録ツール。{'\n'}
                        つぶやき感覚の摩擦ゼロ記録で、公的標準の帳票を自動生成。
                    </Text>

                    <TouchableOpacity
                        style={styles.heroCtaBtn}
                        activeOpacity={0.85}
                        onPress={() => router.push(session ? ('/app' as any) : '/login')}
                    >
                        <Text style={styles.heroCtaText}>
                            {session ? '生活リズム表を開く ➔' : '今すぐ無料で始める ➔'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* 3大機能 ＆ セキュリティ ＆ 利用規約・ポリシーセクション */}
                <PublicLandingSection />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: {
        height: 56,
        backgroundColor: '#ffffff',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    logoTitle: { fontSize: 18, fontWeight: 'bold', color: '#1e293b' },
    headerActions: { flexDirection: 'row', alignItems: 'center' },
    headerLoginBtn: {
        backgroundColor: '#0288d1',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 8,
    },
    headerLoginBtnText: { color: '#ffffff', fontSize: 13, fontWeight: 'bold' },
    headerAppBtn: {
        backgroundColor: '#059669',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 8,
    },
    headerAppBtnText: { color: '#ffffff', fontSize: 13, fontWeight: 'bold' },
    scrollContent: {
        paddingVertical: 24,
        paddingHorizontal: 16,
        alignItems: 'center',
    },
    heroArea: {
        alignItems: 'center',
        maxWidth: 500,
        paddingVertical: 20,
        width: '100%',
    },
    heroBadge: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#0288d1',
        backgroundColor: '#e0f2fe',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 14,
        marginBottom: 16,
    },
    heroTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#0f172a',
        textAlign: 'center',
        lineHeight: 38,
        marginBottom: 14,
    },
    heroLead: {
        fontSize: 14,
        color: '#64748b',
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    heroCtaBtn: {
        backgroundColor: '#0288d1',
        paddingHorizontal: 28,
        paddingVertical: 14,
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 4,
    },
    heroCtaText: { color: '#ffffff', fontSize: 15, fontWeight: 'bold' },
});