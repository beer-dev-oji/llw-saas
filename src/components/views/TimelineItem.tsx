// src/components/TimelineItem.tsx
import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { UnifiedLogItem } from '../../types';

type Props = {
    item: UnifiedLogItem;
    onEdit: (item: UnifiedLogItem) => void;
    onDelete: (item: UnifiedLogItem) => void;
};

export const TimelineItem: React.FC<Props> = ({ item, onEdit, onDelete }) => {
    const isTask = item.type === 'TASK';

    return (
        <View style={[styles.card, isTask ? styles.taskCard : styles.tweetCard]}>
            {/* カードヘッダー */}
            <View style={styles.cardHeader}>
                <View style={styles.headerLeft}>
                    <Text style={styles.typeIcon}>{isTask ? '⏱' : '💬'}</Text>
                    <Text style={styles.dateTimeText}>{item.displayTime}</Text>

                    {/* つぶやきのシート連携バッジ */}
                    {!isTask && item.isSharedToSheet && (
                        <View style={styles.sharedBadge}>
                            <Text style={styles.sharedBadgeText}>📑 シート連携</Text>
                        </View>
                    )}

                    {/* 睡眠区分バッジ */}
                    {isTask && item.sleepType && (
                        <View style={styles.sleepBadge}>
                            <Text style={styles.sleepBadgeText}>
                                {item.sleepType === 'MAIN' ? '本睡眠' : '昼寝・仮眠'}
                            </Text>
                        </View>
                    )}
                </View>

                {/* アクションボタン */}
                <View style={styles.headerRight}>
                    <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => onEdit(item)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Text style={styles.actionIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => onDelete(item)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Text style={styles.deleteIcon}>✕</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* タスク名 ＆ カテゴリ ＆ 所要時間 */}
            {isTask && (
                <View style={styles.taskTitleRow}>
                    <Text style={styles.taskTitle}>{item.title}</Text>
                    {item.category ? <Text style={styles.categoryTag}>[{item.category}]</Text> : null}
                    {item.duration ? <Text style={styles.taskDuration}>({item.duration})</Text> : null}
                </View>
            )}

            {/* コメント・つぶやき本文 */}
            {item.comment ? (
                <Text style={styles.cardComment}>{item.comment}</Text>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        padding: 14,
        borderLeftWidth: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
        marginBottom: 10,
    },
    taskCard: {
        borderLeftColor: '#10b981', // 活動はエメラルドグリーン
    },
    tweetCard: {
        borderLeftColor: '#0ea5e9', // つぶやきはスカイブルー
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    typeIcon: {
        fontSize: 13,
    },
    dateTimeText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#64748b',
        fontVariant: ['tabular-nums'],
    },
    sharedBadge: {
        backgroundColor: '#e0f2fe',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    sharedBadgeText: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#0369a1',
    },
    sleepBadge: {
        backgroundColor: '#ede9fe',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    sleepBadgeText: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#6d28d9',
    },
    headerRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    actionBtn: {
        padding: 4,
    },
    actionIcon: {
        fontSize: 13,
    },
    deleteIcon: {
        fontSize: 13,
        color: '#94a3b8',
        fontWeight: 'bold',
    },
    taskTitleRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 4,
    },
    taskTitle: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#1e293b',
    },
    categoryTag: {
        fontSize: 12,
        fontWeight: '600',
        color: '#64748b',
    },
    taskDuration: {
        fontSize: 12,
        color: '#059669',
        fontWeight: '600',
    },
    cardComment: {
        fontSize: 14,
        color: '#334155',
        lineHeight: 20,
        marginTop: 2,
    },
});