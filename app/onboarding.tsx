import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import { useLanguage } from '@/context/LanguageContext';
import { useUser } from '@/context/UserContext';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function OnboardingScreen() {
    const router = useRouter();
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme ?? 'light'];
    const { t, setLanguage, language } = useLanguage();
    const { completeOnboarding } = useUser();

    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);

    const handleStart = async () => {
        if (!name.trim()) {
            Alert.alert(language === 'en' ? "Name required" : "Nom requis", language === 'en' ? "Please tell us your name, Queen!" : "Dis-nous ton prénom, Reine !");
            return;
        }

        setLoading(true);
        try {
            // 1. Ensure Auth (Anon)
            const { data: { session }, error: authError } = await supabase.auth.signInAnonymously();
            if (authError) throw authError;

            if (session?.user) {
                // 2. Complete Onboarding (Persist & Update Context)
                // This sets hasOnboarded = true, which triggers root layout to navigate
                await completeOnboarding(name);
            }

            // NOTE: Navigation is handled by _layout.tsx when hasOnboarded changes
            // Do NOT call router.replace here to avoid duplicate navigation

        } catch (e: any) {
            Alert.alert("Error", e.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <View style={styles.content}>

                    <View style={styles.langToggle}>
                        <TouchableOpacity onPress={() => setLanguage('en')} style={{ opacity: language === 'en' ? 1 : 0.5 }}>
                            <Text style={{ fontSize: 24 }}>🇬🇧</Text>
                        </TouchableOpacity>
                        <View style={{ width: 1, height: 20, backgroundColor: colors.text, marginHorizontal: 10 }} />
                        <TouchableOpacity onPress={() => setLanguage('fr')} style={{ opacity: language === 'fr' ? 1 : 0.5 }}>
                            <Text style={{ fontSize: 24 }}>🇫🇷</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.hero}>
                        {/* Placeholder for Hero Image */}
                        <View style={[styles.imagePlaceholder, { backgroundColor: colors.primary }]}>
                            <Text style={{ fontSize: 40 }}>✨</Text>
                        </View>
                    </View>

                    <Text style={[styles.title, { color: colors.primary }]}>{t('welcomeTitle')}</Text>
                    <Text style={[styles.subtitle, { color: colors.text }]}>{t('welcomeSubtitle')}</Text>

                    <View style={styles.inputContainer}>
                        <Text style={[styles.label, { color: colors.text }]}>{language === 'en' ? 'What should we call you?' : 'Comment t\'appelles-tu ?'}</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }]}
                            placeholder={language === 'en' ? "Your Name" : "Ton Prénom"}
                            placeholderTextColor="#999"
                            value={name}
                            onChangeText={setName}
                            autoCapitalize="words"
                        />
                    </View>

                    <TouchableOpacity
                        style={[styles.button, { backgroundColor: colors.primary }]}
                        onPress={handleStart}
                        disabled={loading}
                    >
                        <Text style={styles.buttonText}>{loading ? '...' : t('startBtn')}</Text>
                    </TouchableOpacity>

                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        flex: 1,
        padding: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    langToggle: {
        position: 'absolute',
        top: 20,
        right: 32,
        flexDirection: 'row',
        alignItems: 'center',
    },
    hero: {
        marginBottom: 40,
    },
    imagePlaceholder: {
        width: 120,
        height: 120,
        borderRadius: 60,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
        shadowColor: '#8B5CF6',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    title: {
        fontSize: 36,
        fontWeight: '800',
        textAlign: 'center',
        marginBottom: 8,
        letterSpacing: -1,
    },
    subtitle: {
        fontSize: 18,
        textAlign: 'center',
        opacity: 0.7,
        marginBottom: 48,
        lineHeight: 26,
    },
    inputContainer: {
        width: '100%',
        marginBottom: 32,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
        marginLeft: 4,
    },
    input: {
        width: '100%',
        padding: 16,
        borderRadius: 16,
        fontSize: 18,
        borderWidth: 1,
    },
    button: {
        width: '100%',
        padding: 20,
        borderRadius: 30,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 5,
    },
    buttonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
        letterSpacing: 1,
    },
});
