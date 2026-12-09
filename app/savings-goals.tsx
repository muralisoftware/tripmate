import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  PiggyBank,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Calendar,
  TrendingUp,
} from 'lucide-react-native';
import { COLORS } from '../src/constants/colors';
import { CURRENCIES, DEFAULT_CURRENCY } from '../src/constants/config';
import { Header } from '../src/components/common/Header';
import {
  getSavingsGoals,
  addSavingsGoal,
  deleteSavingsGoal,
  addSavingsContribution,
} from '../src/services/savingsService';
import { getTrips } from '../src/services/tripService';
import { SavingsGoal } from '../src/types/savings';
import { Trip } from '../src/types/trip';
import { formatCurrency } from '../src/utils/currency';
import { formatDate, getTodayDateString } from '../src/utils/date';

const QUICK_AMOUNTS = [500, 1000, 5000];

export default function SavingsGoalsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [loading, setLoading] = useState(true);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);

  // Create Goal Modal
  const [createVisible, setCreateVisible] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalInitialSaved, setGoalInitialSaved] = useState('');
  const [goalCurrency, setGoalCurrency] = useState(DEFAULT_CURRENCY);
  const [goalDate, setGoalDate] = useState('');
  const [linkedTripId, setLinkedTripId] = useState<string | undefined>(undefined);

  // Custom Deposit Modal
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositNote, setDepositNote] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [gList, tList] = await Promise.all([getSavingsGoals(), getTrips()]);
      setGoals(gList);
      setTrips(tList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const openCreateModal = () => {
    setGoalTitle('');
    setGoalTarget('');
    setGoalInitialSaved('');
    setGoalCurrency(DEFAULT_CURRENCY);
    setGoalDate('');
    setLinkedTripId(undefined);
    setCreateVisible(true);
  };

  const handleSelectTrip = (trip: Trip | undefined) => {
    if (!trip) {
      setLinkedTripId(undefined);
      return;
    }
    setLinkedTripId(trip.id);
    setGoalTitle(`${trip.title} Fund`);
    setGoalTarget(String(trip.budget || ''));
    setGoalCurrency(trip.currency || DEFAULT_CURRENCY);
    setGoalDate(trip.startDate || '');
  };

  const handleCreateGoal = async () => {
    const target = parseFloat(goalTarget);
    if (!goalTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter a name for your savings goal.');
      return;
    }
    if (isNaN(target) || target <= 0) {
      Alert.alert('Invalid Target', 'Please enter a target amount greater than 0.');
      return;
    }
    const initial = Math.max(0, parseFloat(goalInitialSaved) || 0);
    const now = new Date().toISOString();

    const newGoal: SavingsGoal = {
      id: `goal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: goalTitle.trim(),
      tripId: linkedTripId,
      targetAmount: target,
      savedAmount: initial,
      currency: goalCurrency,
      targetDate: goalDate.trim() || undefined,
      contributions:
        initial > 0
          ? [
              {
                id: `dep_${Date.now()}`,
                amount: initial,
                date: getTodayDateString(),
                note: 'Initial savings',
              },
            ]
          : [],
      createdAt: now,
      updatedAt: now,
    };

    await addSavingsGoal(newGoal);
    setCreateVisible(false);
    await loadData();
  };

  const handleQuickDeposit = async (goal: SavingsGoal, amt: number, note?: string) => {
    await addSavingsContribution(goal.id, {
      id: `dep_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      amount: amt,
      date: getTodayDateString(),
      note,
    });
    await loadData();
  };

  const handleConfirmCustomDeposit = async () => {
    if (!depositGoal) return;
    const amt = parseFloat(depositAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Invalid Amount', 'Enter a positive deposit amount.');
      return;
    }
    await handleQuickDeposit(depositGoal, amt, depositNote.trim() || undefined);
    setDepositGoal(null);
    setDepositAmount('');
    setDepositNote('');
  };

  const handleDeleteGoal = (goal: SavingsGoal) => {
    Alert.alert('Delete Goal', `Remove "${goal.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteSavingsGoal(goal.id);
          await loadData();
        },
      },
    ]);
  };

  const totalSaved = goals.reduce((s, g) => s + g.savedAmount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const overallPct =
    totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Header
        title="Travel Savings Goals"
        subtitle="Save & track funds for next trips"
        onBack={() => router.back()}
        rightAction={
          <TouchableOpacity
            style={styles.addHeaderBtn}
            onPress={openCreateModal}
            activeOpacity={0.85}
          >
            <Plus color={COLORS.white} size={18} />
            <Text style={styles.addHeaderText}>New Goal</Text>
          </TouchableOpacity>
        }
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
          {goals.length > 0 ? (
            <>
              {/* Overall Summary Card */}
              <View style={styles.summaryCard}>
                <View style={styles.summaryTopRow}>
                  <View style={styles.summaryIconBox}>
                    <PiggyBank color={COLORS.white} size={22} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.summaryLabel}>Total Travel Savings</Text>
                    <Text style={styles.summaryAmount}>
                      {formatCurrency(totalSaved, goals[0]?.currency || DEFAULT_CURRENCY)}
                      <Text style={styles.summaryTarget}>
                        {' '}
                        / {formatCurrency(totalTarget, goals[0]?.currency || DEFAULT_CURRENCY)}
                      </Text>
                    </Text>
                  </View>
                  <View style={styles.pctBadge}>
                    <Text style={styles.pctBadgeText}>{overallPct}%</Text>
                  </View>
                </View>

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${overallPct}%` }]} />
                </View>
              </View>

              {/* Goals List */}
              {goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0
                    ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
                    : 0;
                const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
                const reached = goal.savedAmount >= goal.targetAmount;
                const linkedTrip = trips.find((t) => t.id === goal.tripId);

                return (
                  <View key={goal.id} style={styles.goalCard}>
                    <View style={styles.goalHeaderRow}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <View style={styles.goalTitleRow}>
                          <Text style={styles.goalTitle} numberOfLines={1}>
                            {goal.title}
                          </Text>
                          {reached && (
                            <View style={styles.reachedBadge}>
                              <CheckCircle2 color="#059669" size={12} />
                              <Text style={styles.reachedText}>Reached!</Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.goalMetaRow}>
                          {linkedTrip && (
                            <Text style={styles.tripTag}>{linkedTrip.destination}</Text>
                          )}
                          {goal.targetDate && (
                            <View style={styles.dateRow}>
                              <Calendar color={COLORS.secondaryText} size={11} />
                              <Text style={styles.dateText}>
                                Target: {formatDate(goal.targetDate)}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleDeleteGoal(goal)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Trash2 color={COLORS.danger} size={17} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.amountsRow}>
                      <Text style={styles.savedAmt}>
                        {formatCurrency(goal.savedAmount, goal.currency)}
                      </Text>
                      <Text style={styles.remainingText}>
                        {reached
                          ? 'Target met!'
                          : `${formatCurrency(remaining, goal.currency)} left`}
                      </Text>
                    </View>

                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${pct}%`,
                            backgroundColor: reached ? '#059669' : COLORS.primary,
                          },
                        ]}
                      />
                    </View>

                    {/* Quick Deposit Buttons */}
                    <View style={styles.quickRow}>
                      {QUICK_AMOUNTS.map((amt) => (
                        <TouchableOpacity
                          key={amt}
                          style={styles.quickChip}
                          onPress={() =>
                            handleQuickDeposit(goal, amt, 'Quick deposit')
                          }
                          activeOpacity={0.75}
                        >
                          <Text style={styles.quickChipText}>
                            +{formatCurrency(amt, goal.currency)}
                          </Text>
                        </TouchableOpacity>
                      ))}

                      <TouchableOpacity
                        style={styles.customDepositBtn}
                        onPress={() => {
                          setDepositGoal(goal);
                          setDepositAmount('');
                          setDepositNote('');
                        }}
                        activeOpacity={0.8}
                      >
                        <TrendingUp color={COLORS.white} size={13} />
                        <Text style={styles.customDepositText}>Add</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Recent Contributions */}
                    {goal.contributions && goal.contributions.length > 0 && (
                      <View style={styles.historyBox}>
                        <Text style={styles.historyTitle}>Recent Deposits</Text>
                        {goal.contributions.slice(0, 3).map((c) => (
                          <View key={c.id} style={styles.historyRow}>
                            <Text style={styles.historyNote} numberOfLines={1}>
                              {c.note || 'Deposit'} · {formatDate(c.date)}
                            </Text>
                            <Text style={styles.historyAmt}>
                              +{formatCurrency(c.amount, goal.currency)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <PiggyBank color={COLORS.primary} size={32} />
              </View>
              <Text style={styles.emptyTitle}>No Savings Goals Yet</Text>
              <Text style={styles.emptyDesc}>
                Set a savings target for your next dream trip and log deposits step by step.
              </Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={openCreateModal}
                activeOpacity={0.85}
              >
                <Plus color={COLORS.white} size={16} />
                <Text style={styles.emptyBtnText}>Create Savings Goal</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      {/* Create Goal Modal */}
      <Modal
        visible={createVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCreateVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Travel Savings Goal</Text>
              <TouchableOpacity onPress={() => setCreateVisible(false)}>
                <X color={COLORS.secondaryText} size={22} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {trips.length > 0 && (
                <>
                  <Text style={styles.fieldLabel}>Link to Trip (Optional)</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    <TouchableOpacity
                      style={[styles.chip, !linkedTripId && styles.chipActive]}
                      onPress={() => handleSelectTrip(undefined)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          !linkedTripId && styles.chipTextActive,
                        ]}
                      >
                        Custom Goal
                      </Text>
                    </TouchableOpacity>
                    {trips.map((t) => {
                      const active = linkedTripId === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() => handleSelectTrip(t)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.chipTextActive,
                            ]}
                          >
                            {t.title}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={styles.fieldLabel}>Goal Name *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Bali Vacation Fund"
                placeholderTextColor="#94A3B8"
                value={goalTitle}
                onChangeText={setGoalTitle}
              />

              <Text style={styles.fieldLabel}>Target Amount *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. 50000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={goalTarget}
                onChangeText={setGoalTarget}
              />

              <Text style={styles.fieldLabel}>Already Saved (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. 5000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={goalInitialSaved}
                onChangeText={setGoalInitialSaved}
              />

              <Text style={styles.fieldLabel}>Currency</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {CURRENCIES.map((c) => {
                  const active = goalCurrency === c.code;
                  return (
                    <TouchableOpacity
                      key={c.code}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setGoalCurrency(c.code)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {c.symbol} {c.code}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.fieldLabel}>Target Date (YYYY-MM-DD, Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94A3B8"
                value={goalDate}
                onChangeText={setGoalDate}
              />

              <TouchableOpacity
                style={styles.primaryModalBtn}
                onPress={handleCreateGoal}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryModalBtnText}>Save Savings Goal</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Custom Deposit Modal */}
      <Modal
        visible={Boolean(depositGoal)}
        animationType="fade"
        transparent
        onRequestClose={() => setDepositGoal(null)}
      >
        <KeyboardAvoidingView
          style={styles.centerOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.dialogCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Deposit</Text>
              <TouchableOpacity onPress={() => setDepositGoal(null)}>
                <X color={COLORS.secondaryText} size={20} />
              </TouchableOpacity>
            </View>
            <Text style={styles.dialogSub}>{depositGoal?.title}</Text>

            <TextInput
              style={styles.modalInput}
              placeholder={`Amount (${depositGoal?.currency || DEFAULT_CURRENCY})`}
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              value={depositAmount}
              onChangeText={setDepositAmount}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Note (e.g. Monthly savings)"
              placeholderTextColor="#94A3B8"
              value={depositNote}
              onChangeText={setDepositNote}
            />

            <TouchableOpacity
              style={styles.primaryModalBtn}
              onPress={handleConfirmCustomDeposit}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryModalBtnText}>Add Deposit</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addHeaderText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.white,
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
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  summaryIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  summaryAmount: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.text,
    marginTop: 2,
  },
  summaryTarget: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  pctBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  pctBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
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
    backgroundColor: COLORS.primary,
  },
  goalCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  goalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  goalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
    flexShrink: 1,
  },
  reachedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  reachedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  goalMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  tripTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369A1',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 11.5,
    color: COLORS.secondaryText,
  },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  savedAmt: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  remainingText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  quickChip: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  customDepositBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    marginLeft: 'auto',
  },
  customDepositText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  historyBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceSubtle,
  },
  historyTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.secondaryText,
    marginBottom: 4,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  historyNote: {
    fontSize: 12,
    color: COLORS.text,
    flex: 1,
    marginRight: 8,
  },
  historyAmt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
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
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  emptyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
  },
  centerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  dialogSub: {
    fontSize: 13,
    color: COLORS.secondaryText,
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
    marginTop: 8,
  },
  chipRow: {
    gap: 8,
    paddingBottom: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  modalInput: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 8,
  },
  primaryModalBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  primaryModalBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
});
