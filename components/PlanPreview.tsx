import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import { useLanguage } from '@/context/LanguageContext';
import { useUser } from '@/context/UserContext';
import { FontAwesome } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface PlanPreviewProps {
    visible: boolean;
    plan: any[]; // Array of tasks
    onClose: () => void;
    onSave: () => void;
}

export function PlanPreview({ visible, plan, onClose, onSave }: PlanPreviewProps) {
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const { t, language } = useLanguage();
    const { isPro } = useUser();
    const router = useRouter();

    const displayedTasks = isPro ? plan : plan.slice(0, 3);
    const hiddenCount = plan.length - displayedTasks.length;

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.header}>
                    <Text style={[styles.title, { color: colors.text }]}>{t('planReady')}</Text>
                    <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                        <FontAwesome name="times" size={24} color={colors.text} />
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.list}>
                    {displayedTasks.map((task, index) => (
                        <View key={index} style={[styles.taskItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={[styles.timeBadge, { backgroundColor: colors.primary }]}>
                                <Text style={styles.timeText}>{index + 1}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.taskTitle, { color: colors.text }]}>{task.title}</Text>
                                <Text style={[styles.taskMeta, { color: colors.text }]}>
                                    {task.category} • {task.estimated_minutes}m
                                </Text>
                            </View>
                        </View>
                    ))}

                    {!isPro && hiddenCount > 0 && (
                        <View style={styles.lockedContainer}>
                            <BlurView intensity={20} style={styles.blur} />
                            <View style={[styles.lockedCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
                                <FontAwesome name="lock" size={32} color={colors.primary} style={{ marginBottom: 8 }} />
                                <Text style={[styles.lockedText, { color: colors.text }]}>
                                    {language === 'en'
                                        ? `${hiddenCount} more tasks hidden.`
                                        : `${hiddenCount} autres tâches masquées.`
                                    }
                                </Text>
                                <Text style={[styles.lockedSubtext, { color: colors.text }]}>
                                    {language === 'en' ? "Go Pro to see the full path." : "Passe Pro pour tout voir."}
                                </Text>
                                <TouchableOpacity style={[styles.upgradeBtn, { backgroundColor: colors.primary }]} onPress={() => {
                                    onClose();
                                    router.push('/paywall');
                                }}>
                                    <Text style={styles.upgradeText}>Unlock Full Agenda</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </ScrollView>

                <View style={[styles.footer, { borderTopColor: colors.border }]}>
                    <TouchableOpacity
                        style={[styles.saveBtn, { backgroundColor: colors.accent }]}
                        onPress={onSave}
                    >
                        <Text style={styles.saveBtnText}>
                            {language === 'en' ? "Add to Agenda" : "Ajouter à l'Agenda"}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        padding: 24,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    closeBtn: {
        padding: 8,
    },
    list: {
        padding: 24,
        paddingTop: 0,
    },
    taskItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        marginBottom: 12,
        borderWidth: 1,
    },
    timeBadge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    timeText: {
        color: 'white',
        fontWeight: 'bold',
    },
    taskTitle: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    taskMeta: {
        fontSize: 12,
        opacity: 0.6,
    },
    lockedContainer: {
        marginTop: 16,
        alignItems: 'center',
    },
    blur: {
        ...StyleSheet.absoluteFillObject,
    },
    lockedCard: {
        padding: 32,
        borderRadius: 24,
        alignItems: 'center',
        borderWidth: 2,
        width: '100%',
        marginTop: 16,
    },
    lockedText: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 4,
    },
    lockedSubtext: {
        fontSize: 14,
        opacity: 0.7,
        marginBottom: 16,
    },
    upgradeBtn: {
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 20,
    },
    upgradeText: {
        color: 'white',
        fontWeight: '700',
    },
    footer: {
        padding: 24,
        borderTopWidth: 1,
    },
    saveBtn: {
        padding: 20,
        borderRadius: 30,
        alignItems: 'center',
    },
    saveBtnText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    }
});
