import { NotificationSettings } from '@/components/NotificationSettings';
import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import { useUser } from '@/context/UserContext';
import { FontAwesome } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function ProfileScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { isPro, restorePermissions, customerInfo } = useUser();
  const router = useRouter();

  const handleRestore = async () => {
    try {
      await restorePermissions();
      Alert.alert("Restore Successful", "Your purchases have been restored.");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Text style={styles.avatarText}>ME</Text>
        </View>
        <Text style={[styles.name, { color: colors.text }]}>Smart Agenda User</Text>
        <View style={[styles.badge, { backgroundColor: isPro ? colors.primary : colors.border }]}>
          <Text style={styles.badgeText}>{isPro ? 'PRO MEMBER' : 'FREE MEMBER'}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Subscription</Text>
        {!isPro ? (
          <TouchableOpacity
            style={[styles.row, { backgroundColor: colors.card }]}
            onPress={() => router.push('/paywall')}
          >
            <View style={styles.rowLeft}>
              <FontAwesome name="star" size={20} color={colors.primary} />
              <Text style={[styles.rowText, { color: colors.text }]}>Upgrade to Pro</Text>
            </View>
            <FontAwesome name="chevron-right" size={16} color={colors.text} style={{ opacity: 0.5 }} />
          </TouchableOpacity>
        ) : (
          <View style={[styles.row, { backgroundColor: colors.card }]}>
            <View style={styles.rowLeft}>
              <FontAwesome name="check-circle" size={20} color={colors.success} />
              <Text style={[styles.rowText, { color: colors.text }]}>Active Subscription</Text>
            </View>
          </View>
        )}

        <TouchableOpacity
          style={[styles.row, { backgroundColor: colors.card }]}
          onPress={handleRestore}
        >
          <View style={styles.rowLeft}>
            <FontAwesome name="refresh" size={20} color={colors.text} />
            <Text style={[styles.rowText, { color: colors.text }]}>Restore Purchases</Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Notifications</Text>
        <NotificationSettings />
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>App Info</Text>
        <View style={[styles.row, { backgroundColor: colors.card }]}>
          <Text style={[styles.rowText, { color: colors.text }]}>Version</Text>
          <Text style={{ color: colors.text, opacity: 0.6 }}>1.0.0 (MVP)</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
    marginTop: 20,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    // Soft Shadow
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
    borderWidth: 4,
    borderColor: 'white',
  },
  avatarText: {
    color: 'white',
    fontSize: 32,
    fontWeight: '800',
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  badge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  badgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 12,
    textTransform: 'uppercase',
    opacity: 0.6,
    letterSpacing: 1.5,
    marginLeft: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: 24,
    marginBottom: 12,
    // Soft Card style
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  rowText: {
    fontSize: 17,
    fontWeight: '600',
  },
});
