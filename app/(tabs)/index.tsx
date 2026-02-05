import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import { Goal, Task, useTasks } from '@/context/TaskContext';
import { useUser } from '@/context/UserContext';
import { FontAwesome } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Agenda } from 'react-native-calendars';

export default function AgendaScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { tasks, goals, toggleTask } = useTasks();
  const { hasOnboarded } = useUser();
  const [selectedGoal, setSelectedGoal] = useState<string | null>(null);

  // Root layout handles redirect - just show nothing if not ready
  // This prevents duplicate redirect race condition
  if (hasOnboarded === null || hasOnboarded === false) {
    return null;
  }

  // Filter tasks by selected goal
  const filteredTasks = selectedGoal
    ? tasks.filter(t => t.goal?.id === selectedGoal)
    : tasks;

  // Group tasks by date for Agenda
  const tasksByDate = filteredTasks.reduce((acc: Record<string, Task[]>, task) => {
    const dateKey = format(parseISO(task.scheduled_date), 'yyyy-MM-dd');
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(task);
    return acc;
  }, {});

  // Marked dates for calendar
  const markedDates = Object.keys(tasksByDate).reduce((acc: any, date) => {
    acc[date] = { marked: true, dotColor: colors.primary };
    return acc;
  }, {});

  const renderTask = (task: Task) => (
    <TouchableOpacity
      key={task.id}
      style={[styles.taskCard, { backgroundColor: colors.card, borderLeftColor: task.goal?.color || colors.primary }]}
      onPress={() => toggleTask(task.id, task.is_completed)}
    >
      <View style={styles.taskHeader}>
        <View style={[styles.checkbox, { backgroundColor: task.is_completed ? colors.success : 'transparent', borderColor: task.goal?.color || colors.primary }]}>
          {task.is_completed && <FontAwesome name="check" size={12} color="white" />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.taskTitle, { color: task.is_completed ? '#aaa' : colors.text, textDecorationLine: task.is_completed ? 'line-through' : 'none' }]}>
            {task.title}
          </Text>
          <View style={styles.taskMeta}>
            {task.scheduled_time && (
              <Text style={[styles.metaText, { color: colors.text }]}>
                {task.scheduled_time.substring(0, 5)} •{' '}
              </Text>
            )}
            <Text style={[styles.metaText, { color: colors.text }]}>
              {task.estimated_minutes || 30} min • {task.category}
            </Text>
          </View>
        </View>
        {task.goal && (
          <View style={[styles.goalBadge, { backgroundColor: task.goal.color + '20', borderColor: task.goal.color }]}>
            <Text style={[styles.badgeText, { color: task.goal.color }]}>{task.goal.title}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderEmptyDate = () => (
    <View style={styles.emptyDate}>
      <Text style={{ color: colors.text, opacity: 0.5 }}>No tasks for this day</Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Goal Filter Pills */}
      {goals.length > 0 && (
        <ScrollView horizontal style={styles.filterBar} showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[styles.filterPill, selectedGoal === null && { backgroundColor: colors.primary }]}
            onPress={() => setSelectedGoal(null)}
          >
            <Text style={[styles.filterText, { color: selectedGoal === null ? 'white' : colors.text }]}>
              All Goals ({tasks.length})
            </Text>
          </TouchableOpacity>
          {goals.map((goal: Goal) => (
            <TouchableOpacity
              key={goal.id}
              style={[styles.filterPill, selectedGoal === goal.id && { backgroundColor: goal.color }]}
              onPress={() => setSelectedGoal(goal.id)}
            >
              <View style={[styles.colorDot, { backgroundColor: goal.color }]} />
              <Text style={[styles.filterText, { color: selectedGoal === goal.id ? 'white' : colors.text }]}>
                {goal.title}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Calendar + Agenda */}
      <Agenda
        items={tasksByDate}
        selected={format(new Date(), 'yyyy-MM-dd')}
        markedDates={markedDates}
        renderItem={renderTask}
        renderEmptyDate={renderEmptyDate}
        theme={{
          backgroundColor: colors.background,
          calendarBackground: colors.background,
          textSectionTitleColor: colors.text,
          selectedDayBackgroundColor: colors.primary,
          selectedDayTextColor: 'white',
          todayTextColor: colors.primary,
          dayTextColor: colors.text,
          textDisabledColor: colors.text + '40',
          dotColor: colors.primary,
          selectedDotColor: 'white',
          arrowColor: colors.primary,
          monthTextColor: colors.text,
          agendaDayTextColor: colors.text,
          agendaDayNumColor: colors.text,
          agendaTodayColor: colors.primary,
          agendaKnobColor: colors.primary,
        }}
      />

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => router.push('/chat')}
      >
        <FontAwesome name="plus" size={24} color="white" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxHeight: 60,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
  },
  taskCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginRight: 16,
    marginTop: 16,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  taskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 13,
    opacity: 0.7,
  },
  goalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyDate: {
    height: 60,
    flex: 1,
    paddingTop: 20,
    alignItems: 'center',
  },
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 0,
    elevation: 8,
    borderWidth: 2,
    borderColor: 'white',
  },
});
