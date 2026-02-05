import { supabase } from '@/lib/supabase';
import * as NotificationsService from '@/src/services/NotificationsService';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';

export interface Task {
    id: string;
    title: string;
    scheduled_date: string; // ISO Date string from DB
    scheduled_time?: string;
    estimated_minutes?: number;
    is_completed: boolean;
    category: string;
    user_id: string;
    goal_id?: string;
    notification_id?: string; // Expo notification identifier
    goal?: {
        id: string;
        title: string;
        color: string;
    };
}

export interface Goal {
    id: string;
    title: string;
    color: string;
    status: string;
}

interface TaskContextType {
    tasks: Task[];
    goals: Goal[];
    addTask: (title: string, date: Date, category?: string) => Promise<void>;
    toggleTask: (id: string, currentStatus: boolean) => Promise<void>;
    updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
    fetchPlan: (goal: string) => Promise<{ goalId: string; plan: any[] } | null>;
    saveTasks: (goalId: string, tasks: any[]) => Promise<void>;
    isLoading: boolean;
    refreshTasks: () => Promise<void>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export function TaskProvider({ children }: { children: React.ReactNode }) {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [goals, setGoals] = useState<Goal[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const refreshTasks = useCallback(async () => {
        setIsLoading(true);
        try {
            // Fetch tasks for current session
            const { data: { session } } = await supabase.auth.getSession();

            // If no session, we do not auto-sign in here anymore to avoid loops.
            // We expect UserContext or App logic to handle Auth.
            if (!session) {
                setTasks([]);
                setGoals([]);
                return;
            }

            // Fetch tasks with goal metadata (multi-goal support)
            const { data: tasksData, error: tasksError } = await supabase
                .from('tasks')
                .select(`
                    *,
                    goal:goals(id, title, color)
                `)
                .order('scheduled_date', { ascending: true });

            if (tasksError) {
                console.log('Error fetching tasks:', tasksError);
            } else {
                setTasks(tasksData || []);
            }

            // Fetch all goals for filtering
            const { data: goalsData, error: goalsError } = await supabase
                .from('goals')
                .select('id, title, color, status')
                .eq('status', 'active')
                .order('created_at', { ascending: false });

            if (goalsError) {
                console.log('Error fetching goals:', goalsError);
            } else {
                setGoals(goalsData || []);
            }
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshTasks();
    }, [refreshTasks]);

    const addTask = useCallback(async (title: string, date: Date, category: string = 'General') => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            let userId = session?.user?.id;

            if (!userId) {
                Alert.alert("Error", "You must be signed in to add tasks.");
                return;
            }

            const { data: goalData, error: goalError } = await supabase.from('goals').insert({
                user_id: userId,
                title: 'Ad-hoc Task',
                status: 'active'
            }).select().single();

            if (goalError) throw goalError;

            const { data: newTask, error } = await supabase.from('tasks').insert({
                user_id: userId,
                goal_id: goalData.id,
                title,
                scheduled_date: date.toISOString(),
                category,
                is_completed: false
            }).select().single();

            if (error) throw error;

            // Schedule notification for the new task
            if (newTask) {
                const notificationId = await NotificationsService.scheduleTaskNotification({
                    id: newTask.id,
                    title: newTask.title,
                    scheduled_date: newTask.scheduled_date,
                    scheduled_time: newTask.scheduled_time,
                    category: newTask.category,
                    estimated_minutes: newTask.estimated_minutes,
                });

                // Update task with notification ID
                if (notificationId) {
                    await supabase
                        .from('tasks')
                        .update({ notification_id: notificationId })
                        .eq('id', newTask.id);
                }
            }

            // Invalidate/refresh
            await refreshTasks();

        } catch (e: any) {
            Alert.alert("Error adding task", e.message);
        }
    }, [refreshTasks]);

    const toggleTask = useCallback(async (id: string, currentStatus: boolean) => {
        // Find the task to get notification_id
        const task = tasks.find(t => t.id === id);

        // Optimistic Update
        setTasks(prev => prev.map(t => t.id === id ? { ...t, is_completed: !currentStatus } : t));

        const { error } = await supabase
            .from('tasks')
            .update({ is_completed: !currentStatus })
            .eq('id', id);

        if (error) {
            // Revert on error
            setTasks(prev => prev.map(t => t.id === id ? { ...t, is_completed: currentStatus } : t));
            Alert.alert("Error", "Could not update task.");
        } else {
            // If marking as completed, cancel the notification
            if (!currentStatus && task?.notification_id) {
                await NotificationsService.cancelTaskNotification(task.notification_id);
            }
        }
    }, [tasks]);

    const updateTask = useCallback(async (id: string, updates: Partial<Task>) => {
        try {
            const task = tasks.find(t => t.id === id);
            if (!task) {
                throw new Error("Task not found");
            }

            // Check if date/time changed (requires notification rescheduling)
            const dateChanged = updates.scheduled_date && updates.scheduled_date !== task.scheduled_date;
            const timeChanged = updates.scheduled_time !== task.scheduled_time;
            const needsReschedule = dateChanged || timeChanged;

            // Optimistic update
            setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));

            // Update database
            const { error } = await supabase
                .from('tasks')
                .update(updates)
                .eq('id', id);

            if (error) throw error;

            // Reschedule notification if date/time changed
            if (needsReschedule && task.notification_id) {
                const updatedTask = { ...task, ...updates };
                const newNotificationId = await NotificationsService.rescheduleTaskNotification(
                    {
                        id: updatedTask.id,
                        title: updatedTask.title,
                        scheduled_date: updatedTask.scheduled_date,
                        scheduled_time: updatedTask.scheduled_time,
                        category: updatedTask.category,
                        estimated_minutes: updatedTask.estimated_minutes,
                    },
                    task.notification_id
                );

                // Update with new notification ID
                if (newNotificationId) {
                    await supabase
                        .from('tasks')
                        .update({ notification_id: newNotificationId })
                        .eq('id', id);
                }
            }

            await refreshTasks();
        } catch (e: any) {
            // Revert on error
            await refreshTasks();
            Alert.alert("Error updating task", e.message);
        }
    }, [tasks, refreshTasks]);

    const fetchPlan = useCallback(async (goalTitle: string) => {
        setIsLoading(true);
        try {
            // 1. Ensure Auth
            const { data: { session } } = await supabase.auth.getSession();
            let userId = session?.user?.id;

            // Allow anonymous sign-in ONLY here if needed for planning interaction
            if (!userId) {
                const { data: authData, error: authError } = await supabase.auth.signInAnonymously();
                if (authError) throw authError;
                userId = authData.user!.id;
            }

            // 2. Create Goal
            const { data: goalData, error: goalError } = await supabase
                .from('goals')
                .insert({
                    user_id: userId,
                    title: goalTitle,
                    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                })
                .select()
                .single();

            if (goalError) throw goalError;

            // 3. Call Edge Function (Mocked for now if key missing / offline, but ideally calls function)
            // We need to pass available days from profile preferences ideally.
            const { data: profile } = await supabase.from('profiles').select('preferences').eq('id', userId).single();
            const availability = profile?.preferences?.availability || {};
            const availableDays = Object.keys(availability).filter(d => availability[d]);

            const { data: planData, error: funcError } = await supabase.functions.invoke('generate-plan', {
                body: {
                    goal_title: goalTitle,
                    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    available_days: availableDays.length > 0 ? availableDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
                    language: 'en' // Should pass from context but for now default
                }
            });

            if (funcError) throw funcError;

            if (planData?.tasks) {
                return { goalId: goalData.id, plan: planData.tasks };
            }
            return null;

        } catch (e: any) {
            console.error(e);
            Alert.alert("Planning Error", e.message);
            return null;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const saveTasks = useCallback(async (goalId: string, tasksToSave: any[]) => {
        setIsLoading(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error("No session");

            const formattedTasks = tasksToSave.map((t: any) => ({
                goal_id: goalId,
                user_id: session.user.id,
                title: t.title,
                category: t.category,
                scheduled_date: new Date(Date.now() + (t.suggested_date_offset || 0) * 24 * 60 * 60 * 1000).toISOString(),
                is_completed: false
            }));

            const { data: insertedTasks, error: insertError } = await supabase
                .from('tasks')
                .insert(formattedTasks)
                .select();

            if (insertError) throw insertError;

            // Schedule notifications for each task
            if (insertedTasks && insertedTasks.length > 0) {
                const updates = await Promise.all(
                    insertedTasks.map(async (task) => {
                        const notificationId = await NotificationsService.scheduleTaskNotification({
                            id: task.id,
                            title: task.title,
                            scheduled_date: task.scheduled_date,
                            scheduled_time: task.scheduled_time,
                            category: task.category,
                            estimated_minutes: task.estimated_minutes,
                        });

                        if (notificationId) {
                            return { id: task.id, notification_id: notificationId };
                        }
                        return null;
                    })
                );

                // Update tasks with notification IDs
                const validUpdates = updates.filter(u => u !== null);
                if (validUpdates.length > 0) {
                    await Promise.all(
                        validUpdates.map(update =>
                            supabase
                                .from('tasks')
                                .update({ notification_id: update.notification_id })
                                .eq('id', update.id)
                        )
                    );
                }
            }

            await refreshTasks();
        } catch (e: any) {
            Alert.alert("Error saving tasks", e.message);
        } finally {
            setIsLoading(false);
        }
    }, [refreshTasks]);

    const value = React.useMemo(() => ({
        tasks,
        goals,
        addTask,
        toggleTask,
        updateTask,
        fetchPlan,
        saveTasks,
        isLoading,
        refreshTasks
    }), [tasks, goals, addTask, toggleTask, updateTask, fetchPlan, saveTasks, isLoading, refreshTasks]);

    return (
        <TaskContext.Provider value={value}>
            {children}
        </TaskContext.Provider>
    );
}

export const useTasks = () => {
    const context = useContext(TaskContext);
    if (!context) {
        throw new Error('useTasks must be used within a TaskProvider');
    }
    return context;
};
