import { supabase } from '@/lib/supabase';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Configure notification behavior (how notifications appear when app is foregrounded)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface NotificationTask {
  id: string;
  title: string;
  scheduled_date: string; // ISO date string
  scheduled_time?: string; // HH:MM:SS format or null
  category: string;
  estimated_minutes?: number;
  notification_id?: string;
}

/**
 * Request notification permissions from the user
 * @returns Promise<boolean> - true if granted, false otherwise
 */
export async function requestPermissions(): Promise<boolean> {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('Notification permissions denied');
      return false;
    }

    // Configure notification channel for Android
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Task Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#8B5CF6',
        sound: 'default',
        enableVibrate: true,
      });
    }

    return true;
  } catch (error) {
    console.error('Error requesting notification permissions:', error);
    return false;
  }
}

/**
 * Check if notifications are enabled in user preferences
 * @returns Promise<boolean>
 */
export async function getNotificationEnabled(): Promise<boolean> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) return true; // Default to enabled if no session

    const { data, error } = await supabase
      .from('profiles')
      .select('preferences')
      .eq('id', session.user.id)
      .single();

    if (error || !data) return true; // Default to enabled

    const notificationsEnabled = data.preferences?.notifications?.enabled;
    return notificationsEnabled !== false; // Default true if not set
  } catch (error) {
    console.error('Error getting notification preference:', error);
    return true;
  }
}

/**
 * Update notification enabled preference
 * @param enabled - whether notifications should be enabled
 */
export async function setNotificationEnabled(enabled: boolean): Promise<void> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('preferences')
      .eq('id', session.user.id)
      .single();

    const currentPrefs = profile?.preferences || {};
    const updatedPrefs = {
      ...currentPrefs,
      notifications: {
        ...(currentPrefs.notifications || {}),
        enabled,
      },
    };

    await supabase
      .from('profiles')
      .update({ preferences: updatedPrefs })
      .eq('id', session.user.id);
  } catch (error) {
    console.error('Error updating notification preference:', error);
    throw error;
  }
}

/**
 * Get the default notification time from user preferences (defaults to 9 AM)
 * @returns Promise<string> - time in HH:MM format
 */
export async function getDefaultNotificationTime(): Promise<string> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) return '09:00';

    const { data } = await supabase
      .from('profiles')
      .select('preferences')
      .eq('id', session.user.id)
      .single();

    return data?.preferences?.notifications?.default_time || '09:00';
  } catch (error) {
    console.error('Error getting default notification time:', error);
    return '09:00';
  }
}

/**
 * Schedule a notification for a task
 * @param task - Task object with scheduling information
 * @returns Promise<string | null> - notification ID if scheduled, null otherwise
 */
export async function scheduleTaskNotification(task: NotificationTask): Promise<string | null> {
  try {
    // Check if notifications are enabled
    const isEnabled = await getNotificationEnabled();
    if (!isEnabled) {
      console.log('Notifications disabled, skipping scheduling');
      return null;
    }

    // Check permissions
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      console.log('No notification permission, skipping scheduling');
      return null;
    }

    // Parse scheduled date and time
    const scheduledDate = new Date(task.scheduled_date);
    let triggerDate: Date;

    if (task.scheduled_time) {
      // Use the specific time provided
      const [hours, minutes] = task.scheduled_time.split(':').map(Number);
      triggerDate = new Date(scheduledDate);
      triggerDate.setHours(hours, minutes, 0, 0);
    } else {
      // Use default time (9 AM or user preference)
      const defaultTime = await getDefaultNotificationTime();
      const [hours, minutes] = defaultTime.split(':').map(Number);
      triggerDate = new Date(scheduledDate);
      triggerDate.setHours(hours, minutes, 0, 0);
    }

    // Don't schedule if in the past
    if (triggerDate <= new Date()) {
      console.log('Task scheduled in the past, skipping notification');
      return null;
    }

    // Schedule the notification
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: task.title,
        body: `${task.category}${task.estimated_minutes ? ` • ${task.estimated_minutes} mins` : ''}`,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: { taskId: task.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });

    console.log(`Scheduled notification ${notificationId} for task ${task.id} at ${triggerDate.toISOString()}`);
    return notificationId;
  } catch (error) {
    console.error('Error scheduling notification:', error);
    return null;
  }
}

/**
 * Cancel a scheduled notification
 * @param notificationId - The notification ID to cancel
 */
export async function cancelTaskNotification(notificationId: string): Promise<void> {
  try {
    if (!notificationId) return;
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    console.log(`Canceled notification ${notificationId}`);
  } catch (error) {
    console.error('Error canceling notification:', error);
  }
}

/**
 * Reschedule a notification (cancel old and schedule new)
 * @param task - Updated task object
 * @param oldNotificationId - Previous notification ID to cancel
 * @returns Promise<string | null> - new notification ID if scheduled
 */
export async function rescheduleTaskNotification(
  task: NotificationTask,
  oldNotificationId?: string
): Promise<string | null> {
  try {
    // Cancel old notification if it exists
    if (oldNotificationId) {
      await cancelTaskNotification(oldNotificationId);
    }

    // Schedule new notification
    return await scheduleTaskNotification(task);
  } catch (error) {
    console.error('Error rescheduling notification:', error);
    return null;
  }
}

/**
 * Cancel all scheduled notifications for this app
 */
export async function cancelAllNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    console.log('Canceled all notifications');
  } catch (error) {
    console.error('Error canceling all notifications:', error);
  }
}

/**
 * Get all scheduled notifications (useful for debugging)
 */
export async function getAllScheduledNotifications() {
  try {
    const notifications = await Notifications.getAllScheduledNotificationsAsync();
    return notifications;
  } catch (error) {
    console.error('Error getting scheduled notifications:', error);
    return [];
  }
}
