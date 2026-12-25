// src/components/ActiveBar.tsx
import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';

type Props = {
    title: string;
    category?: string | null;
    startTime: string; // ISO 8601
    onStop: () => void;
};

export const ActiveBar: React.FC<Props> = ({ title, category, startTime, onStop }) => {
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    useEffect(() => {
        const startMs = new Date(startTime).getTime();
        const updateElapsed = () => {
            const now = Date.now();
            const diffSec = Math.max(0, Math.floor((now - startMs) / 1000));
            setElapsedSeconds(diffSec);
        };

        updateElapsed();
        const timer = setInterval(updateElapsed, 1000);
        return () => clearInterval(timer);
    }, [startTime]);

    const formatTime = (totalSec: number) => {
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const startDate = new Date(startTime);
    const startStr = `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;

    return (
        <View style={styles.container}>
            <View style={styles.info}>
                <View style={styles.badgeRow}>
                    <Text style={styles.badge}>🔥 計測中</Text>
                    {category ? <Text style={styles.categoryBadge}>{category}</Text> : null}
                </View>
                <Text style={styles.title} numberOfLines={1}>
                    {title} ({startStr}〜)
                </Text>
                <Text style={styles.timer}>{formatTime(elapsedSeconds)}</Text>
            </View>
            <TouchableOpacity style={styles.stopButton} onPress={onStop}>
                <Text style={styles.stopButtonText}>終了</Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#ecfdf5',
        borderBottomWidth: 1,
        borderBottomColor: '#a7f3d0',
        paddingHorizontal: 16,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    info: {
        flex: 1,
        marginRight: 12,
    },
    badgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    badge: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#059669',
    },
    categoryBadge: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#475569',
        backgroundColor: '#e2e8f0',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    title: {
        fontSize: 14,
        fontWeight: '600',
        color: '#065f46',
        marginTop: 2,
    },
    timer: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#059669',
        fontVariant: ['tabular-nums'],
        marginTop: 2,
    },
    stopButton: {
        backgroundColor: '#ef4444',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
    },
    stopButtonText: {
        color: '#ffffff',
        fontWeight: 'bold',
        fontSize: 14,
    },
});