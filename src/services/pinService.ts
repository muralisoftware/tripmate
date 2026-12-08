import { getData, saveData, removeData, STORAGE_KEYS } from './storage';

interface PinLockConfig {
  enabled: boolean;
  pin: string;
  updatedAt: string;
}

/**
 * Checks whether 4-digit PIN lock is currently enabled.
 */
export async function isPinEnabled(): Promise<boolean> {
  const config = await getData<PinLockConfig | null>(STORAGE_KEYS.PIN_LOCK, null);
  return Boolean(config?.enabled && config?.pin?.length === 4);
}

/**
 * Saves a 4-digit PIN and enables app lock.
 */
export async function setAppPin(pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error('PIN must be exactly 4 digits');
  }
  const config: PinLockConfig = {
    enabled: true,
    pin,
    updatedAt: new Date().toISOString(),
  };
  await saveData(STORAGE_KEYS.PIN_LOCK, config);
}

/**
 * Verifies an entered 4-digit PIN against the stored PIN.
 */
export async function verifyAppPin(pin: string): Promise<boolean> {
  const config = await getData<PinLockConfig | null>(STORAGE_KEYS.PIN_LOCK, null);
  if (!config?.enabled || !config?.pin) return false;
  return config.pin === pin;
}

/**
 * Disables and removes the stored PIN lock.
 */
export async function disableAppPin(): Promise<void> {
  await removeData(STORAGE_KEYS.PIN_LOCK);
}
