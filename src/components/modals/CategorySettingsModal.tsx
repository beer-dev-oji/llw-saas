// src/components/modals/CategorySettingsModal.tsx
import React, { useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    TouchableOpacity,
} from 'react-native';
import { DbCustomCategory, JeedPrintPattern } from '../../types';
import {
    PALETTE_COLORS,
    JEED_PRINT_PATTERNS,
    SUGGESTED_EMOJIS,
} from '../../constants/theme';
import { BaseModal } from '../common/BaseModal';
import { ConfirmModal } from '../common/ConfirmModal';

const PATTERN_VISUAL_MAP: Record<JeedPrintPattern, { icon: string; name: string }> = {
    DARK_GRAY: { icon: '■', name: '濃網' },
    DIAGONAL: { icon: '▨', name: '斜線' },
    VERTICAL: { icon: '▥', name: '縦線' },
    HORIZONTAL: { icon: '▦', name: '横線' },
    DOT: { icon: '●', name: '印字' },
    NONE: { icon: '□', name: '白抜' },
};

type Props = {
    visible: boolean;
    categories: DbCustomCategory[];
    onClose: () => void;
    onSaveCategory: (cat: Partial<DbCustomCategory>) => Promise<void>;
    onDeleteCategory: (id: string) => Promise<void>;
    onReorderCategories: (reordered: DbCustomCategory[]) => Promise<void>;
    onResetToJeedDefault: () => Promise<void>;
};

export const CategorySettingsModal: React.FC<Props> = ({
    visible,
    categories,
    onClose,
    onSaveCategory,
    onDeleteCategory,
    onReorderCategories,
    onResetToJeedDefault,
}) => {
    const [editingTarget, setEditingTarget] = useState<Partial<DbCustomCategory> | null>(null);
    const [name, setName] = useState('');
    const [color, setColor] = useState('#10b981');
    const [icon, setIcon] = useState('🏃');
    const [printPattern, setPrintPattern] = useState<JeedPrintPattern>('VERTICAL');
    const [errorMessage, setErrorMessage] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [confirmConfig, setConfirmConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        confirmText?: string;
        isDestructive?: boolean;
        onConfirm: () => void;
    }>({
        visible: false,
        title: '',
        message: '',
        onConfirm: () => { },
    });

    const handleOpenCreate = () => {
        setEditingTarget({});
        setName('');
        setColor(PALETTE_COLORS[0].value);
        setIcon('🏃');
        setPrintPattern('NONE');
        setErrorMessage('');
    };

    const handleOpenEdit = (cat: DbCustomCategory) => {
        setEditingTarget(cat);
        setName(cat.name);
        setColor(cat.color);
        setIcon(cat.icon || '🏷️');
        setPrintPattern(cat.print_pattern || 'NONE');
        setErrorMessage('');
    };

    const handleCancelForm = () => {
        setEditingTarget(null);
        setErrorMessage('');
    };

    const handleSave = async () => {
        const trimmed = name.trim();
        if (!trimmed) {
            setErrorMessage('カテゴリ名を入力してください');
            return;
        }

        setIsSubmitting(true);
        try {
            await onSaveCategory({
                ...(editingTarget?.id ? { id: editingTarget.id } : {}),
                name: trimmed,
                color,
                icon,
                print_pattern: printPattern,
                sort_order: editingTarget?.sort_order ?? (categories.length + 1),
            });
            handleCancelForm();
        } catch (e: any) {
            setErrorMessage(e.message || '保存に失敗しました');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleMoveUp = (index: number) => {
        if (index === 0) return;
        const nextList = [...categories];
        const [moved] = nextList.splice(index, 1);
        nextList.splice(index - 1, 0, moved);
        const reordered = nextList.map((c, i) => ({ ...c, sort_order: i + 1 }));
        onReorderCategories(reordered);
    };

    const handleMoveDown = (index: number) => {
        if (index === categories.length - 1) return;
        const nextList = [...categories];
        const [moved] = nextList.splice(index, 1);
        nextList.splice(index + 1, 0, moved);
        const reordered = nextList.map((c, i) => ({ ...c, sort_order: i + 1 }));
        onReorderCategories(reordered);
    };

    const handleDelete = (cat: DbCustomCategory) => {
        setConfirmConfig({
            visible: true,
            title: 'カテゴリの削除',
            message: `「${cat.name}」を削除しますか？\n（過去の記録は消えませんが、分類の選択肢から除外されます）`,
            confirmText: '削除する',
            isDestructive: true,
            onConfirm: async () => {
                setConfirmConfig((prev) => ({ ...prev, visible: false }));
                await onDeleteCategory(cat.id);
            },
        });
    };

    const handleReset = () => {
        setConfirmConfig({
            visible: true,
            title: 'デフォルト設定にリセット',
            message: 'カテゴリを初期状態（JEED推奨の6分類）にリセットしますか？\n現在のカスタム内容は初期設定に置き換わります。',
            confirmText: 'リセットする',
            isDestructive: true,
            onConfirm: async () => {
                setConfirmConfig((prev) => ({ ...prev, visible: false }));
                await onResetToJeedDefault();
            },
        });
    };

    // フッターボタンの動的切り替え
    const footerButtons = editingTarget !== null ? (
        <View style={styles.footerBtnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelForm} disabled={isSubmitting}>
                <Text style={styles.cancelBtnText}>戻る</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={isSubmitting}>
                <Text style={styles.saveBtnText}>
                    {isSubmitting ? '保存中...' : '決定して保存'}
                </Text>
            </TouchableOpacity>
        </View>
    ) : (
        <View style={styles.footerBtnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelBtnText}>閉じる</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <>
            <BaseModal
                visible={visible}
                onClose={onClose}
                title="🎨 カテゴリの管理・設定"
                subtitle={editingTarget !== null ? 'カテゴリの編集・追加' : '日々のタスク分類を自由にカスタマイズ'}
                footerButtons={footerButtons}
                maxWidth={480}
            >
                {editingTarget !== null ? (
                    /* 【編集・追加フォーム】 */
                    <View style={styles.formContainer}>
                        <Text style={styles.formTitle}>
                            {editingTarget.id ? '✏️ カテゴリの編集' : '✨ 新規カテゴリの追加'}
                        </Text>

                        {errorMessage ? (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
                            </View>
                        ) : null}

                        <Text style={styles.label}>カテゴリ名：</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="例：自主学習、通院、散歩"
                            placeholderTextColor="#94a3b8"
                            value={name}
                            onChangeText={setName}
                            maxLength={20}
                        />

                        <Text style={styles.label}>アイコン（絵文字）：</Text>
                        <View style={styles.iconSelectSection}>
                            <View style={styles.currentIconBox}>
                                <Text style={styles.currentIconText}>{icon}</Text>
                            </View>
                            <View style={styles.emojiGrid}>
                                {SUGGESTED_EMOJIS.map((em, idx) => (
                                    <TouchableOpacity
                                        key={idx}
                                        style={[styles.emojiChip, icon === em && styles.emojiChipActive]}
                                        onPress={() => setIcon(em)}
                                    >
                                        <Text style={styles.emojiText}>{em}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        <Text style={styles.label}>表示カラー（アプリ内）：</Text>
                        <View style={styles.paletteWrap}>
                            {PALETTE_COLORS.map((pc) => {
                                const isSelected = color === pc.value;
                                return (
                                    <TouchableOpacity
                                        key={pc.value}
                                        style={[
                                            styles.colorCircle,
                                            { backgroundColor: pc.value },
                                            isSelected && styles.colorCircleActive,
                                        ]}
                                        onPress={() => setColor(pc.value)}
                                    >
                                        {isSelected && <Text style={styles.colorCheck}>✓</Text>}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <Text style={styles.label}>モノクロ印刷時の模様（帳票提出用）：</Text>
                        <View style={styles.patternWrap}>
                            {JEED_PRINT_PATTERNS.map((pp) => {
                                const isSelected = printPattern === pp.key;
                                const visual = PATTERN_VISUAL_MAP[pp.key] || { icon: '□', name: pp.label };
                                return (
                                    <TouchableOpacity
                                        key={pp.key}
                                        style={[styles.patternChip, isSelected && styles.patternChipActive]}
                                        onPress={() => setPrintPattern(pp.key)}
                                    >
                                        <Text style={[styles.patternLabel, isSelected && styles.patternLabelActive]}>
                                            {visual.icon} {pp.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                ) : (
                    /* 【一覧表示モード】 */
                    <View>
                        <TouchableOpacity style={styles.addBtn} onPress={handleOpenCreate}>
                            <Text style={styles.addBtnText}>＋ 新しいカテゴリを追加</Text>
                        </TouchableOpacity>

                        <View style={styles.categoryList}>
                            {categories.map((cat, index) => {
                                const pVisual = PATTERN_VISUAL_MAP[cat.print_pattern] || { icon: '□', name: '白抜' };
                                return (
                                    <View key={cat.id} style={styles.catRow}>
                                        <View style={styles.orderBtns}>
                                            <TouchableOpacity
                                                onPress={() => handleMoveUp(index)}
                                                disabled={index === 0}
                                                style={[styles.orderBtn, index === 0 && styles.disabledOrderBtn]}
                                            >
                                                <Text style={styles.orderArrow}>▲</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={() => handleMoveDown(index)}
                                                disabled={index === categories.length - 1}
                                                style={[styles.orderBtn, index === categories.length - 1 && styles.disabledOrderBtn]}
                                            >
                                                <Text style={styles.orderArrow}>▼</Text>
                                            </TouchableOpacity>
                                        </View>

                                        <View style={[styles.catColorBar, { backgroundColor: cat.color }]} />
                                        <Text style={styles.catIcon}>{cat.icon || '🏷️'}</Text>
                                        <View style={styles.catInfo}>
                                            <Text style={styles.catName} numberOfLines={1}>{cat.name}</Text>
                                            <View style={styles.patternBadge}>
                                                <Text style={styles.patternBadgeText}>
                                                    印刷: {pVisual.icon} {pVisual.name}
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.catActions}>
                                            <TouchableOpacity style={styles.catActionBtn} onPress={() => handleOpenEdit(cat)}>
                                                <Text style={styles.actionIconText}>✏️</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={styles.catActionBtn} onPress={() => handleDelete(cat)}>
                                                <Text style={styles.actionIconText}>🗑</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>

                        <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
                            <Text style={styles.resetBtnText}>🔄 デフォルト設定にリセット</Text>
                        </TouchableOpacity>
                        <Text style={styles.disclaimerText}>
                            ※公的様式（JEED原本）に準拠した6大カテゴリの設定へ初期化します。
                        </Text>
                    </View>
                )}
            </BaseModal>

            <ConfirmModal
                visible={confirmConfig.visible}
                title={confirmConfig.title}
                message={confirmConfig.message}
                confirmText={confirmConfig.confirmText}
                isDestructive={confirmConfig.isDestructive}
                onConfirm={confirmConfig.onConfirm}
                onCancel={() => setConfirmConfig((prev) => ({ ...prev, visible: false }))}
            />
        </>
    );
};

const styles = StyleSheet.create({
    addBtn: {
        backgroundColor: '#eff6ff',
        borderWidth: 1.5,
        borderColor: '#93c5fd',
        borderStyle: 'dashed',
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
        marginBottom: 14,
    },
    addBtnText: { color: '#0288d1', fontWeight: 'bold', fontSize: 13 },
    categoryList: { gap: 8, marginBottom: 16 },
    catRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        borderRadius: 10,
        padding: 8,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    orderBtns: { flexDirection: 'column', gap: 2, marginRight: 6 },
    orderBtn: { paddingHorizontal: 4, paddingVertical: 2, backgroundColor: '#f1f5f9', borderRadius: 4 },
    disabledOrderBtn: { opacity: 0.3 },
    orderArrow: { fontSize: 9, color: '#64748b', fontWeight: 'bold' },
    catColorBar: { width: 5, height: 28, borderRadius: 3, marginRight: 8 },
    catIcon: { fontSize: 18, marginRight: 8 },
    catInfo: { flex: 1 },
    catName: { fontSize: 14, fontWeight: 'bold', color: '#1e293b' },
    catActions: { flexDirection: 'row', gap: 6 },
    catActionBtn: { padding: 6, backgroundColor: '#ffffff', borderRadius: 6, borderWidth: 1, borderColor: '#e2e8f0' },
    actionIconText: { fontSize: 12 },
    resetBtn: {
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
        paddingVertical: 10,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 6,
    },
    resetBtnText: { color: '#dc2626', fontWeight: 'bold', fontSize: 12 },
    disclaimerText: { fontSize: 10, color: '#94a3b8', textAlign: 'center', marginTop: 6, lineHeight: 14 },
    formContainer: { backgroundColor: '#f8fafc', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
    formTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a', marginBottom: 12 },
    errorBox: { backgroundColor: '#fee2e2', padding: 8, borderRadius: 6, marginBottom: 10 },
    errorText: { color: '#dc2626', fontSize: 11, fontWeight: 'bold' },
    label: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginTop: 8, marginBottom: 4 },
    input: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 8, fontSize: 14, color: '#1e293b' },
    paletteWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 6 },
    colorCircle: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    colorCircleActive: { borderWidth: 2, borderColor: '#0f172a' },
    colorCheck: { color: '#ffffff', fontSize: 13, fontWeight: 'bold' },
    patternWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
    patternChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#cbd5e1' },
    patternChipActive: { backgroundColor: '#1e293b', borderColor: '#1e293b' },
    patternLabel: { fontSize: 11, color: '#475569', fontWeight: '600' },
    patternLabelActive: { color: '#ffffff', fontWeight: 'bold' },
    iconSelectSection: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 8 },
    currentIconBox: { width: 44, height: 44, backgroundColor: '#ffffff', borderWidth: 1.5, borderColor: '#0288d1', borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    currentIconText: { fontSize: 22 },
    emojiGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    emojiChip: { width: 34, height: 34, backgroundColor: '#ffffff', borderRadius: 6, borderWidth: 1, borderColor: '#e2e8f0', justifyContent: 'center', alignItems: 'center' },
    emojiChipActive: { backgroundColor: '#e0f2fe', borderColor: '#38bdf8' },
    emojiText: { fontSize: 16 },
    patternBadge: { alignSelf: 'flex-start', backgroundColor: '#f1f5f9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 2 },
    patternBadgeText: { fontSize: 10, color: '#475569', fontWeight: 'bold' },
    footerBtnRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 10,
        width: '100%',
    },
    cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: '#f1f5f9' },
    cancelBtnText: { color: '#64748b', fontWeight: '600', fontSize: 13 },
    saveBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, backgroundColor: '#0288d1' },
    saveBtnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 13 },
});