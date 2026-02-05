import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import { useTasks } from '@/context/TaskContext';
import { useUser } from '@/context/UserContext';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, View } from 'react-native';
import { Bubble, BubbleProps, GiftedChat, IMessage } from 'react-native-gifted-chat';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlanPreview } from '@/components/PlanPreview';

const FREE_SAVED_GOALS_LIMIT = 5;

// Helper to generate a unique message id (GiftedChat expects unique _id)
const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function makeCoachMessage(text: string): IMessage {
    return {
        _id: uid(),
        text,
        createdAt: new Date(),
        user: { _id: 2, name: 'Coach' },
    };
}

export default function ChatScreen() {
    const router = useRouter();
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];

    const { fetchPlan, saveTasks, goals, isLoading: isPlanning } = useTasks();
    const { isPro } = useUser();

    const [messages, setMessages] = useState<IMessage[]>([]);
    const [isTyping, setIsTyping] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const [currentPlan, setCurrentPlan] = useState<any[]>([]);
    const [currentGoalId, setCurrentGoalId] = useState<string | null>(null);

    const isBusy = isTyping || isPlanning;

    // Count "saved goals" (active goals in your DB/context).
    // If you don't have status yet, you can simplify to goals?.length ?? 0
    const activeGoalsCount = useMemo(() => {
        const list = goals ?? [];
        return list.filter(g => g?.status !== 'completed' && g?.status !== 'archived').length;
    }, [goals]);

    const hasFreeSaveAvailable = useMemo(() => {
        if (isPro) return true;
        return activeGoalsCount < FREE_SAVED_GOALS_LIMIT;
    }, [activeGoalsCount, isPro]);

    const saveMessage = useCallback(async (text: string, role: 'user' | 'coach', goalId?: string | null) => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user?.id) return;

            await supabase.from('chat_messages').insert({
                user_id: session.user.id,
                goal_id: goalId || null,
                role,
                content: text
            });
        } catch (err) {
            console.error('Failed to save message:', err);
        }
    }, []);

    const appendMessages = useCallback((newMsgs: IMessage[]) => {
        setMessages(prev => GiftedChat.append(prev, newMsgs));

        // Save coach messages (user messages saved in onSend)
        newMsgs.forEach(msg => {
            if (msg.user._id === 2) { // Coach message
                void saveMessage(msg.text, 'coach', currentGoalId);
            }
        });
    }, [currentGoalId, saveMessage]);

    // Track if chat has been initialized to prevent multiple loads
    const hasInitializedChat = useRef(false);

    const loadChatHistory = useCallback(async () => {
        // Guard: Only load once
        if (hasInitializedChat.current) return;
        hasInitializedChat.current = true;

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user?.id) {
                setMessages([
                    makeCoachMessage('Hi ✨ What goal are you trying to achieve? (Example: "Plan a bridal shower")'),
                    makeCoachMessage('Free includes 5 saved goals 💗'),
                ]);
                return;
            }

            const { data, error } = await supabase
                .from('chat_messages')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(50);

            if (error) {
                console.error('Error loading chat history:', error);
                setMessages([
                    makeCoachMessage('Hi ✨ What goal are you trying to achieve?'),
                    makeCoachMessage('Free includes 5 saved goals 💗'),
                ]);
                return;
            }

            if (data && data.length > 0) {
                const chatMessages: IMessage[] = data.map(msg => ({
                    _id: msg.id,
                    text: msg.content,
                    createdAt: new Date(msg.created_at),
                    user: { _id: msg.role === 'user' ? 1 : 2, name: msg.role === 'user' ? 'You' : 'Coach' }
                }));
                setMessages(chatMessages);
            } else {
                setMessages([
                    makeCoachMessage('Hi ✨ What goal are you trying to achieve?'),
                    makeCoachMessage('Free includes 5 saved goals 💗'),
                ]);
            }
        } catch (err) {
            console.error('Failed to load chat history:', err);
        }
    }, []);

    useEffect(() => {
        loadChatHistory();
    }, [loadChatHistory]);

    // Generates plan preview ALWAYS (even for free users),
    // monetization happens when they try to SAVE beyond the free limit.
    const handleCoachResponse = useCallback(
        async (goal: string) => {
            const trimmed = goal.trim();
            if (!trimmed) return;

            appendMessages([makeCoachMessage(`Love it. I’m creating a plan for “${trimmed}”…`)]);

            try {
                const result = await fetchPlan(trimmed);

                if (result?.plan?.length) {
                    setCurrentPlan(result.plan);
                    setCurrentGoalId(result.goalId ?? null);
                    setShowPreview(true);
                    appendMessages([makeCoachMessage('Done! Here’s your plan preview ✨')]);
                } else {
                    appendMessages([
                        makeCoachMessage('I couldn’t generate a plan this time. Want to try again?'),
                    ]);
                }
            } catch (err) {
                console.error('fetchPlan failed:', err);
                appendMessages([
                    makeCoachMessage('Network hiccup on my side. Please try again in a moment.'),
                ]);
            }
        },
        [appendMessages, fetchPlan]
    );

    const onSend = useCallback(
        (outgoing: IMessage[] = []) => {
            if (isBusy) return;

            appendMessages(outgoing);

            const userGoal = outgoing?.[0]?.text ?? '';
            void saveMessage(userGoal, 'user');
            setIsTyping(true);

            // Small “typing” delay to feel conversational
            setTimeout(() => {
                setIsTyping(false);
                void handleCoachResponse(userGoal);
            }, 700);
        },
        [appendMessages, handleCoachResponse, isBusy]
    );

    const goPro = useCallback(() => {
        router.push('/paywall');
    }, [router]);

    const handleSavePlan = useCallback(async () => {
        // Gate saving:
        // - Pro: always can save
        // - Free: can save only 1 active goal/plan
        if (!hasFreeSaveAvailable) {
            Alert.alert(
                'Unlock Pro to save more',
                'Free includes 1 saved goal. Upgrade to Pro to save unlimited goals and refine your plans anytime.',
                [
                    { text: 'Not now', style: 'cancel' },
                    { text: 'Go Pro', onPress: goPro },
                ]
            );
            return;
        }

        if (!currentGoalId || currentPlan.length === 0) return;

        try {
            await saveTasks(currentGoalId, currentPlan);
            setShowPreview(false);
            Alert.alert('Success', 'Plan added to your Agenda!');
            router.replace('/(tabs)/');
        } catch (err) {
            console.error('saveTasks failed:', err);
            Alert.alert('Error', 'Could not save your plan. Please try again.');
        }
    }, [currentGoalId, currentPlan, goPro, hasFreeSaveAvailable, router, saveTasks]);

    const renderBubble = useCallback(
        (props: BubbleProps<IMessage>) => (
            <Bubble
                {...props}
                wrapperStyle={{
                    left: {
                        backgroundColor: colors.card,
                        borderRadius: 20,
                        borderBottomLeftRadius: 4,
                        padding: 4,
                        ...(Platform.OS === 'android'
                            ? { elevation: 1 }
                            : {
                                shadowColor: '#000',
                                shadowOffset: { width: 0, height: 1 },
                                shadowOpacity: 0.06,
                                shadowRadius: 2,
                            }),
                    },
                    right: {
                        backgroundColor: colors.primary,
                        borderRadius: 20,
                        borderBottomRightRadius: 4,
                        padding: 4,
                    },
                }}
                textStyle={{
                    left: { color: colors.text, fontSize: 16 },
                    right: { color: 'white', fontSize: 16 },
                }}
            />
        ),
        [colors]
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
            <View style={{ flex: 1 }}>
                <GiftedChat
                    messages={messages}
                    onSend={msgs => onSend(msgs)}
                    user={{ _id: 1 }}
                    renderBubble={renderBubble}
                    isTyping={isBusy}
                    disableComposer={isBusy}
                    placeholder={isBusy ? 'Planning…' : 'Type your goal…'}
                    minInputToolbarHeight={60}
                    textInputProps={{
                        editable: !isBusy,
                        style: {
                            color: colors.text,
                            paddingTop: 8,
                            paddingHorizontal: 12,
                        },
                    }}
                    messagesContainerStyle={{
                        backgroundColor: colors.background,
                    }}
                />

                {isPlanning && (
                    <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                )}

                <PlanPreview
                    visible={showPreview}
                    plan={currentPlan}
                    onClose={() => setShowPreview(false)}
                    onSave={handleSavePlan}
                // Optional: if your PlanPreview supports it, pass these to update UI:
                // isPro={isPro}
                // hasFreeSaveAvailable={hasFreeSaveAvailable}
                // onUpgrade={goPro}
                />
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(255,255,255,0.65)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 100,
    },
});
