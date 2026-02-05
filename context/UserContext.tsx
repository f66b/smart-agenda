import { supabase } from '@/lib/supabase';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import Purchases, { CustomerInfo, PurchasesPackage } from 'react-native-purchases';
import { Config } from '../constants/Config';

interface UserContextType {
    isPro: boolean;
    hasOnboarded: boolean | null; // null = loading
    customerInfo: CustomerInfo | null;
    currentOffering: PurchasesPackage[] | null;
    restorePermissions: () => Promise<CustomerInfo>;
    purchasePackage: (pack: PurchasesPackage) => Promise<void>;
    isLoading: boolean;
    isInitialized: boolean;
    checkProfile: () => Promise<void>;
    checkEntitlement: () => Promise<void>;
    completeOnboarding: (name: string) => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

import { getIsProEntitled } from '@/src/services/revenuecat';

export function UserProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<any | null>(null);
    const [isPro, setIsPro] = useState(false);
    const [hasOnboarded, setHasOnboarded] = useState<boolean | null>(null);
    const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
    const [currentOffering, setCurrentOffering] = useState<PurchasesPackage[] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isInitialized, setIsInitialized] = useState(false);
    const hasInitializedRef = useRef(false);
    const isCompletingOnboardingRef = useRef(false);

    useEffect(() => {
        // Init RevenueCat
        const initRC = async () => {
            await initRevenueCat();
            const entitled = await getIsProEntitled();
            setIsPro(entitled);
        };
        initRC();

        // Subscribe to Auth Changes - this handles BOTH initial state AND subsequent changes
        const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
            console.log(`[UserContext] Auth change: ${event}, user: ${session?.user?.id}`);
            setUser(session?.user ?? null);

            if (session?.user) {
                // Skip profile check if we're in the middle of completing onboarding
                // This prevents race condition where auth callback overrides optimistic update
                if (!isCompletingOnboardingRef.current) {
                    await checkProfileForUser(session.user.id);
                }
            } else {
                console.log('[UserContext] No user, setting hasOnboarded = false');
                setHasOnboarded(false);
            }

            // Mark as initialized only once using ref (avoids stale closure)
            if (!hasInitializedRef.current) {
                console.log('[UserContext] Initializing...');
                hasInitializedRef.current = true;
                setIsInitialized(true);
                setIsLoading(false);
            }
        });

        return () => {
            authListener.subscription.unsubscribe();
        };
    }, []);

    const checkProfileForUser = async (userId: string) => {
        try {
            const { data } = await supabase
                .from('profiles')
                .select('full_name')
                .eq('id', userId)
                .single();

            if (data?.full_name) {
                console.log('[UserContext] Profile found, setting hasOnboarded = true');
                setHasOnboarded(true);
            } else {
                console.log('[UserContext] Profile missing/empty, setting hasOnboarded = false');
                setHasOnboarded(false);
            }
        } catch (e) {
            console.log('[UserContext] Error checking profile:', e);
            setHasOnboarded(false);
        }
    };

    const checkProfile = useCallback(async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                await checkProfileForUser(session.user.id);
            } else {
                setHasOnboarded(false);
            }
        } catch (e) {
            console.log('Error checking profile:', e);
            setHasOnboarded(false);
        }
    }, []);

    const initRevenueCat = async () => {
        try {
            if (Platform.OS === 'android') {
                await Purchases.configure({ apiKey: Config.revenueCat.apiKey });
            } else {
                await Purchases.configure({ apiKey: Config.revenueCat.apiKey });
            }

            const info = await Purchases.getCustomerInfo();
            setCustomerInfo(info);
            if (info.entitlements.active[Config.revenueCat.entitlementId]) {
                setIsPro(true);
            }

            try {
                const offerings = await Purchases.getOfferings();
                if (offerings.current && offerings.current.availablePackages.length !== 0) {
                    setCurrentOffering(offerings.current.availablePackages);
                }
            } catch (e) {
                console.log('Error fetching offerings:', e);
            }
        } catch (e) {
            console.log('Error initializing RevenueCat:', e);
        }
        // Note: isLoading is set to false by the auth callback to ensure
        // we wait for both auth AND RevenueCat before considering init complete.
        // The auth callback sets isInitialized + isLoading together.
    };


    const restorePermissions = useCallback(async () => {
        try {
            const info = await Purchases.restorePurchases();
            setCustomerInfo(info);
            if (info.entitlements.active[Config.revenueCat.entitlementId]) {
                setIsPro(true);
            } else {
                setIsPro(false);
            }
            return info;
        } catch (e) {
            throw e;
        }
    }, []);

    const checkEntitlement = useCallback(async () => {
        try {
            const info = await Purchases.getCustomerInfo();
            setCustomerInfo(info);
            if (info.entitlements.active[Config.revenueCat.entitlementId]) {
                setIsPro(true);
            } else {
                setIsPro(false);
            }
        } catch (e) {
            console.error("Error refreshing entitlement", e);
        }
    }, []);

    const purchasePackage = useCallback(async (pack: PurchasesPackage) => {
        try {
            const { customerInfo } = await Purchases.purchasePackage(pack);
            setCustomerInfo(customerInfo);
            // Check entitlements using the helper
            if (customerInfo.entitlements.active[Config.revenueCat.entitlementId]) {
                setIsPro(true);
            }
        } catch (e: any) {
            if (!e.userCancelled) {
                throw e;
            }
        }
    }, []);

    const completeOnboarding = useCallback(async (name: string) => {
        console.log('[UserContext] completeOnboarding called with:', name);

        // Mark that we're completing onboarding to prevent auth callback race condition
        isCompletingOnboardingRef.current = true;

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) throw new Error("No session");

            // Optimistic update
            console.log('[UserContext] Setting hasOnboarded = true (optimistic)');
            setHasOnboarded(true);

            const { error } = await supabase
                .from('profiles')
                .upsert({
                    id: session.user.id,
                    full_name: name,
                    // language is handled by LanguageContext, typically we might want to save it here too if passed
                });

            if (error) {
                console.error('[UserContext] Profile upsert failed:', error);
                setHasOnboarded(false); // Revert on error
                throw error;
            }

            console.log('[UserContext] Profile upsert successful');
            // Do NOT call checkProfile() here to avoid race conditions/read-after-write lag.
            // We already know the state is true.
        } catch (e) {
            console.error("[UserContext] Onboarding failed:", e);
            isCompletingOnboardingRef.current = false;
            throw e;
        } finally {
            // Clear the flag after a delay to ensure navigation is complete
            // This allows auth callbacks to resume normal operation
            setTimeout(() => {
                isCompletingOnboardingRef.current = false;
            }, 2000);
        }
    }, []);

    const value = React.useMemo(() => ({
        isPro,
        hasOnboarded,
        isInitialized,
        customerInfo,
        currentOffering,
        restorePermissions,
        purchasePackage,
        isLoading,
        checkProfile,
        checkEntitlement,
        completeOnboarding
    }), [isPro, hasOnboarded, isInitialized, customerInfo, currentOffering, restorePermissions, purchasePackage, isLoading, checkProfile, checkEntitlement, completeOnboarding]);

    return (
        <UserContext.Provider value={value}>
            {children}
        </UserContext.Provider>
    );
}

export const useUser = () => {
    const context = useContext(UserContext);
    if (!context) {
        throw new Error('useUser must be used within a UserProvider');
    }
    return context;
};
