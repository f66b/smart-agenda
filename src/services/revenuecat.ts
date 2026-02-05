import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PurchasesPackage } from 'react-native-purchases';

// Production Keys
const API_KEYS = {
  ios: 'appl_REPLACE_WITH_IOS_KEY', // Placeholder
  android: 'goog_DBAFkbDGsWbdgPBZOehsyJgkCvO'
};

export const initRevenueCat = async () => {
  Purchases.setLogLevel(LOG_LEVEL.VERBOSE);

  if (Platform.OS === 'android') {
    await Purchases.configure({ apiKey: API_KEYS.android });
  } else if (Platform.OS === 'ios') {
      // Fallback or placeholder if testing on iOS without key
      // await Purchases.configure({ apiKey: API_KEYS.ios });
      console.warn("iOS RevenueCat Key not set yet.");
  }
};

export const getOfferings = async () => {
  try {
    const offerings = await Purchases.getOfferings();
    if (offerings.current !== null) {
      return offerings.current;
    }
    return null;
  } catch (e) {
    console.error("Error fetching offerings", e);
    return null;
  }
};

export const purchasePackage = async (pack: PurchasesPackage) => {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pack);
    return customerInfo;
  } catch (e: any) {
    if (!e.userCancelled) {
      console.error("Purchase error", e);
    }
    throw e;
  }
};

export const restorePurchases = async () => {
    try {
        const customerInfo = await Purchases.restorePurchases();
        return customerInfo;
    } catch (e) {
         console.error("Restore error", e);
         throw e;
    }
};

export const getIsProEntitled = async () => {
    try {
        const customerInfo = await Purchases.getCustomerInfo();
        if (typeof customerInfo.entitlements.active['pro_access'] !== "undefined") {
             return true;
        }
        return false;
    } catch (e) {
        console.error("Error checking entitlement", e);
        return false;
    }
}
