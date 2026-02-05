export const Config = {
    // RevenueCat (Public SDK Keys are safe to expose in client code usually, but env is better)
    revenueCat: {
        apiKey: 'goog_DBAFkbDGsWbdgPBZOehsyJgkCvO', // Production Key (Android)
        entitlementId: 'pro_access', // Placeholder
        offeringId: 'default', // Placeholder
        products: {
            monthly: 'smart_agenda_monthly',
            annual: 'smart_agenda_yearly',
        },
    },
    // Supabase
    supabase: {
        url: 'https://lporcxhgthocxxfveris.supabase.co',
        anonKey: 'sb_publishable_Sb2bfQjqRZ_Pl8jRQZEO-Q_v39Z04P0',
    },
    // LLM (Used in Edge Functions ONLY)
    // App
    privacyUrl: 'https://example.com/privacy',
    termsUrl: 'https://example.com/terms',
};
