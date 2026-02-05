import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import * as NotificationsService from '@/src/services/NotificationsService';
import { FontAwesome } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

export function NotificationSettings() {
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const [isEnabled, setIsEnabled] = useState(true);
    const [hasPermission, setHasPermission] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        try {
            setIsLoading(true);
            const enabled = await NotificationsService.getNotificationEnabled();
            setIsEnabled(enabled);

            // Check permission status
            const permission = await NotificationsService.requestPermissions();
            setHasPermission(permission);
        } catch (error) {
            console.error('Error loading notification settings:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleToggle = async (value: boolean) => {
        try {
            if (value && !hasPermission) {
                // Request permission if enabling
                const granted = await NotificationsService.requestPermissions();
                if (!granted) {
                    Alert.alert(
                        'Permission Required',
                        'Please enable notifications in your device settings to receive task reminders.',
                        [{ text: 'OK' }]
                    );
                    return;
                }
                setHasPermission(true);
            }

            setIsEnabled(value);
            await NotificationsService.setNotificationEnabled(value);
        } catch (error: any) {
            Alert.alert('Error', 'Could not update notification settings.');
            console.error('Error toggling notifications:', error);
        }
    };

    const handleRequestPermission = async () => {
        try {
            const granted = await NotificationsService.requestPermissions();
            if (granted) {
                setHasPermission(true);
                Alert.alert('Success', 'Notification permissions granted!');
            } else {
                Alert.alert(
                    'Permission Denied',
                    'Please enable notifications in your device settings.',
                    [{ text: 'OK' }]
                );
            }
        } catch (error) {
            Alert.alert('Error', 'Could not request notification permissions.');
        }
    };

    return (
        <View style={styles.container}>
            <View style={[styles.row, { backgroundColor: colors.card }]}>
                <View style={styles.rowLeft}>
                    <FontAwesome name="bell" size={20} color={isEnabled ? colors.primary : colors.text} />
                    <View style={styles.textContainer}>
                        <Text style={[styles.rowText, { color: colors.text }]}>Task Reminders</Text>
                        <Text style={[styles.subtitle, { color: colors.text }]}>
                            Get notified when tasks are due
                        </Text>
                    </View>
                </View>
                <Switch
                    value={isEnabled}
                    onValueChange={handleToggle}
                    disabled={isLoading}
                    trackColor={{ false: '#ccc', true: colors.primary + '80' }}
                    thumbColor={isEnabled ? colors.primary : '#f4f3f4'}
                />
            </View>

            {!hasPermission && (
                <TouchableOpacity
                    style={[styles.permissionRow, { backgroundColor: colors.card, borderColor: colors.primary }]}
                    onPress={handleRequestPermission}
                >
                    <FontAwesome name="exclamation-circle" size={18} color={colors.primary} />
                    <Text style={[styles.permissionText, { color: colors.primary }]}>
                        Grant Notification Permission
                    </Text>
                </TouchableOpacity>
            )}

            <View style={[styles.infoBox, { backgroundColor: colors.background }]}>
                <FontAwesome name="info-circle" size={16} color={colors.text} style={{ opacity: 0.6 }} />
                <Text style={[styles.infoText, { color: colors.text }]}>
                    Tasks without a specific time will notify you at 9:00 AM by default.
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        gap: 12,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 20,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
    },
    rowLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        flex: 1,
    },
    textContainer: {
        flex: 1,
    },
    rowText: {
        fontSize: 17,
        fontWeight: '600',
        marginBottom: 2,
    },
    subtitle: {
        fontSize: 13,
        opacity: 0.6,
    },
    permissionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderRadius: 16,
        borderWidth: 1.5,
    },
    permissionText: {
        fontSize: 15,
        fontWeight: '600',
    },
    infoBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        padding: 16,
        borderRadius: 16,
        marginTop: 4,
    },
    infoText: {
        fontSize: 13,
        opacity: 0.7,
        flex: 1,
        lineHeight: 18,
    },
});
