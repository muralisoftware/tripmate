import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Rect } from 'react-native-svg';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Plus,
  Search,
  MapPin,
  Calendar,
  Compass,
  SlidersHorizontal,
} from 'lucide-react-native';
import { COLORS } from '../../src/constants/colors';
import { getTrips } from '../../src/services/tripService';
import { Trip, TripStatus } from '../../src/types/trip';
import { TripCard } from '../../src/components/trip/TripCard';
import { EmptyState } from '../../src/components/common/EmptyState';

type FilterTab = 'all' | TripStatus;

export default function TripsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadTrips = useCallback(async () => {
    try {
      const data = await getTrips();
      setTrips(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTrips();
    }, [loadTrips])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadTrips();
  };

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      const matchesFilter =
        activeFilter === 'all' ? true : t.status === activeFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        (t.destinations &&
          t.destinations.some((d) => d.toLowerCase().includes(q)));
      return matchesFilter && matchesSearch;
    });
  }, [trips, activeFilter, searchQuery]);

  const filterCounts = useMemo(() => {
    return {
      all: trips.length,
      upcoming: trips.filter((t) => t.status === 'upcoming').length,
      ongoing: trips.filter((t) => t.status === 'ongoing').length,
      completed: trips.filter((t) => t.status === 'completed').length,
    };
  }, [trips]);

  if (loading && !refreshing) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Glassmorphic Common Theme Header with Green-to-White Gradient */}
      <View
        style={[
          styles.glassHeaderCard,
          { marginTop: Math.max(insets.top, 20) + 6 },
        ]}
      >
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
          <Defs>
            <SvgLinearGradient id="tripsGlassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#047857" stopOpacity="0.95" />
              <Stop offset="30%" stopColor="#059669" stopOpacity="0.90" />
              <Stop offset="58%" stopColor="#10B981" stopOpacity="0.80" />
              <Stop offset="82%" stopColor="#D1FAE5" stopOpacity="0.88" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.98" />
            </SvgLinearGradient>
            <SvgLinearGradient id="tripsGloss" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <Stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
            </SvgLinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#tripsGlassGrad)" rx={24} />
          <Rect width="100%" height="45%" fill="url(#tripsGloss)" rx={24} />
        </Svg>

        <View style={styles.glassOrbTopRight} pointerEvents="none" />
        <View style={styles.glassOrbBottomLeft} pointerEvents="none" />

        {/* Header Top Row */}
        <View style={styles.headerTopRow}>
          <View>
            <Text style={styles.screenTitle}>My Journeys</Text>
            <Text style={styles.screenSubtitle}>
              {trips.length} {trips.length === 1 ? 'trip' : 'trips'} planned
            </Text>
          </View>

          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/trip/create')}
            activeOpacity={0.85}
          >
            <Plus color="#047857" size={18} />
            <Text style={styles.addButtonText}>New Trip</Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBox}>
          <Search color={COLORS.primary} size={18} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search trips by name or destination..."
            placeholderTextColor="#64748B"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filter Chips */}
        <View style={styles.filterTabsRow}>
          {(['all', 'ongoing', 'upcoming', 'completed'] as FilterTab[]).map(
            (tab) => {
              const isSelected = activeFilter === tab;
              const count = filterCounts[tab];
              const label =
                tab === 'all'
                  ? 'All'
                  : tab.charAt(0).toUpperCase() + tab.slice(1);

              return (
                <TouchableOpacity
                  key={tab}
                  style={[
                    styles.filterTab,
                    isSelected && styles.filterTabActive,
                  ]}
                  onPress={() => setActiveFilter(tab)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      isSelected && styles.filterTabTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      isSelected && styles.badgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        isSelected && styles.badgeTextActive,
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            }
          )}
        </View>
      </View>

      {/* Trips List */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
          />
        }
      >
        {filteredTrips.length === 0 ? (
          <EmptyState
            icon={<Compass color={COLORS.primary} size={32} />}
            title={
              searchQuery
                ? 'No matching trips found'
                : activeFilter === 'all'
                ? 'No trips created yet'
                : `No ${activeFilter} trips`
            }
            description={
              searchQuery
                ? 'Try searching with a different destination or trip name.'
                : 'Start organizing your itinerary, budget, and packing list by creating a trip.'
            }
            actionTitle={searchQuery ? 'Clear Search' : 'Create a Trip'}
            onAction={() => {
              if (searchQuery) {
                setSearchQuery('');
              } else {
                router.push('/trip/create');
              }
            }}
          />
        ) : (
          filteredTrips.map((trip) => <TripCard key={trip.id} trip={trip} />)
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassHeaderCard: {
    position: 'relative',
    marginHorizontal: 16,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 16,
    marginBottom: 6,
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
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    textShadowColor: 'rgba(4, 120, 87, 0.45)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
  },
  screenSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.92)',
    fontWeight: '500',
    marginTop: 2,
  },
  addButton: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    gap: 6,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  addButtonText: {
    color: '#047857',
    fontWeight: '800',
    fontSize: 13,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    marginBottom: 10,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    marginLeft: 8,
  },
  filterTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    gap: 6,
  },
  filterTabActive: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  filterTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  badgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  badgeTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
    paddingBottom: 104,
  },
});
