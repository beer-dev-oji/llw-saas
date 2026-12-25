// src/components/CategorySelectGroup.tsx
import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { DbCustomCategory, SleepType } from '../../types';

type Props = {
    categories: DbCustomCategory[];
    selectedCategory: string;
    selectedSleepType: SleepType | null;
    onSelectCategory: (categoryName: string) => void;
    onSelectSleepType: (type: SleepType) => void;
};

export const CategorySelectGroup: React.FC<Props> = ({
    categories,
    selectedCategory,
    selectedSleepType,
    onSelectCategory,
    onSelectSleepType,
}) => {
    return (
        <View style={styles.container}>
            {/* カテゴリ選択チップ一覧 */}
            <Text style={styles.label}>カテゴリ選択：</Text>
            <View style={styles.categoryWrap}>
                {categories.map((cat) => {
                    const isSelected = selectedCategory === cat.name;
                    return (
                        <TouchableOpacity
                            key={cat.id}
                            style={[
                                styles.categoryChip,
                                isSelected && { backgroundColor: cat.color, borderColor: cat.color },
                            ]}
                            onPress={() => onSelectCategory(cat.name)}
                        >
                            <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextActive]}>
                                {cat.icon} {cat.name}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* 睡眠選択時のみ出現する睡眠区分トグル */}
            {selectedCategory === '睡眠' && (
                <View style={styles.sleepToggleBox}>
                    <Text style={styles.subLabel}>睡眠区分：</Text>
                    <View style={styles.sleepToggleRow}>
                        <TouchableOpacity
                            style={[styles.sleepBtn, selectedSleepType === 'MAIN' && styles.sleepBtnActive]}
                            onPress={() => onSelectSleepType('MAIN')}
                        >
                            <Text style={[styles.sleepBtnText, selectedSleepType === 'MAIN' && styles.sleepBtnTextActive]}>
                                ● 本睡眠 (夜間)
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.sleepBtn, selectedSleepType === 'NAP' && styles.sleepBtnActive]}
                            onPress={() => onSelectSleepType('NAP')}
                        >
                            <Text style={[styles.sleepBtnText, selectedSleepType === 'NAP' && styles.sleepBtnTextActive]}>
                                ○ 昼寝・仮眠
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { marginBottom: 6 },
    label: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginTop: 4, marginBottom: 6 },
    subLabel: { fontSize: 11, fontWeight: 'bold', color: '#64748b', marginBottom: 4 },
    categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
    categoryChip: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        backgroundColor: '#f8fafc',
    },
    categoryChipText: { fontSize: 12, color: '#475569', fontWeight: '600' },
    categoryChipTextActive: { color: '#ffffff', fontWeight: 'bold' },
    sleepToggleBox: { backgroundColor: '#f1f5f9', borderRadius: 8, padding: 8, marginBottom: 6 },
    sleepToggleRow: { flexDirection: 'row', gap: 8 },
    sleepBtn: {
        flex: 1,
        paddingVertical: 6,
        borderRadius: 6,
        backgroundColor: '#ffffff',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#cbd5e1',
    },
    sleepBtnActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
    sleepBtnText: { fontSize: 11, color: '#475569', fontWeight: 'bold' },
    sleepBtnTextActive: { color: '#ffffff' },
});