import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type Language = 'en' | 'fr';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: keyof typeof translations.en) => string;
}

const translations = {
    en: {
        welcomeTitle: "Ready to Slay?",
        welcomeSubtitle: "Your personal AI productivity queen.",
        startBtn: "Let's Go ✨",
        todayFocus: "Let's Slay 💅",
        planReady: "Plan Ready!",
        planAdded: "I've added the tasks to your agenda.",
        upgrade: "Unlock Your Full Power 👑",
        restore: "Restore Purchases",
        availabilityTitle: "When do you work best?",
        availabilitySubtitle: "We won't book you on your off days.",
        save: "Save Schedule",
    },
    fr: {
        welcomeTitle: "Prête à Devenir Reine ?",
        welcomeSubtitle: "Ta coach d'efficacité personnelle.",
        startBtn: "C'est Parti ✨",
        todayFocus: "On assure 💅",
        planReady: "Plan Prêt !",
        planAdded: "J'ai ajouté les tâches à ton agenda.",
        upgrade: "Libère Ton Plein Potentiel 👑",
        restore: "Restaurer les achats",
        availabilityTitle: "Tes moments de génie ?",
        availabilitySubtitle: "On ne touche pas à tes jours off.",
        save: "Enregistrer",
    },
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguageState] = useState<Language>('en');

    useEffect(() => {
        loadLanguage();
    }, []);

    const loadLanguage = async () => {
        const saved = await AsyncStorage.getItem('user-language');
        if (saved) {
            setLanguageState(saved as Language);
        } else {
            // Auto-detect using getLocales()
            const locales = Localization.getLocales();
            const deviceLang = locales[0]?.languageCode ?? 'en';
            setLanguageState(deviceLang === 'fr' ? 'fr' : 'en');
        }
    };

    const setLanguage = useCallback(async (lang: Language) => {
        setLanguageState(lang);
        await AsyncStorage.setItem('user-language', lang);
    }, []);

    const t = useCallback((key: keyof typeof translations.en) => {
        return translations[language][key] || key;
    }, [language]);

    const value = useMemo(() => ({
        language,
        setLanguage,
        t
    }), [language, setLanguage, t]);

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
}

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};
