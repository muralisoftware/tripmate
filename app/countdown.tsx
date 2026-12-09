import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Timer, Plus } from 'lucide-react-native';
import { COLORS } from '../src/constants/colors';
import { Header } from '../src/components/common/Header';
import { TripCountdownCard } from '../src/components/trip/TripCountdownCard';
import { getTrips } from '../src/services/tripService';
import { getPackingItems } from '../src/services/packingService';
import { getItineraries } from '../src/services/itineraryService';
import { getNotes } from '../src/services/noteService';
import { Trip } from '../src/types/trip';
import { Itinerary, PackingItem } from '../src/types/itinerary';
import { TravelNote } from '../src/types/note';
import { calculateTripReadiness } from '../src/utils/countdown';

export default function CountdownScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [loading, setLoading] = useState(true);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [notes, setNotes] = useState<TravelNote[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [t, p, it, n] = await Promise.all([
        getTrips(),
        getPackingItems(),
        getItineraries(),
        getNotes(),
      ]);
      setTrips(t);
      setPackingItems(p);
      setItineraries(it);
      setNotes(n);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const upcomingTrips = trips
    .filter((t) => t.status === 'upcoming')
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const ongoingTrips = trips.filter((t) => t.status === 'ongoing');
  const activeTrips = [...ongoingTrips, ...upcomingTrips];

  const readinessList = activeTrips.map((trip) => ({
    trip,
    readiness: calculateTripReadiness({
      trip,
      packingItems,
      itineraries,
      notes,
    }),
  }));

  const avgReadiness =
    readinessList.length > 0
      ? Math.round(
          readinessList.reduce((s, r) => s + r.readiness.overallPercent, 0) /
            readinessList.length
        )
      : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Header
        title="Trip Countdown"
        subtitle="Upcoming departures & prep readiness"
        onBack={() => router.back()}
      />

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            isTablet && styles.tabletConstrain,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {readinessList.length > 0 ? (
            <>
              <View style={styles.summaryBanner}>
                <View style={styles.summaryIconBox}>
                  <Timer color={COLORS.white} size={20} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryTitle}>
                    {upcomingTrips.length} Upcoming · {ongoingTrips.length} Ongoing
                  </Text>
                  <Text style={styles.summarySub}>
                    Average preparation readiness: {avgReadiness}%
                  </Text>
                </View>
              </View>

              {readinessList.map(({ trip, readiness }) => (
                <TripCountdownCard
                  key={trip.id}
                  trip={trip}
                  readiness={readiness}
                />
              ))}
            </>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Timer color={COLORS.primary} size={32} />
              </View>
              <Text style={styles.emptyTitle}>No Upcoming Trips</Text>
              <Text style={styles.emptyDesc}>
                Plan a trip to start your live countdown and track packing, itinerary, and notes readiness.
              </Text>
              <TouchableOpacity
                style={styles.planBtn}
                onPress={() => router.push('/trip/create')}
                activeOpacity={0.85}
              >
                <Plus color={COLORS.white} size={16} />
                <Text style={styles.planBtnText}>Plan New Trip</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  tabletConstrain: {
    maxWidth: 700,
    width: '100%',
    alignSelf: 'center',
  },
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  summarySub: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 20,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: COLORS.secondaryText,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  planBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  planBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
});
