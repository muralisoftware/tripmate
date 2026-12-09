import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { COLORS } from '../src/constants/colors';
import { DEFAULT_CURRENCY } from '../src/constants/config';
import { Header } from '../src/components/common/Header';
import {
  SmartSplitCalculator,
  SmartSplitSavePayload,
} from '../src/components/expense/SmartSplitCalculator';
import { getTrips } from '../src/services/tripService';
import {
  addGroupExpense,
  getMembersByTrip,
} from '../src/services/groupExpenseService';
import { Trip } from '../src/types/trip';
import { SplitParticipant } from '../src/utils/splitCalculator';
import { getTodayDateString } from '../src/utils/date';

export default function SplitCalculatorScreen() {
  const router = useRouter();
  const { tripId: initialTripId } = useLocalSearchParams<{ tripId?: string }>();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(
    initialTripId || null
  );
  const [tripParticipants, setTripParticipants] = useState<
    SplitParticipant[] | undefined
  >(undefined);

  useEffect(() => {
    getTrips()
      .then((list) => {
        setTrips(list);
      })
      .catch(console.error);
  }, []);

  const loadTripMembers = useCallback(async (tId: string | null) => {
    if (!tId) {
      setTripParticipants(undefined);
      return;
    }
    const members = await getMembersByTrip(tId);
    if (members.length >= 2) {
      setTripParticipants(members.map((m) => ({ id: m.id, name: m.name })));
    } else {
      setTripParticipants(undefined);
    }
  }, []);

  useEffect(() => {
    loadTripMembers(selectedTripId);
  }, [selectedTripId, loadTripMembers]);

  const selectedTrip = trips.find((t) => t.id === selectedTripId);
  const currency = selectedTrip?.currency || DEFAULT_CURRENCY;

  const handleSaveToTrip = async (payload: SmartSplitSavePayload) => {
    if (!selectedTrip) return;
    await addGroupExpense({
      id: `gexp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tripId: selectedTrip.id,
      title: payload.title,
      category: payload.category,
      amount: payload.amount,
      paidByMemberId: payload.paidBy.id,
      paidByMemberName: payload.paidBy.name,
      date: getTodayDateString(),
      splitType: payload.splitType,
      splits: payload.splits,
      splitItems: payload.splitItems,
      createdAt: new Date().toISOString(),
    });
    Alert.alert('Saved to Trip', `Added "${payload.title}" to ${selectedTrip.title}.`, [
      {
        text: 'View Group Expenses',
        onPress: () =>
          router.replace({
            pathname: '/trip/group-expenses',
            params: { tripId: selectedTrip.id },
          }),
      },
      { text: 'OK' },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Header
        title="Smart Split Calculator"
        subtitle="Equal, percentage, custom & itemized"
        onBack={() => router.back()}
      />

      {trips.length > 0 && (
        <View style={styles.tripSelectorBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tripChipsRow}
          >
            <TouchableOpacity
              style={[styles.tripChip, !selectedTripId && styles.tripChipActive]}
              onPress={() => setSelectedTripId(null)}
            >
              <Text
                style={[
                  styles.tripChipText,
                  !selectedTripId && styles.tripChipTextActive,
                ]}
              >
                Quick Calculator
              </Text>
            </TouchableOpacity>
            {trips.map((t) => {
              const active = selectedTripId === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tripChip, active && styles.tripChipActive]}
                  onPress={() => setSelectedTripId(t.id)}
                >
                  <Text
                    style={[
                      styles.tripChipText,
                      active && styles.tripChipTextActive,
                    ]}
                  >
                    {t.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <SmartSplitCalculator
          currency={currency}
          initialParticipants={tripParticipants}
          allowParticipantEdit={!tripParticipants}
          canSaveToTrip={Boolean(selectedTrip && tripParticipants)}
          onSaveToTrip={handleSaveToTrip}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  tripSelectorBar: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 10,
  },
  tripChipsRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tripChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tripChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tripChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  tripChipTextActive: {
    color: COLORS.white,
  },
  body: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
