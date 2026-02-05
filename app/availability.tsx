import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import { useLanguage } from '@/context/LanguageContext';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AvailabilityScreen() {
    const router = useRouter();
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const { t } = useLanguage();

    const [weekdays, setWeekdays] = useState({
        Mon: true,
        Tue: true,
        Wed: true,
        Thu: true,
        Fri: true,
        Sat: false,
        Sun: false,
    });

    const [saving, setSaving] = useState(false);

    const toggleDay = (day: string) => {
        setWeekdays(prev => ({ ...prev, [day]: !prev[day as keyof typeof weekdays] }));
    };

    const saveAvailability = async () => {
        setSaving(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                const { error } = await supabase
                    .from('profiles')
                    .update({
                        preferences: { availability: weekdays }
                    })
                    .eq('id', session.user.id);

                if (error) throw error;
            }
            // If no user (anon) just storing in local context could be an option, but for now assuming auth logic holds.
            router.back();
        } catch (e: any) {
            Alert.alert("Error", e.message);
        } finally {
            setSaving(false);
        }
    };

    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <Text style={[styles.title, { color: colors.primary }]}>{t('availabilityTitle')}</Text>
                <Text style={[styles.subtitle, { color: colors.text }]}>{t('availabilitySubtitle')}</Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Active Days</Text>
                <View style={styles.daysContainer}>
                    {days.map(day => (
                        <TouchableOpacity
                            key={day}
                            style={[
                                styles.dayButton,
                                {
                                    borderColor: colors.primary,
                                    backgroundColor: weekdays[day as keyof typeof weekdays] ? colors.primary : 'transparent'
                                }
                            ]}
                            onPress={() => toggleDay(day)}
                        >
                            <Text style={{
                                color: weekdays[day as keyof typeof weekdays] ? 'white' : colors.text,
                                fontWeight: '700'
                            }}>
                                {day.charAt(0)}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>

            <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: colors.primary }]}
                onPress={saveAvailability}
                disabled={saving}
            >
                <Text style={styles.saveText}>{saving ? 'Saving...' : t('save')}</Text>
            </TouchableOpacity>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 24,
    },
    header: {
        marginBottom: 40,
        marginTop: 20,
    },
    title: {
        fontSize: 32,
        fontWeight: '800',
        marginBottom: 8,
        letterSpacing: -1,
    },
    subtitle: {
        fontSize: 16,
        opacity: 0.7,
        lineHeight: 24,
    },
    card: {
        padding: 24,
        borderRadius: 24,
        borderWidth: 1,
        marginBottom: 32,
        shadowColor: '#8B5CF6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 4,
    },
    sectionTitle: {
        fontSize: 13,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1.5,
        marginBottom: 20,
        opacity: 0.5,
    },
    daysContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    dayButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    saveButton: {
        padding: 20,
        borderRadius: 30,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 5,
    },
    saveText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: 1,
    },
});
