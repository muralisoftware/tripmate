import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Clock,
  MapPin,
  Calendar,
  CheckCircle2,
  Circle,
  ArrowRight,
} from 'lucide-react-native';
import { COLORS } from '../../constants/colors';
import { Trip } from '../../types/trip';
import { formatDateRange } from '../../utils/date';
import {
  getDetailedCountdown,
  TripReadiness,
} from '../../utils/countdown';

interface TripCountdownCardProps {
  trip: Trip;
  readiness: TripReadiness;
  showTripHeader?: boolean;
}

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export function TripCountdownCard({
  trip,
  readiness,
  showTripHeader = true,
}: TripCountdownCardProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const countdown = getDetailedCountdown(trip.startDate, trip.endDate, now);

  const progressColor =
    readiness.overallPercent >= 80
      ? '#10B981'
      : readiness.overallPercent >= 40
      ? '#F59E0B'
      : '#EF4444';

  const handleStepPress = (
    route: '/trip/packing' | '/trip/itinerary' | '/trip/notes' | '/trip/[id]'
  ) => {
    if (route === '/trip/[id]') {
      router.push({ pathname: '/trip/[id]', params: { id: trip.id } });
    } else {
      router.push({ pathname: route, params: { tripId: trip.id } });
    }
  };

  return (
    <View style={[styles.card, isCompact && styles.cardCompact]}>
      {showTripHeader && (
        <View style={styles.headerRow}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.tripTitle} numberOfLines={1}>
              {trip.title}
            </Text>
            <View style={styles.metaRow}>
              <MapPin color={COLORS.primary} size={13} />
              <Text style={styles.metaText} numberOfLines={1}>
                {trip.destination}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Calendar color={COLORS.secondaryText} size={12} />
              <Text style={styles.dateText}>
                {formatDateRange(trip.startDate, trip.endDate)}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.openTripBtn}
            onPress={() =>
              router.push({ pathname: '/trip/[id]', params: { id: trip.id } })
            }
            activeOpacity={0.8}
          >
            <ArrowRight color={COLORS.primaryDark} size={16} />
          </TouchableOpacity>
        </View>
      )}

      {/* Live Countdown Tiles */}
      {countdown.status === 'upcoming' ? (
        <View style={styles.countdownSection}>
          <View style={styles.countdownTopRow}>
            <View style={styles.countdownBadge}>
              <Clock
                color={countdown.isUrgent ? '#B45309' : COLORS.primaryDark}
                size={13}
              />
              <Text
                style={[
                  styles.countdownBadgeText,
                  countdown.isUrgent && { color: '#B45309' },
                ]}
              >
                {countdown.label}
              </Text>
            </View>
            {countdown.isUrgent && (
              <Text style={styles.urgentTag}>DEPARTING SOON</Text>
            )}
          </View>

          <View style={styles.tilesRow}>
            {[
              { label: 'DAYS', value: String(countdown.days) },
              { label: 'HRS', value: pad2(countdown.hours) },
              { label: 'MIN', value: pad2(countdown.minutes) },
              { label: 'SEC', value: pad2(countdown.seconds) },
            ].map((tile) => (
              <View
                key={tile.label}
                style={[styles.timeTile, isCompact && styles.timeTileCompact]}
              >
                <Text
                  style={[styles.timeValue, isCompact && styles.timeValueCompact]}
                >
                  {tile.value}
                </Text>
                <Text style={styles.timeLabel}>{tile.label}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.statusBanner}>
          <Clock color={COLORS.primaryDark} size={15} />
          <Text style={styles.statusBannerText}>{countdown.label}</Text>
        </View>
      )}

      {/* Preparation Progress */}
      <View style={styles.prepSection}>
        <View style={styles.prepHeader}>
          <Text style={styles.prepTitle}>Preparation Progress</Text>
          <Text style={[styles.prepPercent, { color: progressColor }]}>
            {readiness.overallPercent}% Ready
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${readiness.overallPercent}%`,
                backgroundColor: progressColor,
              },
            ]}
          />
        </View>

        <View style={styles.stepsGrid}>
          {readiness.steps.map((step) => (
            <TouchableOpacity
              key={step.key}
              style={[
                styles.stepChip,
                step.completed && styles.stepChipDone,
              ]}
              onPress={() => handleStepPress(step.route)}
              activeOpacity={0.75}
            >
              {step.completed ? (
                <CheckCircle2 color="#059669" size={14} />
              ) : (
                <Circle color="#94A3B8" size={14} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.stepLabel} numberOfLines={1}>
                  {step.label}
                </Text>
                <Text style={styles.stepDetail} numberOfLines={1}>
                  {step.detail}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  cardCompact: {
    padding: 13,
    borderRadius: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  tripTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryDark,
    flex: 1,
  },
  dateText: {
    fontSize: 12,
    color: COLORS.secondaryText,
  },
  openTripBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownSection: {
    backgroundColor: '#F3FAF6',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.16)',
  },
  countdownTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  countdownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  countdownBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  urgentTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  tilesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  timeTile: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.14)',
  },
  timeTileCompact: {
    paddingVertical: 8,
  },
  timeValue: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  timeValueCompact: {
    fontSize: 17,
  },
  timeLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.secondaryText,
    marginTop: 2,
    letterSpacing: 0.6,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 14,
  },
  statusBannerText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  prepSection: {
    gap: 8,
  },
  prepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prepTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  prepPercent: {
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  stepsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  stepChip: {
    width: '48.5%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepChipDone: {
    backgroundColor: '#F0FDF4',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },
  stepDetail: {
    fontSize: 10.5,
    color: COLORS.secondaryText,
  },
});
