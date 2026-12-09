import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Share,
  useWindowDimensions,
} from 'react-native';
import {
  Users,
  Percent,
  Sliders,
  Receipt,
  Plus,
  Trash2,
  Check,
  Share2,
  Save,
  UserPlus,
  Sparkles,
} from 'lucide-react-native';
import { COLORS } from '../../constants/colors';
import { formatCurrency } from '../../utils/currency';
import {
  ExpenseSplit,
  GroupExpenseCategory,
  SplitItemEntry,
  SplitType,
} from '../../types/groupExpense';
import {
  SplitParticipant,
  calculateEqualSplit,
  calculatePercentageSplit,
  calculateCustomSplit,
  calculateItemizedSplit,
  round2,
} from '../../utils/splitCalculator';

export type CalculatorMode = 'equal' | 'percentage' | 'custom' | 'itemized';

export interface SmartSplitSavePayload {
  title: string;
  category: GroupExpenseCategory;
  amount: number;
  paidBy: SplitParticipant;
  splitType: SplitType;
  splits: ExpenseSplit[];
  splitItems?: SplitItemEntry[];
}

interface SmartSplitCalculatorProps {
  currency: string;
  initialParticipants?: SplitParticipant[];
  allowParticipantEdit?: boolean;
  canSaveToTrip?: boolean;
  onSaveToTrip?: (payload: SmartSplitSavePayload) => Promise<void>;
}

const CATEGORIES: GroupExpenseCategory[] = [
  'Food',
  'Hotel',
  'Transport',
  'Tickets',
  'Shopping',
  'Other',
];

const MODE_OPTIONS: {
  id: CalculatorMode;
  label: string;
  icon: (color: string) => React.ReactNode;
}[] = [
  { id: 'equal', label: 'Equal', icon: (c) => <Users color={c} size={15} /> },
  { id: 'percentage', label: 'Percent', icon: (c) => <Percent color={c} size={15} /> },
  { id: 'custom', label: 'Custom', icon: (c) => <Sliders color={c} size={15} /> },
  { id: 'itemized', label: 'Items', icon: (c) => <Receipt color={c} size={15} /> },
];

export function SmartSplitCalculator({
  currency,
  initialParticipants,
  allowParticipantEdit = true,
  canSaveToTrip = false,
  onSaveToTrip,
}: SmartSplitCalculatorProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;

  const [mode, setMode] = useState<CalculatorMode>('equal');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GroupExpenseCategory>('Food');
  const [totalAmountInput, setTotalAmountInput] = useState('');

  const [participants, setParticipants] = useState<SplitParticipant[]>(
    initialParticipants && initialParticipants.length > 0
      ? initialParticipants
      : [
          { id: 'p_1', name: 'You' },
          { id: 'p_2', name: 'Friend 1' },
        ]
  );
  const [newPersonName, setNewPersonName] = useState('');
  const [paidById, setPaidById] = useState<string>(
    (initialParticipants && initialParticipants[0]?.id) || 'p_1'
  );

  // Equal mode state
  const [selectedIds, setSelectedIds] = useState<string[]>(
    (initialParticipants && initialParticipants.length > 0
      ? initialParticipants
      : [
          { id: 'p_1', name: 'You' },
          { id: 'p_2', name: 'Friend 1' },
        ]
    ).map((p) => p.id)
  );

  // Percentage mode state
  const [percentages, setPercentages] = useState<Record<string, string>>({});

  // Custom mode state
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});

  // Itemized mode state
  const [items, setItems] = useState<SplitItemEntry[]>([
    { id: 'item_1', name: '', amount: 0, assignedMemberIds: [] },
  ]);
  const [itemAmountText, setItemAmountText] = useState<Record<string, string>>({});
  const [taxInput, setTaxInput] = useState('');
  const [tipInput, setTipInput] = useState('');

  const [saving, setSaving] = useState(false);

  // Sync when trip participants change externally
  useEffect(() => {
    if (initialParticipants && initialParticipants.length > 0) {
      setParticipants(initialParticipants);
      setSelectedIds(initialParticipants.map((p) => p.id));
      setPaidById(initialParticipants[0].id);
      setPercentages({});
      setCustomAmounts({});
    }
  }, [initialParticipants]);

  const totalAmount = useMemo(
    () => Math.max(0, parseFloat(totalAmountInput) || 0),
    [totalAmountInput]
  );

  const calculation = useMemo(() => {
    if (mode === 'equal') {
      const selected = participants.filter((p) => selectedIds.includes(p.id));
      return calculateEqualSplit(totalAmount, selected);
    }
    if (mode === 'percentage') {
      return calculatePercentageSplit(
        totalAmount,
        participants.map((p) => ({
          participant: p,
          percentage: parseFloat(percentages[p.id] || '0') || 0,
        }))
      );
    }
    if (mode === 'custom') {
      return calculateCustomSplit(
        totalAmount,
        participants.map((p) => ({
          participant: p,
          amount: parseFloat(customAmounts[p.id] || '0') || 0,
        }))
      );
    }
    return calculateItemizedSplit(
      items,
      participants,
      parseFloat(taxInput) || 0,
      parseFloat(tipInput) || 0
    );
  }, [
    mode,
    totalAmount,
    participants,
    selectedIds,
    percentages,
    customAmounts,
    items,
    taxInput,
    tipInput,
  ]);

  const effectiveTotal =
    mode === 'itemized'
      ? (calculation as ReturnType<typeof calculateItemizedSplit>).grandTotal
      : totalAmount;

  const paidBy = participants.find((p) => p.id === paidById) || participants[0];

  const handleAddParticipant = () => {
    const trimmed = newPersonName.trim();
    if (!trimmed) return;
    const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const next = [...participants, { id, name: trimmed }];
    setParticipants(next);
    setSelectedIds((prev) => [...prev, id]);
    setNewPersonName('');
  };

  const handleRemoveParticipant = (id: string) => {
    if (participants.length <= 2) {
      Alert.alert('Minimum 2 People', 'At least 2 participants are needed to split.');
      return;
    }
    const next = participants.filter((p) => p.id !== id);
    setParticipants(next);
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    if (paidById === id && next.length > 0) {
      setPaidById(next[0].id);
    }
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        assignedMemberIds: it.assignedMemberIds.filter((mId) => mId !== id),
      }))
    );
  };

  const handleAutoFillEqualPercent = () => {
    if (participants.length === 0) return;
    const even = round2(100 / participants.length);
    const next: Record<string, string> = {};
    let running = 0;
    participants.forEach((p, idx) => {
      if (idx === participants.length - 1) {
        next[p.id] = String(round2(100 - running));
      } else {
        next[p.id] = String(even);
        running = round2(running + even);
      }
    });
    setPercentages(next);
  };

  const handleDistributeRemainingCustom = () => {
    if (totalAmount <= 0 || participants.length === 0) return;
    const enteredIds = participants.filter((p) => (parseFloat(customAmounts[p.id] || '') || 0) > 0);
    const emptyParticipants = participants.filter(
      (p) => (parseFloat(customAmounts[p.id] || '') || 0) === 0
    );
    const targets = emptyParticipants.length > 0 ? emptyParticipants : participants;
    const used =
      emptyParticipants.length > 0
        ? enteredIds.reduce((s, p) => s + (parseFloat(customAmounts[p.id] || '0') || 0), 0)
        : 0;
    const rem = round2(totalAmount - used);
    if (rem <= 0) return;

    const eq = calculateEqualSplit(rem, targets);
    const next = { ...customAmounts };
    eq.splits.forEach((sp) => {
      next[sp.memberId] = String(sp.amount);
    });
    setCustomAmounts(next);
  };

  const handleAddItem = () => {
    const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setItems((prev) => [
      ...prev,
      { id, name: '', amount: 0, assignedMemberIds: participants.map((p) => p.id) },
    ]);
  };

  const handleToggleItemMember = (itemId: string, memberId: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const exists = it.assignedMemberIds.includes(memberId);
        return {
          ...it,
          assignedMemberIds: exists
            ? it.assignedMemberIds.filter((id) => id !== memberId)
            : [...it.assignedMemberIds, memberId],
        };
      })
    );
  };

  const handleShareSummary = async () => {
    if (!calculation.isValid || calculation.splits.length === 0) {
      Alert.alert('Incomplete Split', calculation.error || 'Complete the split first.');
      return;
    }
    const headerTitle = title.trim() || 'Smart Split Summary';
    const lines = [
      `📊 ${headerTitle} (${mode.toUpperCase()})`,
      `Total: ${formatCurrency(effectiveTotal, currency)}`,
      paidBy ? `Paid by: ${paidBy.name}` : '',
      '',
      'Shares:',
      ...calculation.splits.map(
        (sp) =>
          `• ${sp.memberName}: ${formatCurrency(sp.amount, currency)}${
            paidBy && sp.memberId !== paidBy.id ? ` (owes ${paidBy.name})` : ''
          }`
      ),
    ].filter(Boolean);

    try {
      await Share.share({ message: lines.join('\n'), title: headerTitle });
    } catch (err) {
      console.error(err);
    }
  };

  const handleSave = async () => {
    if (!canSaveToTrip || !onSaveToTrip) {
      Alert.alert(
        'Select a Trip',
        'Choose a Trip at the top of the screen to save this split as a group expense.'
      );
      return;
    }
    if (!calculation.isValid || calculation.splits.length === 0) {
      Alert.alert('Validation Error', calculation.error || 'Please complete the split.');
      return;
    }
    if (!paidBy) {
      Alert.alert('Validation Error', 'Please select who paid.');
      return;
    }

    setSaving(true);
    try {
      await onSaveToTrip({
        title: title.trim() || `${mode.charAt(0).toUpperCase() + mode.slice(1)} Split`,
        category,
        amount: effectiveTotal,
        paidBy,
        splitType: mode,
        splits: calculation.splits,
        splitItems: mode === 'itemized' ? items.filter((it) => it.amount > 0) : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const totalPctEntered = round2(
    participants.reduce((s, p) => s + (parseFloat(percentages[p.id] || '0') || 0), 0)
  );

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: isCompact ? 14 : 18 },
        isTablet && styles.tabletConstrain,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Mode Switcher */}
      <View style={styles.modeGrid}>
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              style={[styles.modePill, active && styles.modePillActive]}
              onPress={() => setMode(opt.id)}
              activeOpacity={0.8}
            >
              {opt.icon(active ? COLORS.white : COLORS.primaryDark)}
              <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Bill Title & Total Amount */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Bill Details</Text>
        <TextInput
          style={styles.input}
          placeholder="Expense title (e.g. Dinner at Beach Shack)"
          placeholderTextColor="#94A3B8"
          value={title}
          onChangeText={setTitle}
        />

        {mode !== 'itemized' ? (
          <View style={styles.amountRow}>
            <Text style={styles.currencyTag}>{currency}</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              value={totalAmountInput}
              onChangeText={setTotalAmountInput}
            />
          </View>
        ) : (
          <View style={styles.itemizedTotalBanner}>
            <Text style={styles.itemizedTotalLabel}>Calculated Grand Total</Text>
            <Text style={styles.itemizedTotalValue}>
              {formatCurrency(effectiveTotal, currency)}
            </Text>
          </View>
        )}

        {/* Category Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Participants & Paid By */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>Participants ({participants.length})</Text>
        </View>

        {allowParticipantEdit && (
          <View style={styles.addPersonRow}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              placeholder="Add person name..."
              placeholderTextColor="#94A3B8"
              value={newPersonName}
              onChangeText={setNewPersonName}
              onSubmitEditing={handleAddParticipant}
            />
            <TouchableOpacity
              style={styles.addIconBtn}
              onPress={handleAddParticipant}
              activeOpacity={0.8}
            >
              <UserPlus color={COLORS.white} size={18} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.chipsWrap}>
          {participants.map((p) => (
            <View key={p.id} style={styles.personChip}>
              <Text style={styles.personChipText}>{p.name}</Text>
              {allowParticipantEdit && participants.length > 2 && (
                <TouchableOpacity
                  onPress={() => handleRemoveParticipant(p.id)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Trash2 color={COLORS.danger} size={13} />
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>

        <Text style={styles.subLabel}>Paid By</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {participants.map((p) => {
            const active = paidBy?.id === p.id;
            return (
              <TouchableOpacity
                key={p.id}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setPaidById(p.id)}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {p.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Mode-specific Controls */}
      {mode === 'equal' && (
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Equal Split Selection</Text>
            <TouchableOpacity
              onPress={() =>
                setSelectedIds(
                  selectedIds.length === participants.length
                    ? []
                    : participants.map((p) => p.id)
                )
              }
            >
              <Text style={styles.helperLink}>
                {selectedIds.length === participants.length ? 'Clear All' : 'Select All'}
              </Text>
            </TouchableOpacity>
          </View>

          {participants.map((p) => {
            const checked = selectedIds.includes(p.id);
            const share = calculation.splits.find((s) => s.memberId === p.id)?.amount ?? 0;
            return (
              <TouchableOpacity
                key={p.id}
                style={styles.splitRow}
                onPress={() =>
                  setSelectedIds((prev) =>
                    prev.includes(p.id)
                      ? prev.filter((id) => id !== p.id)
                      : [...prev, p.id]
                  )
                }
              >
                <View style={styles.splitRowLeft}>
                  <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                    {checked && <Check color={COLORS.white} size={13} />}
                  </View>
                  <Text style={styles.splitPersonName}>{p.name}</Text>
                </View>
                <Text style={styles.splitPreviewAmt}>
                  {checked ? formatCurrency(share, currency) : '—'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {mode === 'percentage' && (
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Percentage Shares</Text>
            <TouchableOpacity onPress={handleAutoFillEqualPercent}>
              <Text style={styles.helperLink}>Even Split %</Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.balanceBanner,
              Math.abs(100 - totalPctEntered) <= 0.05
                ? styles.balanceBannerOk
                : styles.balanceBannerWarn,
            ]}
          >
            <Text style={styles.balanceBannerText}>
              Total: {totalPctEntered}% / 100%
            </Text>
          </View>

          {participants.map((p) => {
            const share = calculation.splits.find((s) => s.memberId === p.id)?.amount ?? 0;
            return (
              <View key={p.id} style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.splitPersonName}>{p.name}</Text>
                  <Text style={styles.splitSubAmt}>
                    {formatCurrency(share, currency)}
                  </Text>
                </View>
                <View style={styles.smallInputBox}>
                  <TextInput
                    style={styles.smallInput}
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={percentages[p.id] || ''}
                    onChangeText={(val) =>
                      setPercentages((prev) => ({ ...prev, [p.id]: val }))
                    }
                  />
                  <Text style={styles.unitSuffix}>%</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {mode === 'custom' && (
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Custom Amounts</Text>
            <TouchableOpacity onPress={handleDistributeRemainingCustom}>
              <Text style={styles.helperLink}>Split Remaining</Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.balanceBanner,
              calculation.isValid ? styles.balanceBannerOk : styles.balanceBannerWarn,
            ]}
          >
            <Text style={styles.balanceBannerText}>
              Allocated: {formatCurrency(calculation.totalAllocated, currency)} · Remaining:{' '}
              {formatCurrency(calculation.remaining, currency)}
            </Text>
          </View>

          {participants.map((p) => (
            <View key={p.id} style={styles.splitRow}>
              <Text style={[styles.splitPersonName, { flex: 1 }]}>{p.name}</Text>
              <View style={styles.smallInputBox}>
                <Text style={styles.unitPrefix}>{currency}</Text>
                <TextInput
                  style={styles.smallInput}
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={customAmounts[p.id] || ''}
                  onChangeText={(val) =>
                    setCustomAmounts((prev) => ({ ...prev, [p.id]: val }))
                  }
                />
              </View>
            </View>
          ))}
        </View>
      )}

      {mode === 'itemized' && (
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Bill Items</Text>
            <TouchableOpacity style={styles.addItemBtn} onPress={handleAddItem}>
              <Plus color={COLORS.white} size={14} />
              <Text style={styles.addItemBtnText}>Add Item</Text>
            </TouchableOpacity>
          </View>

          {items.map((item, idx) => (
            <View key={item.id} style={styles.itemBox}>
              <View style={styles.itemTopRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  placeholder={`Item ${idx + 1} (e.g. Pizza)`}
                  placeholderTextColor="#94A3B8"
                  value={item.name}
                  onChangeText={(txt) =>
                    setItems((prev) =>
                      prev.map((it) => (it.id === item.id ? { ...it, name: txt } : it))
                    )
                  }
                />
                <View style={[styles.smallInputBox, { width: 100 }]}>
                  <TextInput
                    style={styles.smallInput}
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={itemAmountText[item.id] ?? (item.amount ? String(item.amount) : '')}
                    onChangeText={(txt) => {
                      setItemAmountText((prev) => ({ ...prev, [item.id]: txt }));
                      const num = Math.max(0, parseFloat(txt) || 0);
                      setItems((prev) =>
                        prev.map((it) => (it.id === item.id ? { ...it, amount: num } : it))
                      );
                    }}
                  />
                </View>
                {items.length > 1 && (
                  <TouchableOpacity
                    onPress={() => setItems((prev) => prev.filter((it) => it.id !== item.id))}
                    style={{ padding: 6 }}
                  >
                    <Trash2 color={COLORS.danger} size={16} />
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.itemAssignRow}>
                <TouchableOpacity
                  style={[
                    styles.assignChip,
                    item.assignedMemberIds.length === participants.length &&
                      styles.assignChipActive,
                  ]}
                  onPress={() =>
                    setItems((prev) =>
                      prev.map((it) =>
                        it.id === item.id
                          ? {
                              ...it,
                              assignedMemberIds:
                                it.assignedMemberIds.length === participants.length
                                  ? []
                                  : participants.map((p) => p.id),
                            }
                          : it
                      )
                    )
                  }
                >
                  <Text
                    style={[
                      styles.assignChipText,
                      item.assignedMemberIds.length === participants.length &&
                        styles.assignChipTextActive,
                    ]}
                  >
                    All
                  </Text>
                </TouchableOpacity>

                {participants.map((p) => {
                  const assigned = item.assignedMemberIds.includes(p.id);
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.assignChip, assigned && styles.assignChipActive]}
                      onPress={() => handleToggleItemMember(item.id, p.id)}
                    >
                      <Text
                        style={[
                          styles.assignChipText,
                          assigned && styles.assignChipTextActive,
                        ]}
                      >
                        {p.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}

          {/* Optional Tax & Tip */}
          <View style={styles.extrasRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.subLabel}>Tax / GST</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={taxInput}
                onChangeText={setTaxInput}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.subLabel}>Tip / Service</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={tipInput}
                onChangeText={setTipInput}
              />
            </View>
          </View>
        </View>
      )}

      {/* Live Result Breakdown */}
      <View style={styles.resultCard}>
        <View style={styles.cardHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkles color={COLORS.primary} size={17} />
            <Text style={styles.cardTitle}>Split Breakdown</Text>
          </View>
          <Text style={styles.resultTotal}>
            {formatCurrency(effectiveTotal, currency)}
          </Text>
        </View>

        {calculation.error && (
          <Text style={styles.errorText}>{calculation.error}</Text>
        )}

        {calculation.splits.map((sp) => {
          const isPayer = paidBy?.id === sp.memberId;
          return (
            <View key={sp.memberId} style={styles.resultRow}>
              <View>
                <Text style={styles.resultName}>
                  {sp.memberName} {isPayer ? '(Paid)' : ''}
                </Text>
                {!isPayer && paidBy && (
                  <Text style={styles.resultOwes}>Owes {paidBy.name}</Text>
                )}
              </View>
              <Text style={styles.resultAmt}>
                {formatCurrency(sp.amount, currency)}
              </Text>
            </View>
          );
        })}

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.shareBtn}
            onPress={handleShareSummary}
            activeOpacity={0.8}
          >
            <Share2 color={COLORS.primaryDark} size={16} />
            <Text style={styles.shareBtnText}>Share Summary</Text>
          </TouchableOpacity>

          {canSaveToTrip && (
            <TouchableOpacity
              style={[
                styles.saveBtn,
                (!calculation.isValid || saving) && styles.saveBtnDisabled,
              ]}
              onPress={handleSave}
              disabled={!calculation.isValid || saving}
              activeOpacity={0.8}
            >
              <Save color={COLORS.white} size={16} />
              <Text style={styles.saveBtnText}>
                {saving ? 'Saving...' : 'Save to Trip'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingVertical: 16,
    paddingBottom: 40,
  },
  tabletConstrain: {
    maxWidth: 700,
    width: '100%',
    alignSelf: 'center',
  },
  modeGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modePillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  modePillTextActive: {
    color: COLORS.white,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  input: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 10,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  currencyTag: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primary,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    paddingVertical: 10,
  },
  itemizedTotalBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  itemizedTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  itemizedTotalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  chipScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  catChipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  addPersonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  addIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  personChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondaryText,
    marginBottom: 6,
  },
  helperLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceSubtle,
  },
  splitRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  splitPersonName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  splitPreviewAmt: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  splitSubAmt: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  smallInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    width: 96,
    height: 38,
  },
  smallInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'right',
  },
  unitPrefix: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondaryText,
    marginRight: 4,
  },
  unitSuffix: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondaryText,
    marginLeft: 4,
  },
  balanceBanner: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  balanceBannerOk: {
    backgroundColor: '#DCFCE7',
  },
  balanceBannerWarn: {
    backgroundColor: '#FEF3C7',
  },
  balanceBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  addItemBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  itemBox: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  itemAssignRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  assignChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  assignChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  assignChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  assignChipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  extrasRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  resultCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.28)',
  },
  resultTotal: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#D97706',
    marginBottom: 8,
  },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceSubtle,
  },
  resultName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  resultOwes: {
    fontSize: 11,
    color: COLORS.secondaryText,
    marginTop: 1,
  },
  resultAmt: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
  },
  shareBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.white,
  },
});
