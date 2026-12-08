import React from 'react';
import { View, StyleSheet, Platform, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants/colors';
import { Header } from '../../src/components/common/Header';
import { TripForm } from '../../src/components/trip/TripForm';
import { addTrip } from '../../src/services/tripService';
import { seedDefaultPackingList } from '../../src/services/packingService';
import { scheduleTripReminder } from '../../src/services/notificationService';
import { Trip } from '../../src/types/trip';

export default function CreateTripScreen() {
  const router = useRouter();

  const handleCreateTrip = async (trip: Trip) => {
    await addTrip(trip);
    // Seed default packing checklist for this trip
    await seedDefaultPackingList(trip.id);
    // Schedule reminder
    await scheduleTripReminder(
      trip.id,
      trip.title,
      trip.destination,
      trip.startDate
    );
    // Navigate to Trip Details
    router.replace({
      pathname: '/trip/[id]',
      params: { id: trip.id },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Header
        title="Create New Trip"
        subtitle="Plan dates, budget & stops"
        onBack={() => router.back()}
      />
      <KeyboardAvoidingView
        style={styles.formContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <TripForm
          onSubmit={handleCreateTrip}
          onCancel={() => router.back()}
          submitButtonTitle="Create Trip"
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
  formContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
