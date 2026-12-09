import { Trip } from '../types/trip';
import { Itinerary, PackingItem } from '../types/itinerary';
import { TravelNote } from '../types/note';
import { calculateDurationDays } from './date';

export interface DetailedCountdown {
  status: 'upcoming' | 'ongoing' | 'completed';
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  label: string;
  isUrgent: boolean;
}

export interface ReadinessStep {
  key: 'packing' | 'itinerary' | 'notes' | 'setup';
  label: string;
  detail: string;
  percent: number;
  completed: boolean;
  route: '/trip/packing' | '/trip/itinerary' | '/trip/notes' | '/trip/[id]';
}

export interface TripReadiness {
  overallPercent: number;
  steps: ReadinessStep[];
}

function parseLocalDate(dateStr: string, endOfDay = false): Date {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return endOfDay
      ? new Date(year, month, day, 23, 59, 59, 999)
      : new Date(year, month, day, 0, 0, 0, 0);
  }
  const d = new Date(dateStr);
  if (endOfDay) {
    d.setHours(23, 59, 59, 999);
  } else {
    d.setHours(0, 0, 0, 0);
  }
  return d;
}

/**
 * Computes live countdown breakdown (days, hours, minutes, seconds)
 * for upcoming, ongoing, or completed trips.
 */
export function getDetailedCountdown(
  startDate: string,
  endDate: string,
  now: Date = new Date()
): DetailedCountdown {
  const start = parseLocalDate(startDate, false);
  const end = parseLocalDate(endDate || startDate, true);

  if (now.getTime() < start.getTime()) {
    const diffMs = Math.max(0, start.getTime() - now.getTime());
    const totalSeconds = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return {
      status: 'upcoming',
      days,
      hours,
      minutes,
      seconds,
      totalMs: diffMs,
      label: days === 0 ? 'Departs today!' : days === 1 ? '1 day left' : `${days} days left`,
      isUrgent: days <= 3,
    };
  }

  if (now.getTime() <= end.getTime()) {
    const msPerDay = 1000 * 60 * 60 * 24;
    const startMidnight = parseLocalDate(startDate, false);
    const todayMidnight = new Date(now);
    todayMidnight.setHours(0, 0, 0, 0);
    const currentDay = Math.max(
      1,
      Math.floor((todayMidnight.getTime() - startMidnight.getTime()) / msPerDay) + 1
    );
    const totalDays = calculateDurationDays(startDate, endDate);

    return {
      status: 'ongoing',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
      label: `Day ${Math.min(currentDay, totalDays)} of ${totalDays}`,
      isUrgent: false,
    };
  }

  return {
    status: 'completed',
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalMs: 0,
    label: 'Trip completed',
    isUrgent: false,
  };
}

/**
 * Calculates overall trip preparation readiness (0-100%) from
 * packing checklist (50%), itinerary coverage (25%), travel notes (15%), and trip setup (10%).
 */
export function calculateTripReadiness({
  trip,
  packingItems,
  itineraries,
  notes,
}: {
  trip: Trip;
  packingItems: PackingItem[];
  itineraries: Itinerary[];
  notes: TravelNote[];
}): TripReadiness {
  const tripPacking = packingItems.filter((p) => p.tripId === trip.id);
  const packedCount = tripPacking.filter((p) => p.packed).length;
  const packingRatio =
    tripPacking.length > 0 ? packedCount / tripPacking.length : 0;

  const tripItineraries = itineraries.filter((it) => it.tripId === trip.id);
  const durationDays = Math.max(1, calculateDurationDays(trip.startDate, trip.endDate));
  const coveredDays = new Set(tripItineraries.map((it) => it.dayNumber)).size;
  const itineraryRatio = Math.min(1, coveredDays / durationDays);

  const tripNotes = notes.filter((n) => n.tripId === trip.id);
  const notesRatio = tripNotes.length > 0 ? 1 : 0;

  const hasSetup = Boolean(trip.destination?.trim()) && Number(trip.budget) > 0;
  const setupRatio = hasSetup ? 1 : 0.5;

  const overallPercent = Math.round(
    packingRatio * 50 + itineraryRatio * 25 + notesRatio * 15 + setupRatio * 10
  );

  const steps: ReadinessStep[] = [
    {
      key: 'packing',
      label: 'Packing',
      detail:
        tripPacking.length > 0
          ? `${packedCount}/${tripPacking.length} packed`
          : 'No items yet',
      percent: Math.round(packingRatio * 100),
      completed: tripPacking.length > 0 && packedCount === tripPacking.length,
      route: '/trip/packing',
    },
    {
      key: 'itinerary',
      label: 'Itinerary',
      detail: `${coveredDays}/${durationDays}d planned`,
      percent: Math.round(itineraryRatio * 100),
      completed: coveredDays >= durationDays,
      route: '/trip/itinerary',
    },
    {
      key: 'notes',
      label: 'Notes',
      detail: tripNotes.length > 0 ? `${tripNotes.length} saved` : 'Add docs/notes',
      percent: Math.round(notesRatio * 100),
      completed: tripNotes.length > 0,
      route: '/trip/notes',
    },
    {
      key: 'setup',
      label: 'Budget',
      detail: Number(trip.budget) > 0 ? 'Set' : 'Missing budget',
      percent: Math.round(setupRatio * 100),
      completed: hasSetup,
      route: '/trip/[id]',
    },
  ];

  return {
    overallPercent: Math.max(0, Math.min(100, overallPercent)),
    steps,
  };
}
