import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  TextInput,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Rect } from 'react-native-svg';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Plus,
  Wallet,
  TrendingUp,
  PieChart,
  X,
  Check,
  Calendar,
  Layers,
  Keyboard as KeyboardIcon,
  Users,
  ChevronRight,
  Calculator,
} from 'lucide-react-native';
import { COLORS } from '../../src/constants/colors';
import { EXPENSE_CATEGORIES } from '../../src/constants/config';
import { getTrips } from '../../src/services/tripService';
import {
  getExpenses,
  addExpense,
  deleteExpense,
  calculateExpensesByCategory,
} from '../../src/services/expenseService';
import { Trip } from '../../src/types/trip';
import { Expense, ExpenseCategory } from '../../src/types/expense';
import { ExpenseCard } from '../../src/components/expense/ExpenseCard';
import { EmptyState } from '../../src/components/common/EmptyState';
import { formatCurrency } from '../../src/utils/currency';
import { getTodayDateString } from '../../src/utils/date';
import { AppInput } from '../../src/components/common/AppInput';
import { AppButton } from '../../src/components/common/AppButton';

export default function ExpensesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  // Add Expense Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newCategory, setNewCategory] = useState<ExpenseCategory>('Food');
  const [newTripId, setNewTripId] = useState('');
  const [newDate, setNewDate] = useState(getTodayDateString());
  const [newNotes, setNewNotes] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  const expenseScrollRef = useRef<any>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        setIsKeyboardVisible(true);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
        setIsKeyboardVisible(false);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [allTrips, allExpenses] = await Promise.all([
        getTrips(),
        getExpenses(),
      ]);
      setTrips(allTrips);
      setExpenses(allExpenses);
      if (allTrips.length > 0 && !newTripId) {
        setNewTripId(allTrips[0].id);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [newTripId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const filteredExpenses = useMemo(() => {
    if (selectedTripId === 'all') return expenses;
    return expenses.filter((e) => e.tripId === selectedTripId);
  }, [expenses, selectedTripId]);

  const selectedTrip = useMemo(() => {
    return trips.find((t) => t.id === selectedTripId);
  }, [trips, selectedTripId]);

  const totalSpent = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [filteredExpenses]);

  const totalBudget = useMemo(() => {
    if (selectedTripId === 'all') {
      return trips.reduce((sum, t) => sum + (Number(t.budget) || 0), 0);
    }
    return selectedTrip?.budget || 0;
  }, [trips, selectedTrip, selectedTripId]);

  const categoryTotals = useMemo(() => {
    return calculateExpensesByCategory(filteredExpenses);
  }, [filteredExpenses]);

  const currencyCode = selectedTrip?.currency || 'INR';

  const handleDeleteExpense = (id: string) => {
    Alert.alert('Delete Expense', 'Are you sure you want to remove this expense record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(id);
          loadData();
        },
      },
    ]);
  };

  const handleOpenAddModal = () => {
    if (trips.length === 0) {
      Alert.alert('No Trips Found', 'Please create a trip first before adding expenses.');
      return;
    }
    setNewTripId(selectedTripId !== 'all' ? selectedTripId : trips[0].id);
    setNewTitle('');
    setNewAmount('');
    setNewNotes('');
    setNewDate(getTodayDateString());
    setModalVisible(true);
  };

  const handleSaveExpense = async () => {
    if (!newTitle.trim()) {
      Alert.alert('Validation', 'Please enter a title for the expense.');
      return;
    }
    const amt = Number(newAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Validation', 'Please enter a valid amount.');
      return;
    }
    if (!newTripId) {
      Alert.alert('Validation', 'Please select a trip.');
      return;
    }

    setSavingExpense(true);
    try {
      const expenseItem: Expense = {
        id: `exp_${Date.now()}`,
        tripId: newTripId,
        title: newTitle.trim(),
        category: newCategory,
        amount: amt,
        date: newDate || getTodayDateString(),
        notes: newNotes.trim() || undefined,
      };

      await addExpense(expenseItem);
      setModalVisible(false);
      loadData();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to save expense.');
    } finally {
      setSavingExpense(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const budgetUsagePercent =
    totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;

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
            <SvgLinearGradient id="expensesGlassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#047857" stopOpacity="0.95" />
              <Stop offset="30%" stopColor="#059669" stopOpacity="0.90" />
              <Stop offset="58%" stopColor="#10B981" stopOpacity="0.80" />
              <Stop offset="82%" stopColor="#D1FAE5" stopOpacity="0.88" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.98" />
            </SvgLinearGradient>
            <SvgLinearGradient id="expensesGloss" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <Stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
            </SvgLinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#expensesGlassGrad)" rx={24} />
          <Rect width="100%" height="45%" fill="url(#expensesGloss)" rx={24} />
        </Svg>

        <View style={styles.glassOrbTopRight} pointerEvents="none" />
        <View style={styles.glassOrbBottomLeft} pointerEvents="none" />

        {/* Header Top Row */}
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.screenTitle} numberOfLines={1}>Expense Manager</Text>
            <Text style={styles.screenSubtitle} numberOfLines={1}>
              Track budgets and group spending
            </Text>
          </View>

          <View style={styles.headerBtnRow}>
            <TouchableOpacity
              style={styles.splitBtn}
              onPress={() => router.push('/split-calculator')}
              activeOpacity={0.85}
            >
              <Calculator color="#047857" size={16} />
              <Text style={styles.addBtnText}>Split</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addBtn}
              onPress={handleOpenAddModal}
              activeOpacity={0.85}
            >
              <Plus color="#047857" size={18} />
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Trip selector chips */}
        <View style={styles.tripFilterContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tripChipsScroll}
          >
            <TouchableOpacity
              style={[
                styles.tripChip,
                selectedTripId === 'all' && styles.tripChipActive,
              ]}
              onPress={() => setSelectedTripId('all')}
            >
              <Text
                style={[
                  styles.tripChipText,
                  selectedTripId === 'all' && styles.tripChipTextActive,
                ]}
              >
                All Trips
              </Text>
            </TouchableOpacity>

            {trips.map((t) => {
              const isSelected = selectedTripId === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tripChip, isSelected && styles.tripChipActive]}
                  onPress={() => setSelectedTripId(t.id)}
                >
                  <Text
                    style={[
                      styles.tripChipText,
                      isSelected && styles.tripChipTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {t.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Budget vs Actual Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View>
              <Text style={styles.summaryLabel}>Total Spent</Text>
              <Text style={styles.spentAmount}>
                {formatCurrency(totalSpent, currencyCode)}
              </Text>
            </View>
            <View style={styles.budgetRight}>
              <Text style={styles.summaryLabel}>Planned Budget</Text>
              <Text style={styles.budgetAmount}>
                {formatCurrency(totalBudget, currencyCode)}
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressContainer}>
            <View
              style={[
                styles.progressBar,
                {
                  width: `${budgetUsagePercent}%`,
                  backgroundColor:
                    budgetUsagePercent > 90 ? COLORS.danger : COLORS.primary,
                },
              ]}
            />
          </View>

          <View style={styles.progressMeta}>
            <Text style={styles.progressText}>
              {budgetUsagePercent}% of budget used
            </Text>
            <Text style={styles.remainingText}>
              {totalBudget - totalSpent >= 0
                ? `${formatCurrency(totalBudget - totalSpent, currencyCode)} remaining`
                : `${formatCurrency(Math.abs(totalBudget - totalSpent), currencyCode)} over budget`}
            </Text>
          </View>
        </View>

        {/* Group Expenses Navigation Banner */}
        {trips.length > 0 && (
          <TouchableOpacity
            style={styles.groupExpenseBanner}
            activeOpacity={0.8}
            onPress={() => {
              const targetTripId =
                selectedTripId !== 'all' ? selectedTripId : trips[0].id;
              router.push({
                pathname: '/trip/group-expenses',
                params: { tripId: targetTripId },
              });
            }}
          >
            <View style={styles.groupExpenseBannerLeft}>
              <View style={styles.groupExpenseIconBox}>
                <Users color={COLORS.primary} size={22} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.groupExpenseBannerTitle}>
                  Group Expenses & Food Split
                </Text>
                <Text style={styles.groupExpenseBannerSub} numberOfLines={2}>
                  {selectedTripId !== 'all'
                    ? `Individual food, splits, advances & PDF for ${
                        trips.find((t) => t.id === selectedTripId)?.title
                      }`
                    : 'Track individual food, split bills & export PDF reports'}
                </Text>
              </View>
            </View>
            <ChevronRight color={COLORS.primary} size={20} />
          </TouchableOpacity>
        )}

        {/* Category Breakdown */}
        {totalSpent > 0 && (
          <View style={styles.breakdownCard}>
            <Text style={styles.cardHeader}>Spending by Category</Text>
            <View style={styles.categoryGrid}>
              {EXPENSE_CATEGORIES.map((cat) => {
                const amount = categoryTotals[cat] || 0;
                const percent =
                  totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0;
                return (
                  <View key={cat} style={styles.categoryItem}>
                    <View style={styles.catNameRow}>
                      <Text style={styles.catName}>{cat}</Text>
                      <Text style={styles.catAmount}>
                        {formatCurrency(amount, currencyCode)}
                      </Text>
                    </View>
                    <View style={styles.catBarBackground}>
                      <View
                        style={[
                          styles.catBarFill,
                          { width: `${percent}%` },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Expenses List */}
        <View style={styles.listHeaderRow}>
          <Text style={styles.listHeader}>Recent Expenses</Text>
          <Text style={styles.listCount}>
            {filteredExpenses.length} {filteredExpenses.length === 1 ? 'item' : 'items'}
          </Text>
        </View>

        {filteredExpenses.length === 0 ? (
          <EmptyState
            icon={<Wallet color={COLORS.primary} size={30} />}
            title="No expenses recorded"
            description="Keep your travel budget on track by logging flight tickets, food, accommodation, and shopping."
            actionTitle="Log Expense"
            onAction={handleOpenAddModal}
          />
        ) : (
          filteredExpenses.map((exp) => (
            <ExpenseCard
              key={exp.id}
              expense={exp}
              currency={currencyCode}
              onDelete={handleDeleteExpense}
            />
          ))
        )}
      </ScrollView>

      {/* Add Expense Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => {
          Keyboard.dismiss();
          setModalVisible(false);
        }}
      >
        <View style={[styles.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <TouchableWithoutFeedback
            onPress={() => {
              Keyboard.dismiss();
              setModalVisible(false);
            }}
          >
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>

          <View
            style={[
              styles.modalContent,
              {
                maxHeight:
                  keyboardHeight > 0
                    ? Math.max(300, screenHeight - keyboardHeight - (Platform.OS === 'android' ? 50 : 70))
                    : '88%',
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Travel Expense</Text>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {isKeyboardVisible && (
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: COLORS.primaryLight,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 12,
                      gap: 4,
                    }}
                    onPress={Keyboard.dismiss}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <KeyboardIcon color={COLORS.primaryDark} size={15} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.primaryDark }}>
                      Hide Keyboard
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => {
                    Keyboard.dismiss();
                    setModalVisible(false);
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X color={COLORS.secondaryText} size={22} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              ref={expenseScrollRef}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={{ paddingBottom: 24 }}
            >
              {/* Trip selector */}
              <Text style={styles.inputLabel}>Associate with Trip</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.modalTripsScroll}
              >
                {trips.map((t) => {
                  const isChosen = newTripId === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[
                        styles.modalTripPill,
                        isChosen && styles.modalTripPillActive,
                      ]}
                      onPress={() => setNewTripId(t.id)}
                    >
                      <Text
                        style={[
                          styles.modalTripPillText,
                          isChosen && styles.modalTripPillTextActive,
                        ]}
                      >
                        {t.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Category picker */}
              <Text style={styles.inputLabel}>Category</Text>
              <View style={styles.categoriesRow}>
                {EXPENSE_CATEGORIES.map((cat) => {
                  const isSelected = newCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.catOption,
                        isSelected && styles.catOptionActive,
                      ]}
                      onPress={() => setNewCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catOptionText,
                          isSelected && styles.catOptionTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <AppInput
                label="Expense Title *"
                placeholder="e.g. Lunch at seaside cafe, Metro tickets"
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <AppInput
                label="Amount *"
                placeholder="e.g. 1500"
                value={newAmount}
                onChangeText={setNewAmount}
                keyboardType="numeric"
                onFocus={() => {
                  setTimeout(() => {
                    expenseScrollRef.current?.scrollTo({ y: 160, animated: true });
                  }, 120);
                }}
              />

              <AppInput
                label="Date (YYYY-MM-DD)"
                placeholder="YYYY-MM-DD"
                value={newDate}
                onChangeText={setNewDate}
                leftIcon={<Calendar color={COLORS.primary} size={18} />}
                onFocus={() => {
                  setTimeout(() => {
                    expenseScrollRef.current?.scrollTo({ y: 240, animated: true });
                  }, 120);
                }}
              />

              <AppInput
                label="Notes (Optional)"
                placeholder="e.g. Paid via travel card, included tip"
                value={newNotes}
                onChangeText={setNewNotes}
                multiline
                onFocus={() => {
                  setTimeout(() => {
                    expenseScrollRef.current?.scrollToEnd({ animated: true });
                  }, 120);
                }}
              />

              <View style={styles.modalBtnRow}>
                <AppButton
                  title="Save Expense"
                  onPress={handleSaveExpense}
                  loading={savingExpense}
                  icon={<Check color={COLORS.white} size={18} />}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    marginBottom: 12,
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
  headerBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  splitBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    gap: 5,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 2,
  },
  addBtn: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 14,
    gap: 6,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  addBtnText: {
    color: '#047857',
    fontWeight: '800',
    fontSize: 13,
  },
  tripFilterContainer: {
    paddingVertical: 4,
  },
  tripChipsScroll: {
    gap: 8,
  },
  tripChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
  },
  tripChipActive: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  tripChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  tripChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 104,
  },
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  groupExpenseBanner: {
    backgroundColor: '#E6F5EC',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#B9E5CC',
  },
  groupExpenseBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
    marginRight: 8,
  },
  groupExpenseIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#B9E5CC',
  },
  groupExpenseBannerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  groupExpenseBannerSub: {
    fontSize: 12,
    color: '#2A5E40',
    marginTop: 2,
    lineHeight: 16,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.secondaryText,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  spentAmount: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 4,
  },
  budgetRight: {
    alignItems: 'flex-end',
  },
  budgetAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.secondaryText,
    marginTop: 6,
  },
  progressContainer: {
    height: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 5,
    overflow: 'hidden',
    marginVertical: 6,
  },
  progressBar: {
    height: '100%',
    borderRadius: 5,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  progressText: {
    fontSize: 12,
    color: COLORS.secondaryText,
    fontWeight: '600',
  },
  remainingText: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  breakdownCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 14,
  },
  categoryGrid: {
    gap: 10,
  },
  categoryItem: {
    gap: 4,
  },
  catNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  catName: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  catBarBackground: {
    height: 6,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 3,
    overflow: 'hidden',
  },
  catBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  listHeader: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  listCount: {
    fontSize: 12,
    color: COLORS.secondaryText,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.text,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  modalTripsScroll: {
    marginBottom: 14,
  },
  modalTripPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalTripPillActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  modalTripPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  modalTripPillTextActive: {
    color: COLORS.primaryDark,
  },
  categoriesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  catOption: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catOptionActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  catOptionText: {
    fontSize: 12,
    color: COLORS.secondaryText,
    fontWeight: '600',
  },
  catOptionTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  modalBtnRow: {
    marginTop: 10,
    marginBottom: 20,
  },
});
