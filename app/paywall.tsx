import { useUser } from '@/context/UserContext';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PurchasesPackage } from 'react-native-purchases';
import { Colors } from '../constants/Colors'; // Ensure this matches your project structure

export default function PaywallScreen() {
    const router = useRouter();
    const { currentOffering, purchasePackage, restorePermissions, isPro, isLoading } = useUser();
    const [isPurchasing, setIsPurchasing] = useState(false);

    const handlePurchase = async (pack: PurchasesPackage) => {
        setIsPurchasing(true);
        try {
            await purchasePackage(pack);
            router.back();
        } catch (e: any) {
            if (!e.userCancelled) {
                Alert.alert("Purchase Failed", e.message);
            }
        } finally {
            setIsPurchasing(false);
        }
    };

    const handleRestore = async () => {
        setIsPurchasing(true);
        try {
            const info = await restorePermissions();
            Alert.alert("Success", "Purchases restored!");
            // Check entitlement using the new logic if needed, or rely on context update
            if (isPro) router.back();
        } catch (e: any) {
            Alert.alert("Restore Failed", e.message);
        } finally {
            setIsPurchasing(false);
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
                <Text style={styles.closeText}>Not right now</Text>
            </TouchableOpacity>

            <View style={styles.header}>
                <Image source={{ uri: 'https://placeimg.com/200/200/nature' }} style={styles.image} />
                <Text style={styles.title}>Invest in Your Dream Life</Text>
                <Text style={styles.subtitle}>Your goals aren't just tasks. They are steps toward the woman you are becoming.</Text>
            </View>

            <View style={styles.features}>
                <FeatureRow text="Plan every dream, big or small." />
                <FeatureRow text="Personalized strategy, not just tasks." />
                <FeatureRow text="Smart fit for your busy schedule." />
                <FeatureRow text="Support independent female creators." />
            </View>

            {isLoading ? (
                <ActivityIndicator size="large" color={Colors.light.primary} />
            ) : (
                <View style={styles.packages}>
                    {currentOffering?.map((pack) => (
                        <TouchableOpacity
                            key={pack.identifier}
                            style={styles.packageCard}
                            onPress={() => handlePurchase(pack)}
                            disabled={isPurchasing}
                        >
                            <View>
                                <Text style={styles.packageTitle}>{pack.product.title}</Text>
                                <Text style={styles.packageDesc}>{pack.product.description}</Text>
                            </View>
                            <Text style={styles.packagePrice}>{pack.product.priceString}</Text>
                        </TouchableOpacity>
                    ))}
                    {(!currentOffering || currentOffering.length === 0) && (
                        <Text style={{ textAlign: 'center', color: '#666' }}>No packages available (Check connection/config)</Text>
                    )}
                </View>
            )}

            <TouchableOpacity onPress={handleRestore} style={styles.restoreButton}>
                <Text style={styles.restoreText}>Restore Purchases</Text>
            </TouchableOpacity>

            <Text style={styles.legal}>
                Terms of Service • Privacy Policy
            </Text>
        </ScrollView>
    );
}

const FeatureRow = ({ text }: { text: string }) => (
    <View style={styles.featureRow}>
        <Text style={styles.featureIcon}>✨</Text>
        <Text style={styles.featureText}>{text}</Text>
    </View>
);

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        backgroundColor: '#fff',
        padding: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    closeButton: {
        position: 'absolute',
        top: 60,
        right: 20,
        zIndex: 10,
        padding: 10,
    },
    closeText: {
        fontSize: 14,
        color: '#999',
        fontWeight: '600',
    },
    header: {
        alignItems: 'center',
        marginBottom: 32,
        marginTop: 60,
    },
    image: {
        width: 100,
        height: 100,
        marginBottom: 24,
        borderRadius: 20,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 12,
        color: '#333',
    },
    subtitle: {
        fontSize: 16,
        textAlign: 'center',
        color: '#666',
        lineHeight: 24,
    },
    features: {
        width: '100%',
        marginBottom: 32,
    },
    featureRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    featureIcon: {
        fontSize: 20,
        marginRight: 12,
    },
    featureText: {
        fontSize: 16,
        color: '#444',
    },
    packages: {
        width: '100%',
        gap: 12,
    },
    packageCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        backgroundColor: '#f8f9fa',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#eee',
    },
    packageTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
    packageDesc: {
        fontSize: 12,
        color: '#888',
        marginTop: 4,
    },
    packagePrice: {
        fontSize: 18,
        fontWeight: 'bold',
        color: Colors.light.primary,
    },
    restoreButton: {
        marginTop: 24,
        padding: 12,
    },
    restoreText: {
        color: '#888',
        fontSize: 14,
        textDecorationLine: 'underline',
    },
    legal: {
        marginTop: 'auto',
        color: '#aaa',
        fontSize: 12,
    }
});
