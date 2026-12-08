import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Image,
  useWindowDimensions,
  Vibration,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react-native';
import { COLORS } from '../../constants/colors';
import { setAppPin, verifyAppPin, disableAppPin } from '../../services/pinService';

export type PinLockMode = 'unlock' | 'setup' | 'change' | 'disable';

interface PinLockScreenProps {
  visible: boolean;
  mode: PinLockMode;
  onSuccess: () => void;
  onCancel?: () => void;
}

type Step = 'verify_current' | 'enter_new' | 'confirm_new';

const PIN_LENGTH = 4;
const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'back'],
];

export function PinLockScreen({
  visible,
  mode,
  onSuccess,
  onCancel,
}: PinLockScreenProps) {
  const { width, height } = useWindowDimensions();
  const isCompact = height < 680 || width < 360;

  const [step, setStep] = useState<Step>('enter_new');
  const [pin, setPin] = useState('');
  const [draftPin, setDraftPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setPin('');
    setDraftPin('');
    setErrorMsg('');
    if (mode === 'unlock' || mode === 'change' || mode === 'disable') {
      setStep('verify_current');
    } else {
      setStep('enter_new');
    }
  }, [visible, mode]);

  const triggerShake = (message: string) => {
    setErrorMsg(message);
    if (Platform.OS !== 'web') {
      Vibration.vibrate(120);
    }
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 55, useNativeDriver: true }),
    ]).start(() => {
      setPin('');
    });
  };

  const handleCompletePin = async (entered: string) => {
    if (mode === 'unlock') {
      const ok = await verifyAppPin(entered);
      if (ok) {
        setPin('');
        onSuccess();
      } else {
        triggerShake('Incorrect PIN. Please try again.');
      }
      return;
    }

    if (mode === 'disable') {
      const ok = await verifyAppPin(entered);
      if (ok) {
        await disableAppPin();
        setPin('');
        onSuccess();
      } else {
        triggerShake('Incorrect PIN.');
      }
      return;
    }

    if (mode === 'change' && step === 'verify_current') {
      const ok = await verifyAppPin(entered);
      if (ok) {
        setPin('');
        setErrorMsg('');
        setStep('enter_new');
      } else {
        triggerShake('Current PIN is incorrect.');
      }
      return;
    }

    if (step === 'enter_new') {
      setDraftPin(entered);
      setPin('');
      setErrorMsg('');
      setStep('confirm_new');
      return;
    }

    if (step === 'confirm_new') {
      if (entered === draftPin) {
        await setAppPin(entered);
        setPin('');
        setDraftPin('');
        onSuccess();
      } else {
        setDraftPin('');
        setStep('enter_new');
        triggerShake('PINs did not match. Start again.');
      }
    }
  };

  const handleDigitPress = (digit: string) => {
    if (pin.length >= PIN_LENGTH) return;
    if (errorMsg) setErrorMsg('');
    const next = pin + digit;
    setPin(next);
    if (next.length === PIN_LENGTH) {
      setTimeout(() => {
        handleCompletePin(next);
      }, 100);
    }
  };

  const handleBackspace = () => {
    if (pin.length === 0) return;
    setPin(pin.slice(0, -1));
  };

  const getHeaderCopy = () => {
    if (mode === 'unlock') {
      return {
        title: 'TripMate Locked',
        subtitle: 'Enter your 4-digit PIN to unlock',
      };
    }
    if (mode === 'disable') {
      return {
        title: 'Disable PIN Lock',
        subtitle: 'Enter your current 4-digit PIN',
      };
    }
    if (mode === 'change') {
      if (step === 'verify_current') {
        return {
          title: 'Change PIN',
          subtitle: 'Enter your current 4-digit PIN',
        };
      }
      if (step === 'enter_new') {
        return {
          title: 'New PIN',
          subtitle: 'Choose a new 4-digit PIN',
        };
      }
      return {
        title: 'Confirm New PIN',
        subtitle: 'Re-enter your new 4-digit PIN',
      };
    }
    // setup
    if (step === 'enter_new') {
      return {
        title: 'Set App PIN',
        subtitle: 'Create a 4-digit PIN to protect your trips',
      };
    }
    return {
      title: 'Confirm PIN',
      subtitle: 'Re-enter your 4-digit PIN',
    };
  };

  const { title, subtitle } = getHeaderCopy();
  const keySize = isCompact ? 62 : 72;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={() => {
        if (mode !== 'unlock' && onCancel) {
          onCancel();
        }
      }}
    >
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.container}>
          {/* Top bar */}
          <View style={styles.topBar}>
            {mode !== 'unlock' && onCancel ? (
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onCancel}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <X color={COLORS.secondaryText} size={22} />
              </TouchableOpacity>
            ) : (
              <View style={styles.securityBadge}>
                <ShieldCheck color={COLORS.primary} size={14} />
                <Text style={styles.securityBadgeText}>Private Vault</Text>
              </View>
            )}
          </View>

          {/* Header & Dots */}
          <View style={styles.headerBlock}>
            <View style={[styles.logoRing, isCompact && styles.logoRingCompact]}>
              <Image
                source={require('../../../assets/images/app-logo.png')}
                style={[styles.logoImage, isCompact && styles.logoImageCompact]}
                resizeMode="cover"
              />
              <View style={styles.lockPill}>
                <Lock color={COLORS.white} size={11} />
              </View>
            </View>

            <Text style={[styles.title, isCompact && styles.titleCompact]}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>

            <Animated.View
              style={[
                styles.dotsRow,
                { transform: [{ translateX: shakeAnim }] },
              ]}
            >
              {Array.from({ length: PIN_LENGTH }).map((_, index) => {
                const filled = index < pin.length;
                return (
                  <View
                    key={index}
                    style={[
                      styles.dot,
                      filled && styles.dotFilled,
                      Boolean(errorMsg) && styles.dotError,
                    ]}
                  />
                );
              })}
            </Animated.View>

            <View style={styles.errorSlot}>
              {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
            </View>
          </View>

          {/* Numeric Keypad */}
          <View style={[styles.keypad, isCompact && styles.keypadCompact]}>
            {KEYPAD_ROWS.map((row, rowIdx) => (
              <View key={rowIdx} style={styles.keypadRow}>
                {row.map((item, colIdx) => {
                  if (item === '') {
                    return (
                      <View
                        key={`empty-${colIdx}`}
                        style={{ width: keySize, height: keySize }}
                      />
                    );
                  }

                  if (item === 'back') {
                    return (
                      <TouchableOpacity
                        key="back"
                        style={[
                          styles.keyButton,
                          styles.keyActionButton,
                          { width: keySize, height: keySize, borderRadius: keySize / 2 },
                        ]}
                        onPress={handleBackspace}
                        activeOpacity={0.65}
                      >
                        <Delete color={COLORS.text} size={24} />
                      </TouchableOpacity>
                    );
                  }

                  return (
                    <TouchableOpacity
                      key={item}
                      style={[
                        styles.keyButton,
                        { width: keySize, height: keySize, borderRadius: keySize / 2 },
                      ]}
                      onPress={() => handleDigitPress(item)}
                      activeOpacity={0.65}
                    >
                      <Text style={styles.keyText}>{item}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F9F6',
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 20,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingTop: 4,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'center',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  securityBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  headerBlock: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: 2,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  logoRingCompact: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: 12,
  },
  logoImage: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  logoImageCompact: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  lockPill: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
  },
  titleCompact: {
    fontSize: 21,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.secondaryText,
    textAlign: 'center',
    marginBottom: 24,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 18,
    marginBottom: 12,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: 'transparent',
  },
  dotFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  dotError: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.danger,
  },
  errorSlot: {
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.danger,
  },
  keypad: {
    gap: 14,
    alignItems: 'center',
    paddingBottom: 12,
  },
  keypadCompact: {
    gap: 10,
    paddingBottom: 4,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 24,
    justifyContent: 'center',
  },
  keyButton: {
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.14)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  keyActionButton: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  keyText: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
  },
});
