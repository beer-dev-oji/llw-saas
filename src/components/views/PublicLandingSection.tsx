// src/components/views/PublicLandingSection.tsx
import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Linking, Platform } from 'react-native';

export const PublicLandingSection: React.FC = () => {
    // 静的HTMLリンクを開くハンドラー
    const handleOpenLink = (path: string) => {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.open(path, '_blank');
        } else {
            Linking.openURL(`https://llw-eta.vercel.app${path}`);
        }
    };

    return (
        <View style={styles.container}>
            {/* サービス紹介見出し */}
            <View style={styles.headerArea}>
                <Text style={styles.badge}>公的標準対応 ライフログSaaS</Text>
                <Text style={styles.title}>LifeLog Watch とは？</Text>
                <Text style={styles.lead}>
                    復職・社会復帰を目指す休職者やリワーク通所者、生活リズムを整えたい方のための「生活リズム記録＆心のタイムライン」ツールです。
                </Text>
            </View>

            {/* 3大コア機能カード */}
            <View style={styles.featureGrid}>
                <View style={styles.featureCard}>
                    <Text style={styles.featureIcon}>⏱</Text>
                    <Text style={styles.featureTitle}>摩擦ゼロの記録</Text>
                    <Text style={styles.featureDesc}>
                        Twitter感覚のつぶやきと、ストップウォッチ計測が共存。思い出し作業のストレスを根絶します。
                    </Text>
                </View>

                <View style={styles.featureCard}>
                    <Text style={styles.featureIcon}>📊</Text>
                    <Text style={styles.featureTitle}>24時間リズム可視化</Text>
                    <Text style={styles.featureDesc}>
                        1日の活動と睡眠、朝・昼・夕・夜の疲労と気分の波を一目で俯瞰できる縦シームレスタイムテーブル。
                    </Text>
                </View>

                <View style={styles.featureCard}>
                    <Text style={styles.featureIcon}>📑</Text>
                    <Text style={styles.featureTitle}>JEED公的様式出力</Text>
                    <Text style={styles.featureDesc}>
                        ワンタップで独立行政法人高齢・障害・求職者雇用支援機構（JEED）標準に準拠した生活リズム表をExcel/PDF出力。
                    </Text>
                </View>
            </View>

            {/* セキュリティ＆プライバシーの約束 */}
            <View style={styles.securityBox}>
                <Text style={styles.securityTitle}>🛡️ 安心・防弾のセキュリティ設計</Text>
                <Text style={styles.securityText}>
                    本音のつぶやきは非公開に守られ、提出したい記録だけを帳票に反映できます。提出用氏名は端末やサーバーに保存されません。
                </Text>
            </View>

            {/* 規約・ポリシー・フッター */}
            <View style={styles.footerLinks}>
                <TouchableOpacity onPress={() => handleOpenLink('/terms.html')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={styles.footerLinkText}>利用規約</Text>
                </TouchableOpacity>
                <Text style={styles.footerDivider}>|</Text>
                <TouchableOpacity onPress={() => handleOpenLink('/privacy.html')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={styles.footerLinkText}>プライバシーポリシー</Text>
                </TouchableOpacity>
            </View>
            <Text style={styles.copyright}>© 2026 LifeLog Watch PJ. All rights reserved.</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        maxWidth: 480,
        marginTop: 24,
        paddingTop: 24,
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
        alignItems: 'center',
    },
    headerArea: {
        alignItems: 'center',
        marginBottom: 16,
    },
    badge: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#0288d1',
        backgroundColor: '#e0f2fe',
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 12,
        marginBottom: 8,
    },
    title: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#0f172a',
        marginBottom: 6,
    },
    lead: {
        fontSize: 12,
        color: '#64748b',
        textAlign: 'center',
        lineHeight: 18,
        paddingHorizontal: 8,
    },
    featureGrid: {
        width: '100%',
        gap: 10,
        marginBottom: 16,
    },
    featureCard: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        padding: 12,
    },
    featureIcon: {
        fontSize: 20,
        marginBottom: 4,
    },
    featureTitle: {
        fontSize: 13,
        fontWeight: 'bold',
        color: '#1e293b',
        marginBottom: 2,
    },
    featureDesc: {
        fontSize: 11,
        color: '#64748b',
        lineHeight: 16,
    },
    securityBox: {
        width: '100%',
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 10,
        padding: 12,
        marginBottom: 20,
    },
    securityTitle: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#334155',
        marginBottom: 4,
    },
    securityText: {
        fontSize: 11,
        color: '#64748b',
        lineHeight: 16,
    },
    footerLinks: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
    },
    footerLinkText: {
        fontSize: 12,
        color: '#0288d1',
        fontWeight: '600',
    },
    footerDivider: {
        fontSize: 12,
        color: '#cbd5e1',
    },
    copyright: {
        fontSize: 10,
        color: '#94a3b8',
    },
});