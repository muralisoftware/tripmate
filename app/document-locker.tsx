import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {
  FileText,
  Image as ImageIcon,
  Plus,
  Search,
  Lock,
  Share2,
  Trash2,
  X,
  Camera,
  FolderOpen,
  ShieldCheck,
  Plane,
  Hotel,
  CreditCard,
  Train,
  FileCheck2,
  Check,
} from 'lucide-react-native';
import { COLORS } from '../src/constants/colors';
import { Header } from '../src/components/common/Header';
import { PinLockScreen } from '../src/components/common/PinLockScreen';
import { isPinEnabled } from '../src/services/pinService';
import { getTrips } from '../src/services/tripService';
import {
  getDocuments,
  addDocument,
  deleteDocument,
  importDocumentFile,
  shareOrOpenDocument,
  formatFileSize,
} from '../src/services/documentService';
import { DocumentCategory, LockerDocument } from '../src/types/document';
import { Trip } from '../src/types/trip';

const DOC_CATEGORIES: DocumentCategory[] = [
  'Flight Ticket',
  'Hotel Confirmation',
  'Passport / ID',
  'Visa / Insurance',
  'Train / Bus',
  'Other',
];

function getCategoryIcon(cat: DocumentCategory, color: string) {
  switch (cat) {
    case 'Flight Ticket':
      return <Plane color={color} size={18} />;
    case 'Hotel Confirmation':
      return <Hotel color={color} size={18} />;
    case 'Passport / ID':
      return <CreditCard color={color} size={18} />;
    case 'Visa / Insurance':
      return <FileCheck2 color={color} size={18} />;
    case 'Train / Bus':
      return <Train color={color} size={18} />;
    default:
      return <FileText color={color} size={18} />;
  }
}

export default function DocumentLockerScreen() {
  const router = useRouter();
  const { tripId: paramTripId } = useLocalSearchParams<{ tripId?: string }>();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<LockerDocument[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory | 'All'>('All');
  const [selectedTripFilter, setSelectedTripFilter] = useState<string | 'All'>(
    paramTripId || 'All'
  );

  // PIN vault gate
  const [vaultLocked, setVaultLocked] = useState(false);
  const [pinActive, setPinActive] = useState(false);

  // Add Document Modal
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('Flight Ticket');
  const [docTripId, setDocTripId] = useState<string | undefined>(paramTripId || undefined);
  const [docReference, setDocReference] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [pickedFile, setPickedFile] = useState<{
    uri: string;
    name: string;
    mimeType: string;
    size?: number;
    isImage: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // Preview Modal
  const [previewDoc, setPreviewDoc] = useState<LockerDocument | null>(null);

  useEffect(() => {
    isPinEnabled()
      .then((enabled) => {
        setPinActive(enabled);
        if (enabled) setVaultLocked(true);
      })
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [docs, tripsData] = await Promise.all([getDocuments(), getTrips()]);
      setDocuments(docs);
      setTrips(tripsData);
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

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return documents.filter((doc) => {
      if (selectedCategory !== 'All' && doc.category !== selectedCategory) return false;
      if (selectedTripFilter !== 'All' && doc.tripId !== selectedTripFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        (doc.referenceNumber || '').toLowerCase().includes(q) ||
        doc.category.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q)
      );
    });
  }, [documents, selectedCategory, selectedTripFilter, searchQuery]);

  const handleOpenAddModal = () => {
    setDocTitle('');
    setDocCategory('Flight Ticket');
    setDocTripId(selectedTripFilter !== 'All' ? selectedTripFilter : undefined);
    setDocReference('');
    setDocNotes('');
    setPickedFile(null);
    setAddModalVisible(true);
  };

  const handlePickFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', '*/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const asset = res.assets[0];
      const mime = asset.mimeType || 'application/octet-stream';
      const isImg = mime.startsWith('image/');
      setPickedFile({
        uri: asset.uri,
        name: asset.name || 'document',
        mimeType: mime,
        size: asset.size,
        isImage: isImg,
      });
      if (!docTitle.trim() && asset.name) {
        setDocTitle(asset.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Could not pick document.');
    }
  };

  const handlePickImage = async (useCamera: boolean) => {
    try {
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission Needed', 'Camera access is required to scan a document.');
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          quality: 0.9,
        });
        if (res.canceled || !res.assets || res.assets.length === 0) return;
        const asset = res.assets[0];
        setPickedFile({
          uri: asset.uri,
          name: asset.fileName || `scan_${Date.now()}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.fileSize,
          isImage: true,
        });
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission Needed', 'Photo library access is required.');
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.9,
        });
        if (res.canceled || !res.assets || res.assets.length === 0) return;
        const asset = res.assets[0];
        setPickedFile({
          uri: asset.uri,
          name: asset.fileName || `ticket_${Date.now()}.jpg`,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.fileSize,
          isImage: true,
        });
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Could not select image.');
    }
  };

  const handleSaveDocument = async () => {
    if (!docTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter a title (e.g., IndiGo Flight 6E-204).');
      return;
    }
    if (!pickedFile) {
      Alert.alert('No File Selected', 'Please attach a PDF, screenshot, or photo.');
      return;
    }

    setSaving(true);
    try {
      const localUri = await importDocumentFile(pickedFile.uri, pickedFile.name);
      const now = new Date().toISOString();
      const newDoc: LockerDocument = {
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tripId: docTripId,
        title: docTitle.trim(),
        category: docCategory,
        referenceNumber: docReference.trim() || undefined,
        fileName: pickedFile.name,
        mimeType: pickedFile.mimeType,
        fileSize: pickedFile.size,
        localUri,
        isImage: pickedFile.isImage,
        notes: docNotes.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      await addDocument(newDoc);
      setAddModalVisible(false);
      await loadData();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to save document offline.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (doc: LockerDocument) => {
    Alert.alert('Delete Document', `Remove "${doc.title}" from your offline locker?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteDocument(doc.id);
          if (previewDoc?.id === doc.id) setPreviewDoc(null);
          await loadData();
        },
      },
    ]);
  };

  const handleOpenOrShare = async (doc: LockerDocument) => {
    try {
      await shareOrOpenDocument(doc);
    } catch (err) {
      console.error(err);
      Alert.alert('Unable to Open', 'Sharing is not supported on this device.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Header
        title="Document Locker"
        subtitle="Offline tickets, hotels & IDs"
        onBack={() => router.back()}
        rightAction={
          <View style={styles.headerActions}>
            {pinActive && (
              <TouchableOpacity
                style={styles.lockBtn}
                onPress={() => setVaultLocked(true)}
                activeOpacity={0.8}
              >
                <Lock color={COLORS.primaryDark} size={17} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.addHeaderBtn}
              onPress={handleOpenAddModal}
              activeOpacity={0.85}
            >
              <Plus color={COLORS.white} size={18} />
              <Text style={styles.addHeaderText}>Add</Text>
            </TouchableOpacity>
          </View>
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
          {/* Security Banner */}
          <View style={styles.securityCard}>
            <ShieldCheck color={COLORS.primary} size={18} />
            <Text style={styles.securityText}>
              {pinActive
                ? 'Vault protected with your 4-digit PIN. Files are stored offline on this device.'
                : 'Stored offline on your device. Enable App PIN Lock in Profile for extra vault security.'}
            </Text>
          </View>

          {/* Search */}
          <View style={styles.searchBar}>
            <Search color={COLORS.primary} size={17} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search tickets, PNR, hotel name..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X color={COLORS.secondaryText} size={16} />
              </TouchableOpacity>
            )}
          </View>

          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {(['All', ...DOC_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Trip Filter Chips */}
          {trips.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              <TouchableOpacity
                style={[
                  styles.tripChip,
                  selectedTripFilter === 'All' && styles.tripChipActive,
                ]}
                onPress={() => setSelectedTripFilter('All')}
              >
                <Text
                  style={[
                    styles.tripChipText,
                    selectedTripFilter === 'All' && styles.tripChipTextActive,
                  ]}
                >
                  All Trips
                </Text>
              </TouchableOpacity>
              {trips.map((t) => {
                const active = selectedTripFilter === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.tripChip, active && styles.tripChipActive]}
                    onPress={() => setSelectedTripFilter(t.id)}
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
          )}

          {/* Documents List */}
          {filteredDocuments.length > 0 ? (
            filteredDocuments.map((doc) => {
              const linkedTrip = trips.find((t) => t.id === doc.tripId);
              return (
                <TouchableOpacity
                  key={doc.id}
                  style={styles.docCard}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (doc.isImage) {
                      setPreviewDoc(doc);
                    } else {
                      handleOpenOrShare(doc);
                    }
                  }}
                >
                  <View style={styles.docIconBox}>
                    {getCategoryIcon(doc.category, COLORS.primaryDark)}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.docTitle} numberOfLines={1}>
                      {doc.title}
                    </Text>
                    <Text style={styles.docMeta} numberOfLines={1}>
                      {doc.category}
                      {doc.referenceNumber ? ` · Ref: ${doc.referenceNumber}` : ''}
                    </Text>
                    <View style={styles.docTagsRow}>
                      <View style={styles.fileBadge}>
                        <Text style={styles.fileBadgeText}>
                          {doc.isImage ? 'IMAGE' : 'FILE'}
                          {doc.fileSize ? ` · ${formatFileSize(doc.fileSize)}` : ''}
                        </Text>
                      </View>
                      {linkedTrip && (
                        <View style={styles.tripTagBadge}>
                          <Text style={styles.tripTagText} numberOfLines={1}>
                            {linkedTrip.title}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View style={styles.docActions}>
                    <TouchableOpacity
                      style={styles.iconActionBtn}
                      onPress={() => handleOpenOrShare(doc)}
                    >
                      <Share2 color={COLORS.primaryDark} size={16} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.iconActionBtn, { backgroundColor: '#FEE2E2' }]}
                      onPress={() => handleDelete(doc)}
                    >
                      <Trash2 color={COLORS.danger} size={16} />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <FolderOpen color={COLORS.primary} size={30} />
              </View>
              <Text style={styles.emptyTitle}>Your Locker is Empty</Text>
              <Text style={styles.emptyDesc}>
                Save offline copies of boarding passes, hotel confirmations, visas, and IDs so they are always ready without internet.
              </Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={handleOpenAddModal}
                activeOpacity={0.85}
              >
                <Plus color={COLORS.white} size={16} />
                <Text style={styles.emptyBtnText}>Add First Document</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      {/* Add Document Modal */}
      <Modal
        visible={addModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAddModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Offline Document</Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                <X color={COLORS.secondaryText} size={22} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Source Pickers */}
              <Text style={styles.fieldLabel}>1. Choose File or Photo *</Text>
              <View style={styles.pickerRow}>
                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={handlePickFile}
                  activeOpacity={0.8}
                >
                  <FileText color={COLORS.primaryDark} size={18} />
                  <Text style={styles.pickerBtnText}>PDF / File</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={() => handlePickImage(false)}
                  activeOpacity={0.8}
                >
                  <ImageIcon color={COLORS.primaryDark} size={18} />
                  <Text style={styles.pickerBtnText}>Gallery</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.pickerBtn}
                  onPress={() => handlePickImage(true)}
                  activeOpacity={0.8}
                >
                  <Camera color={COLORS.primaryDark} size={18} />
                  <Text style={styles.pickerBtnText}>Camera</Text>
                </TouchableOpacity>
              </View>

              {pickedFile && (
                <View style={styles.pickedBanner}>
                  <Check color="#059669" size={16} />
                  <Text style={styles.pickedText} numberOfLines={1}>
                    {pickedFile.name}
                    {pickedFile.size ? ` (${formatFileSize(pickedFile.size)})` : ''}
                  </Text>
                </View>
              )}

              <Text style={styles.fieldLabel}>2. Document Title *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. IndiGo Flight Ticket, Taj Hotel Voucher"
                placeholderTextColor="#94A3B8"
                value={docTitle}
                onChangeText={setDocTitle}
              />

              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.catGrid}>
                {DOC_CATEGORIES.map((cat) => {
                  const active = docCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catOption, active && styles.catOptionActive]}
                      onPress={() => setDocCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catOptionText,
                          active && styles.catOptionTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Booking / PNR / Ref # (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. PNR AB12CD"
                placeholderTextColor="#94A3B8"
                value={docReference}
                onChangeText={setDocReference}
              />

              {trips.length > 0 && (
                <>
                  <Text style={styles.fieldLabel}>Link to Trip (Optional)</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filterRow}
                  >
                    <TouchableOpacity
                      style={[
                        styles.tripChip,
                        !docTripId && styles.tripChipActive,
                      ]}
                      onPress={() => setDocTripId(undefined)}
                    >
                      <Text
                        style={[
                          styles.tripChipText,
                          !docTripId && styles.tripChipTextActive,
                        ]}
                      >
                        General
                      </Text>
                    </TouchableOpacity>
                    {trips.map((t) => {
                      const active = docTripId === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.tripChip, active && styles.tripChipActive]}
                          onPress={() => setDocTripId(t.id)}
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
                </>
              )}

              <Text style={styles.fieldLabel}>Notes (Optional)</Text>
              <TextInput
                style={[styles.modalInput, { minHeight: 68, textAlignVertical: 'top' }]}
                placeholder="Check-in time, gate, or emergency info..."
                placeholderTextColor="#94A3B8"
                multiline
                value={docNotes}
                onChangeText={setDocNotes}
              />

              <TouchableOpacity
                style={[styles.saveDocBtn, saving && { opacity: 0.6 }]}
                onPress={handleSaveDocument}
                disabled={saving}
                activeOpacity={0.85}
              >
                <Text style={styles.saveDocBtnText}>
                  {saving ? 'Saving Offline...' : 'Save to Document Locker'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Fullscreen Image Preview Modal */}
      <Modal
        visible={Boolean(previewDoc)}
        animationType="fade"
        transparent={false}
        onRequestClose={() => setPreviewDoc(null)}
      >
        <SafeAreaView style={styles.previewSafe} edges={['top', 'bottom']}>
          <View style={styles.previewHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {previewDoc?.title}
              </Text>
              {previewDoc?.referenceNumber ? (
                <Text style={styles.previewSub}>
                  Ref: {previewDoc.referenceNumber}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.previewActionBtn}
              onPress={() => previewDoc && handleOpenOrShare(previewDoc)}
            >
              <Share2 color={COLORS.white} size={18} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.previewActionBtn}
              onPress={() => setPreviewDoc(null)}
            >
              <X color={COLORS.white} size={20} />
            </TouchableOpacity>
          </View>

          {previewDoc && (
            <Image
              source={{ uri: previewDoc.localUri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          )}

          {previewDoc?.notes ? (
            <View style={styles.previewNotesBox}>
              <Text style={styles.previewNotesText}>{previewDoc.notes}</Text>
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* Vault PIN Gate */}
      <PinLockScreen
        visible={vaultLocked}
        mode="unlock"
        onSuccess={() => setVaultLocked(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lockBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 13,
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
  securityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  securityText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
    lineHeight: 17,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  filterChipTextActive: {
    color: COLORS.white,
  },
  tripChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tripChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  tripChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  tripChipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  docIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  docMeta: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginTop: 2,
  },
  docTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  fileBadge: {
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  fileBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.secondaryText,
  },
  tripTagBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    maxWidth: 140,
  },
  tripTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0369A1',
  },
  docActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 14,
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
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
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
  pickerRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  pickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 11,
    borderRadius: 12,
  },
  pickerBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  pickedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 6,
  },
  pickedText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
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
    marginBottom: 6,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  catOption: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catOptionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  catOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.secondaryText,
  },
  catOptionTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  saveDocBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 12,
  },
  saveDocBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
  previewSafe: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.white,
  },
  previewSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  previewActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    flex: 1,
    width: '100%',
  },
  previewNotesBox: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    margin: 16,
    padding: 12,
    borderRadius: 12,
  },
  previewNotesText: {
    fontSize: 13,
    color: '#E2E8F0',
  },
});
