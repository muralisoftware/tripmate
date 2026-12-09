import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  Platform,
  Image,
  Modal,
  ActivityIndicator,
  Linking,
} from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Rect } from 'react-native-svg';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  UserRound,
  Settings,
  Download,
  Upload,
  Trash2,
  Bell,
  ShieldCheck,
  Lock,
  KeyRound,
  FolderLock,
  PiggyBank,
  FileText,
  ExternalLink,
  ChevronRight,
  Plane,
  MapPin,
  Calendar,
  Wallet,
  Eye,
} from 'lucide-react-native';
import { COLORS } from '../../src/constants/colors';
import { PRIVACY_POLICY_URL, TERMS_URL } from '../../src/constants/config';
import { getTrips } from '../../src/services/tripService';
import { getExpenses } from '../../src/services/expenseService';
import {
  exportAllData,
  importAllData,
  clearAllAppData,
} from '../../src/services/storage';
import { sendInstantTestNotification } from '../../src/services/notificationService';
import { isPinEnabled } from '../../src/services/pinService';
import { PinLockScreen, PinLockMode } from '../../src/components/common/PinLockScreen';
import { Trip } from '../../src/types/trip';
import { calculateDurationDays } from '../../src/utils/date';
import { formatCurrency } from '../../src/utils/currency';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [showSplashPreview, setShowSplashPreview] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<PinLockMode>('setup');

  const loadProfileData = useCallback(async () => {
    try {
      const [tripsData, expensesData, hasPin] = await Promise.all([
        getTrips(),
        getExpenses(),
        isPinEnabled(),
      ]);
      setTrips(tripsData);
      setPinEnabled(hasPin);
      const spent = expensesData.reduce(
        (sum, e) => sum + (Number(e.amount) || 0),
        0
      );
      setTotalSpent(spent);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [loadProfileData])
  );

  const totalDays = trips.reduce(
    (sum, t) => sum + calculateDurationDays(t.startDate, t.endDate),
    0
  );

  // Unique destinations visited or planned
  const uniqueDestinations = new Set(
    trips.flatMap((t) => [t.destination, ...(t.destinations || [])])
  ).size;

  const handleExportBackup = async () => {
    try {
      const data = await exportAllData();
      const jsonString = JSON.stringify(data, null, 2);

      if (Platform.OS === 'web') {
        // Web download
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `tripmate_backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        Alert.alert('Backup Exported', 'Backup file downloaded successfully.');
      } else {
        await Share.share({
          message: jsonString,
          title: 'TripMate Backup JSON',
        });
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to export backup.');
    }
  };

  const handleClearData = () => {
    Alert.alert(
      'Reset All Data',
      'Are you sure you want to delete ALL trips, expenses, itineraries, and checklists? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            await clearAllAppData();
            await loadProfileData();
            Alert.alert('Data Cleared', 'All local data has been reset.');
          },
        },
      ]
    );
  };

  const handleTestNotification = async () => {
    await sendInstantTestNotification();
    Alert.alert(
      'Notification Triggered',
      'A local notification has been dispatched to your device status bar.'
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 20) + 12 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Glassmorphic Common Theme Header with Green-to-White Gradient */}
      <View style={styles.glassHeaderCard}>
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
          <Defs>
            <SvgLinearGradient id="profileGlassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#047857" stopOpacity="0.95" />
              <Stop offset="30%" stopColor="#059669" stopOpacity="0.90" />
              <Stop offset="58%" stopColor="#10B981" stopOpacity="0.80" />
              <Stop offset="82%" stopColor="#D1FAE5" stopOpacity="0.88" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.98" />
            </SvgLinearGradient>
            <SvgLinearGradient id="profileGloss" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <Stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
            </SvgLinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#profileGlassGrad)" rx={24} />
          <Rect width="100%" height="45%" fill="url(#profileGloss)" rx={24} />
        </Svg>

        <View style={styles.glassOrbTopRight} pointerEvents="none" />
        <View style={styles.glassOrbBottomLeft} pointerEvents="none" />

        <View style={styles.profileHeaderContent}>
          <View style={styles.avatarCircle}>
            <Image
              source={require('../../assets/images/app-logo.png')}
              style={{ width: 72, height: 72, borderRadius: 36, overflow: 'hidden' }}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.userName}>Travel Explorer</Text>
          <View style={styles.bioBadge}>
            <Text style={styles.userBio}>Offline-First Wanderer · TripMate</Text>
          </View>
        </View>
      </View>

      {/* Travel Stats Grid */}
      <View style={styles.statsCard}>
        <Text style={styles.cardTitle}>Travel Passport</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Plane color={COLORS.primary} size={22} />
            <Text style={styles.statVal}>{trips.length}</Text>
            <Text style={styles.statName}>Total Trips</Text>
          </View>

          <View style={styles.statBox}>
            <MapPin color="#0284C7" size={22} />
            <Text style={styles.statVal}>{uniqueDestinations}</Text>
            <Text style={styles.statName}>Places</Text>
          </View>

          <View style={styles.statBox}>
            <Calendar color="#7C3AED" size={22} />
            <Text style={styles.statVal}>{totalDays}</Text>
            <Text style={styles.statName}>Days Planned</Text>
          </View>

          <View style={styles.statBox}>
            <Wallet color="#D97706" size={22} />
            <Text style={styles.statValSmall} numberOfLines={1}>
              {formatCurrency(totalSpent)}
            </Text>
            <Text style={styles.statName}>Spent</Text>
          </View>
        </View>
      </View>

      {/* Settings & Preferences */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionLabel}>Preferences</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/settings')}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#E6F5EC' }]}>
            <Settings color={COLORS.primary} size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>App Settings</Text>
            <Text style={styles.menuSub}>Currencies, notifications & defaults</Text>
          </View>
          <ChevronRight color={COLORS.secondaryText} size={18} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/savings-goals')}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#FEF3C7' }]}>
            <PiggyBank color="#D97706" size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>Travel Savings Goals</Text>
            <Text style={styles.menuSub}>Set targets & track trip savings</Text>
          </View>
          <ChevronRight color={COLORS.secondaryText} size={18} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => setShowSplashPreview(true)}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#E6F5EC' }]}>
            <Eye color={COLORS.primary} size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>Preview App Splash Screen</Text>
            <Text style={styles.menuSub}>Test splash animation & logo</Text>
          </View>
          <ChevronRight color={COLORS.secondaryText} size={18} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={handleTestNotification}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#EDE9FE' }]}>
            <Bell color="#7C3AED" size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>Test Notification</Text>
            <Text style={styles.menuSub}>Trigger local push reminder</Text>
          </View>
          <ChevronRight color={COLORS.secondaryText} size={18} />
        </TouchableOpacity>
      </View>

      {/* Security & Privacy */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionLabel}>Security & Privacy</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push('/document-locker')}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#E0F2FE' }]}>
            <FolderLock color="#0284C7" size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>Document Locker</Text>
            <Text style={styles.menuSub}>Offline tickets, hotels & IDs vault</Text>
          </View>
          <ChevronRight color={COLORS.secondaryText} size={18} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => {
            setPinModalMode(pinEnabled ? 'disable' : 'setup');
            setPinModalVisible(true);
          }}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#DCFCE7' }]}>
            <Lock color="#059669" size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>App PIN Lock</Text>
            <Text style={styles.menuSub}>
              {pinEnabled
                ? '4-digit PIN protection is active'
                : 'Protect your trips & expenses with a PIN'}
            </Text>
          </View>
          <View
            style={[
              styles.pinStatusPill,
              pinEnabled ? styles.pinStatusActive : styles.pinStatusOff,
            ]}
          >
            <Text
              style={[
                styles.pinStatusText,
                pinEnabled ? styles.pinStatusTextActive : styles.pinStatusTextOff,
              ]}
            >
              {pinEnabled ? 'ON' : 'OFF'}
            </Text>
          </View>
        </TouchableOpacity>

        {pinEnabled && (
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setPinModalMode('change');
              setPinModalVisible(true);
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#E0F2FE' }]}>
              <KeyRound color="#0284C7" size={20} />
            </View>
            <View style={styles.menuCenter}>
              <Text style={styles.menuTitle}>Change PIN</Text>
              <Text style={styles.menuSub}>Update your 4-digit unlock PIN</Text>
            </View>
            <ChevronRight color={COLORS.secondaryText} size={18} />
          </TouchableOpacity>
        )}
      </View>

      {/* Data Management */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionLabel}>Data & Storage</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={handleExportBackup}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#E0F2FE' }]}>
            <Download color="#0284C7" size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>Backup & Export (JSON)</Text>
            <Text style={styles.menuSub}>Save your trips offline to file</Text>
          </View>
          <ChevronRight color={COLORS.secondaryText} size={18} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={handleClearData}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#FEE2E2' }]}>
            <Trash2 color={COLORS.danger} size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={[styles.menuTitle, { color: COLORS.danger }]}>
              Clear All Data
            </Text>
            <Text style={styles.menuSub}>Reset local AsyncStorage</Text>
          </View>
          <ChevronRight color={COLORS.secondaryText} size={18} />
        </TouchableOpacity>
      </View>

      {/* Legal & About */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionLabel}>Legal &amp; About</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {})}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#DCFCE7' }]}>
            <ShieldCheck color="#059669" size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>Privacy Policy</Text>
            <Text style={styles.menuSub}>How TripMate protects your offline data</Text>
          </View>
          <ExternalLink color={COLORS.secondaryText} size={17} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => Linking.openURL(TERMS_URL).catch(() => {})}
          activeOpacity={0.7}
        >
          <View style={[styles.menuIconBox, { backgroundColor: '#E0F2FE' }]}>
            <FileText color="#0284C7" size={20} />
          </View>
          <View style={styles.menuCenter}>
            <Text style={styles.menuTitle}>Terms &amp; Conditions</Text>
            <Text style={styles.menuSub}>Usage terms &amp; offline backup notes</Text>
          </View>
          <ExternalLink color={COLORS.secondaryText} size={17} />
        </TouchableOpacity>
      </View>

      {/* App Info Footer */}
      <View style={styles.appInfoBox}>
        <ShieldCheck color={COLORS.primary} size={18} />
        <Text style={styles.appInfoText}>
          TripMate v1.0.0 · 100% Offline & Private
        </Text>
      </View>

      {/* Splash Screen Preview Modal */}
      <Modal
        visible={showSplashPreview}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setShowSplashPreview(false)}
      >
        <TouchableOpacity
          style={styles.modalSplashContainer}
          activeOpacity={1}
          onPress={() => setShowSplashPreview(false)}
        >
          <View style={styles.modalSplashContent}>
            <View style={styles.modalLogoHalo}>
              <Image
                source={require('../../assets/images/app-logo.png')}
                style={styles.modalLogoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.modalSplashTitle}>TripMate</Text>
            <Text style={styles.modalSplashTagline}>
              Smart Travel & Group Expense Manager
            </Text>

            <View style={styles.modalLoadingBox}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.modalLoadingText}>TripMate is Ready</Text>
            </View>
          </View>

          <View style={styles.modalSplashFooter}>
            <Text style={styles.modalTapHint}>Tap anywhere to close preview</Text>
            <Text style={styles.modalVersion}>TripMate v1.0.0 · Glossy Green Edition</Text>
          </View>
        </TouchableOpacity>
      </Modal>

      <PinLockScreen
        visible={pinModalVisible}
        mode={pinModalMode}
        onCancel={() => setPinModalVisible(false)}
        onSuccess={() => {
          setPinModalVisible(false);
          if (pinModalMode === 'setup') {
            setPinEnabled(true);
            Alert.alert('PIN Enabled', 'Your 4-digit PIN lock is now active.');
          } else if (pinModalMode === 'disable') {
            setPinEnabled(false);
            Alert.alert('PIN Disabled', 'App PIN lock has been turned off.');
          } else if (pinModalMode === 'change') {
            Alert.alert('PIN Updated', 'Your 4-digit PIN has been changed.');
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 20,
    paddingBottom: 104,
  },
  glassHeaderCard: {
    position: 'relative',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    paddingVertical: 22,
    paddingHorizontal: 20,
    marginBottom: 20,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 6,
  },
  glassOrbTopRight: {
    position: 'absolute',
    top: -35,
    right: -25,
    width: 125,
    height: 125,
    borderRadius: 65,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  glassOrbBottomLeft: {
    position: 'absolute',
    bottom: -45,
    left: -35,
    width: 135,
    height: 135,
    borderRadius: 70,
    backgroundColor: 'rgba(52, 211, 153, 0.18)',
  },
  profileHeaderContent: {
    alignItems: 'center',
  },
  avatarCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
    overflow: 'hidden',
  },
  userName: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    textShadowColor: 'rgba(4, 120, 87, 0.45)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
  },
  bioBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginTop: 6,
  },
  userBio: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  statsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 18,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statVal: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 8,
  },
  statValSmall: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 8,
  },
  statName: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 2,
    fontWeight: '500',
  },
  menuSection: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.secondaryText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
    marginLeft: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuCenter: {
    flex: 1,
    marginLeft: 12,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  menuSub: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  appInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  appInfoText: {
    fontSize: 12,
    color: COLORS.secondaryText,
    fontWeight: '500',
  },
  modalSplashContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  modalSplashContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  modalLogoHalo: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#E6F5EC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    overflow: 'hidden',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
  modalLogoImage: {
    width: 124,
    height: 124,
    borderRadius: 62,
    overflow: 'hidden',
  },
  modalSplashTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  modalSplashTagline: {
    fontSize: 14,
    color: COLORS.secondaryText,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  modalLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 32,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: '#F1FBF5',
    gap: 8,
  },
  modalLoadingText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
  },
  modalSplashFooter: {
    alignItems: 'center',
    gap: 8,
  },
  modalTapHint: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    backgroundColor: '#E6F5EC',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  modalVersion: {
    fontSize: 11,
    color: '#94A3B8',
  },
  pinStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pinStatusActive: {
    backgroundColor: '#DCFCE7',
  },
  pinStatusOff: {
    backgroundColor: '#F1F5F9',
  },
  pinStatusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  pinStatusTextActive: {
    color: '#059669',
  },
  pinStatusTextOff: {
    color: '#64748B',
  },
});
