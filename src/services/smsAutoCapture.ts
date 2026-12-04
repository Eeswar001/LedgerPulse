import { PermissionsAndroid, Platform } from 'react-native';
import { Tier } from '../types/ledger';
import { backendClient } from './backendClient';
import { parseIndianBankSms } from '../utils/smsParser';

export interface SmsPermissionStatus {
  supported: boolean;
  granted: boolean;
  reason: string;
}

/**
 * Requests Android READ_SMS permission for background bank/UPI alert capture.
 * Note: Background SMS listening requires a custom Android Development Build
 * (`npx expo run:android` or `eas build --profile development`), not Expo Go.
 */
export const requestAndroidSmsPermission = async (): Promise<SmsPermissionStatus> => {
  if (Platform.OS !== 'android') {
    return {
      supported: false,
      granted: false,
      reason: 'Background SMS capture is only supported on Android (iOS blocks SMS access).',
    };
  }

  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      {
        title: 'LedgerPulse Auto-Capture SMS Permission',
        message:
          'Allow LedgerPulse to read bank & UPI transaction SMS alerts automatically.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      }
    );
    const isGranted = granted === PermissionsAndroid.RESULTS.GRANTED;
    return {
      supported: true,
      granted: isGranted,
      reason: isGranted
        ? 'Android READ_SMS permission granted. Ready for Dev Build listener.'
        : 'READ_SMS permission denied.',
    };
  } catch {
    return {
      supported: false,
      granted: false,
      reason: 'Could not request Android SMS permission in this runtime.',
    };
  }
};

export const ingestRawSmsPayload = async (rawSms: string, tier: Tier) => {
  const remote = await backendClient.ingestSms(rawSms, tier, false);
  if (remote?.parsed && remote.parsed.amount > 0) {
    return remote.parsed;
  }
  const local = parseIndianBankSms(rawSms);
  return local
    ? {
        amount: local.amount,
        type: local.type,
        merchant: local.merchant,
        payment_method: local.paymentMethod,
      }
    : null;
};
