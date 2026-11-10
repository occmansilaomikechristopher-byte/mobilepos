// @ts-nocheck
import React, {useEffect, useMemo, useState} from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    Image,
    Modal,
    TextInput,
    TouchableOpacity,
    Alert,
    RefreshControl,
    Platform,
} from 'react-native';
import {Picker} from '@react-native-picker/picker';
import DocumentPicker from 'react-native-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {TextComponent} from '../../components';
import {API_URL} from '../../utils/constant';
import {
    fetchPosProducts,
    fetchPosDamageHistory,
    savePosDamageItem,
    deletePosDamageItem,
    approvePosDamageItem,
} from '../../utils/posService';
import axiosConfig from '../../utils/axiosConfig';

const STORAGE_KEY = 'pos_damage_items';

const formatDateTime = value => {
    if (!value) return 'Date unavailable';

    const rawValue = String(value);
    const normalizedValue = rawValue.includes(' ') && !rawValue.includes('T')
        ? `${rawValue.replace(' ', 'T')}Z`
        : rawValue;
    const date = new Date(normalizedValue);

    if (Number.isNaN(date.getTime())) return 'Date unavailable';

    return date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
};

const emptyForm = {
    item_name: '',
    manual_item_name: '',
    quantity: '1',
    reason: '',
    image: null,
};

const POSDamageTab = ({onStockChanged}) => {
    const [items, setItems] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [successModalVisible, setSuccessModalVisible] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [deleteModalVisible, setDeleteModalVisible] = useState(false);
    const [deleteTargetId, setDeleteTargetId] = useState(null);
    const [fixingId, setFixingId] = useState(null);
    const [pictureModalVisible, setPictureModalVisible] = useState(false);
    const [selectedPictureUri, setSelectedPictureUri] = useState(null);
    const [form, setForm] = useState(emptyForm);

    const loadItems = async () => {
        try {
            const branchId = Number(await AsyncStorage.getItem('branch_id')) || 0;
            const serverItems = await fetchPosDamageHistory(branchId);
            const historyItems = serverItems.map(item => ({
                ...item,
                id: String(item.server_id),
                reason: item.description || 'No reason provided',
            }));
            setItems(historyItems);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(historyItems));
        } catch (error) {
            console.error('Failed to load damage history:', error);
            setItems([]);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([]));
        } finally {
            setLoading(false);
        }
    };

    const loadProducts = async () => {
        try {
            const branchId =
                Number(await AsyncStorage.getItem('branch_id')) || 0;
            const data = await fetchPosProducts(branchId);
            setProducts(data);
        } catch (error) {
            console.error('Failed to load products for damage tab:', error);
            setProducts([]);
        }
    };

    useEffect(() => {
        loadItems();
        loadProducts();
    }, []);

    const persistItems = async nextItems => {
        setItems(nextItems);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
    };

    const openComposer = () => {
        setForm({...emptyForm});
        setModalVisible(true);
    };

    const pickDamageImage = async () => {
        try {
            const file = await DocumentPicker.pickSingle({
                type: [DocumentPicker.types.images],
                copyTo: 'cachesDirectory',
            });
            setForm(prev => ({...prev, image: file}));
        } catch (error) {
            if (!DocumentPicker.isCancel(error)) {
                Alert.alert('Picture unavailable', 'Unable to select a picture.');
            }
        }
    };

    const saveItem = async () => {
        const selectedProductId =
            form.item_name === '__other__' ? 0 : Number(form.item_name);
        const selectedProduct = products.find(
            product => Number(product.id) === selectedProductId,
        );
        const itemName = (
            form.item_name === '__other__'
                ? form.manual_item_name
                : selectedProduct?.product_name || ''
        ).trim();
        const reason = form.reason.trim();
        const quantity = Number(form.quantity);

        if (!itemName) {
            Alert.alert(
                'Missing item',
                'Please select a product or enter the damaged item name.',
            );
            return;
        }

        if (!Number.isFinite(quantity) || quantity <= 0) {
            Alert.alert('Invalid quantity', 'Quantity must be at least 1.');
            return;
        }

        const normalizedItemName = itemName.toLowerCase();
        const duplicateItem = items.find(item => {
            const isFixed = ['Approved', 'Resolved'].includes(item.status);
            const sameItem =
                (selectedProductId > 0 && Number(item.product_id) === selectedProductId) ||
                (selectedProductId <= 0 && String(item.item_name || '').trim().toLowerCase() === normalizedItemName);
            return sameItem && !isFixed;
        });
        if (duplicateItem) {
            Alert.alert(
                'Damage item already exists',
                'This item already has an active damage record. Add another one after the existing damage is fixed.',
            );
            return;
        }

        try {
            let branchId = Number(await AsyncStorage.getItem('branch_id')) || 0;
            const storedCashierId = await AsyncStorage.getItem('userid');
            const fallbackCashierId = await AsyncStorage.getItem('user_id');
            const cashierId = Number(storedCashierId || fallbackCashierId) || 0;

            if (branchId <= 0) {
                const storedBranchName = (
                    (await AsyncStorage.getItem('branch_name')) ||
                    (await AsyncStorage.getItem('site_name')) ||
                    ''
                ).trim().toLowerCase();
                const storedBranchCode = (
                    (await AsyncStorage.getItem('branch_code')) ||
                    (await AsyncStorage.getItem('site_code')) ||
                    ''
                ).trim().toLowerCase();
                if (storedBranchName || storedBranchCode) {
                    const branchesResponse = await axiosConfig.get('?action=mobile-get-branches');
                    const branchList = branchesResponse?.data?.data || branchesResponse?.data || [];
                    const matchedBranch = branchList.find(branch =>
                        (storedBranchName && String(branch.branch_name || '').trim().toLowerCase() === storedBranchName) ||
                        (storedBranchCode && String(branch.branch_code || '').trim().toLowerCase() === storedBranchCode),
                    );
                    branchId = Number(matchedBranch?.id) || 0;
                    if (branchId > 0) {
                        await AsyncStorage.setItem('branch_id', String(branchId));
                    }
                }
            }

            if (cashierId <= 0) {
                Alert.alert(
                    'Sign-in required',
                    'Your cashier session is missing. Please sign out and sign in again, then try saving the damage item.',
                );
                return;
            }
            const result = await savePosDamageItem({
                branch_id: branchId,
                cashier_id: cashierId,
                product_id: selectedProductId > 0 ? selectedProductId : undefined,
                item_name: itemName,
                quantity,
                description: reason || 'No reason provided',
                image: form.image,
            });

            if (result?.result) {
                if (Number(result.branch_id) > 0) {
                    await AsyncStorage.setItem('branch_id', String(result.branch_id));
                }
                await loadItems();
                onStockChanged?.();
                setSuccessMessage(result.message || 'Damage item saved successfully.');
                setSuccessModalVisible(true);
            } else {
                Alert.alert(
                    'Damage item not saved',
                    result?.message || 'Unable to save the damage item to the database.',
                );
            }
        } catch (error) {
            console.error('Failed to push damaged item to server:', error);
            Alert.alert(
                'Damage item not saved',
                'Unable to save the damage item to the database. Please try again.',
            );
        }

        setModalVisible(false);
    };

    const deleteItem = async id => {
        const itemToDelete = items.find(item => item.id === id);
        let stockWasRestored = false;
        if (itemToDelete?.server_id) {
            const response = await deletePosDamageItem({damage_id: itemToDelete.server_id});
            if (!response?.result) {
                Alert.alert(
                    'Delete failed',
                    response?.message || 'Unable to delete damage item from the server.',
                );
                return;
            }
            stockWasRestored = true;
        }

        const nextItems = items.filter(item => item.id !== id);
        await persistItems(nextItems);
        if (stockWasRestored) {
            onStockChanged?.();
        }
    };

    const confirmDeleteItem = id => {
        setDeleteTargetId(id);
        setDeleteModalVisible(true);
    };

    const handleDeleteConfirmed = async () => {
        if (!deleteTargetId) return;
        await deleteItem(deleteTargetId);
        setDeleteModalVisible(false);
        setDeleteTargetId(null);
    };

    const markAsFixed = async item => {
        if (
            fixingId === item.id ||
            item.status === 'Approved' ||
            item.status === 'Resolved'
        ) {
            return;
        }

        if (!item.server_id) {
            const nextItems = items.map(currentItem =>
                currentItem.id === item.id
                    ? {...currentItem, status: 'Resolved', locally_fixed: true}
                    : currentItem,
            );
            await persistItems(nextItems);
            setSuccessMessage('Damage item marked as fixed on this device.');
            setSuccessModalVisible(true);
            return;
        }

        setFixingId(item.id);
        try {
            const response = await approvePosDamageItem({
                damage_id: Number(item.server_id),
            });
            if (!response?.result) {
                Alert.alert('Unable to update', response?.message || 'Unable to mark this item as fixed.');
                return;
            }

            const nextItems = items.map(currentItem =>
                currentItem.id === item.id
                    ? {...currentItem, status: 'Approved'}
                    : currentItem,
            );
            await persistItems(nextItems);
            setSuccessMessage('Damage item marked as fixed.');
            setSuccessModalVisible(true);
        } catch (error) {
            Alert.alert('Unable to update', 'Unable to mark this item as fixed.');
        } finally {
            setFixingId(null);
        }
    };

    const cancelDelete = () => {
        setDeleteModalVisible(false);
        setDeleteTargetId(null);
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadItems();
        setRefreshing(false);
    };

    const damageCounts = useMemo(
        () => ({
            total: items.length,
            pending: items.filter(item =>
                !['Approved', 'Resolved'].includes(item.status),
            ).length,
            fixed: items.filter(item =>
                ['Approved', 'Resolved'].includes(item.status),
            ).length,
        }),
        [items],
    );

    const getImageUri = imagePath => {
        if (!imagePath) return null;
        if (
            imagePath.startsWith('http://') ||
            imagePath.startsWith('https://') ||
            imagePath.startsWith('file://') ||
            imagePath.startsWith('content://')
        ) {
            return imagePath;
        }
        return `${API_URL}${imagePath.replace(/^\/+/, '')}`;
    };

    const openPicturePreview = imagePath => {
        const imageUri = getImageUri(imagePath);
        if (!imageUri) return;
        setSelectedPictureUri(imageUri);
        setPictureModalVisible(true);
    };

    const renderItemCard = item => {
        const isFixed = item.status === 'Approved' || item.status === 'Resolved';
        const imageUri = getImageUri(item.image_path);

        return (
            <View key={item.id} style={styles.itemCard}>
                {/* Header row: Icon, Name, Qty, Status Pill & Delete Button */}
                <View style={styles.itemTopRow}>
                    <View style={styles.itemBadge}>
                        <MaterialCommunityIcons
                            name="cube-off-outline"
                            size={18}
                            color="#0f766e"
                        />
                    </View>
                    <View style={{flex: 1}}>
                        <TextComponent style={styles.itemName}>
                            {item.item_name}
                        </TextComponent>
                        <View style={styles.metaRow}>
                            <View style={styles.qtyBadge}>
                                <TextComponent style={styles.qtyText}>
                                    Qty: {item.quantity}
                                </TextComponent>
                            </View>
                            <TextComponent style={styles.metaDot}>•</TextComponent>
                            <TextComponent style={styles.metaDate}>
                                {formatDateTime(item.created_at)}
                            </TextComponent>
                        </View>
                    </View>
                    <View style={styles.cardTopActions}>
                        <View
                            style={[
                                styles.statusPill,
                                isFixed ? styles.statusPillFixed : styles.statusPillPending,
                            ]}>
                            <View
                                style={[
                                    styles.statusDot,
                                    isFixed ? styles.statusDotFixed : styles.statusDotPending,
                                ]}
                            />
                            <TextComponent
                                style={[
                                    styles.statusPillText,
                                    isFixed ? styles.statusTextFixed : styles.statusTextPending,
                                ]}>
                                {isFixed ? 'Fixed' : 'Pending'}
                            </TextComponent>
                        </View>
                        <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => confirmDeleteItem(item.id)}
                            activeOpacity={0.7}>
                            <MaterialCommunityIcons
                                name="trash-can-outline"
                                size={18}
                                color="#ef4444"
                            />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Cashier & Reason block */}
                <View style={styles.reasonBox}>
                    <View style={styles.cashierRow}>
                        <MaterialCommunityIcons
                            name="account-outline"
                            size={14}
                            color="#64748b"
                        />
                        <TextComponent style={styles.cashierText}>
                            Reported by: {item.cashier_name || 'Cashier'}
                        </TextComponent>
                    </View>
                    <View style={styles.reasonContentRow}>
                        <TextComponent style={styles.reasonLabel}>
                            Reason:
                        </TextComponent>
                        <TextComponent style={styles.reasonText}>
                            {item.reason}
                        </TextComponent>
                    </View>
                </View>

                {/* Picture Preview Thumbnail if attached */}
                {imageUri && (
                    <TouchableOpacity
                        style={styles.imageWrapper}
                        activeOpacity={0.88}
                        onPress={() => openPicturePreview(item.image_path)}>
                        <Image
                            source={{uri: imageUri}}
                            style={styles.damageImage}
                            resizeMode="cover"
                        />
                        <View style={styles.pictureOverlayBadge}>
                            <MaterialCommunityIcons
                                name="camera-outline"
                                size={13}
                                color="#ffffff"
                            />
                            <TextComponent style={styles.pictureHint}>
                                View picture
                            </TextComponent>
                        </View>
                    </TouchableOpacity>
                )}

                {/* Fix Damage Button if not yet fixed */}
                {!isFixed && (
                    <TouchableOpacity
                        style={styles.fixedBtn}
                        onPress={() => markAsFixed(item)}
                        disabled={fixingId === item.id}
                        activeOpacity={0.8}>
                        <MaterialCommunityIcons
                            name={fixingId === item.id ? 'loading' : 'check-circle-outline'}
                            size={18}
                            color="#0f766e"
                        />
                        <TextComponent style={styles.fixedBtnText}>
                            {fixingId === item.id ? 'Updating...' : 'Mark as Fixed'}
                        </TextComponent>
                    </TouchableOpacity>
                )}
            </View>
        );
    };

    return (
        <View style={styles.screen}>
            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                stickyHeaderIndices={[1]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                    />
                }>
                {/* Child 0: Sleek Overview & 3-Metric Cards */}
                <View style={styles.overviewSection}>
                    <View style={styles.overviewCard}>
                        <View style={styles.overviewTop}>
                            <View style={styles.overviewIconWrap}>
                                <MaterialCommunityIcons
                                    name="alert-octagon-outline"
                                    size={20}
                                    color="#0f766e"
                                />
                            </View>
                            <View style={{flex: 1}}>
                                <TextComponent style={styles.overviewTitle}>
                                    Damaged Items Overview
                                </TextComponent>
                                <TextComponent style={styles.overviewSubtitle}>
                                    Track, report and resolve branch damages
                                </TextComponent>
                            </View>
                        </View>
                        <View style={styles.metricsStrip}>
                            <View style={styles.metricItem}>
                                <TextComponent style={styles.metricNumber}>
                                    {damageCounts.total}
                                </TextComponent>
                                <TextComponent style={styles.metricLabel}>
                                    Total
                                </TextComponent>
                            </View>
                            <View style={styles.metricDivider} />
                            <View style={styles.metricItem}>
                                <TextComponent
                                    style={[
                                        styles.metricNumber,
                                        {color: '#d97706'},
                                    ]}>
                                    {damageCounts.pending}
                                </TextComponent>
                                <TextComponent style={styles.metricLabel}>
                                    Pending
                                </TextComponent>
                            </View>
                            <View style={styles.metricDivider} />
                            <View style={styles.metricItem}>
                                <TextComponent
                                    style={[
                                        styles.metricNumber,
                                        {color: '#16a34a'},
                                    ]}>
                                    {damageCounts.fixed}
                                </TextComponent>
                                <TextComponent style={styles.metricLabel}>
                                    Fixed
                                </TextComponent>
                            </View>
                        </View>
                    </View>
                </View>

                {/* Child 1: Sticky Action Bar - Sticks to the very top when scrolling down! */}
                <View style={styles.stickyBar}>
                    <View style={styles.headingRow}>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
                            <TextComponent style={styles.sectionHeading}>
                                Damage Records
                            </TextComponent>
                            <View style={styles.countBadge}>
                                <TextComponent style={styles.countBadgeText}>
                                    {items.length} {items.length === 1 ? 'record' : 'records'}
                                </TextComponent>
                            </View>
                        </View>
                    </View>
                    <TouchableOpacity
                        style={styles.addBtn}
                        onPress={openComposer}
                        activeOpacity={0.85}>
                        <MaterialCommunityIcons
                            name="plus"
                            size={18}
                            color="#ffffff"
                        />
                        <TextComponent style={styles.addBtnText}>
                            Add damaged item
                        </TextComponent>
                    </TouchableOpacity>
                </View>

                {/* Child 2: Items List Container */}
                <View style={styles.itemsContainer}>
                    {items.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <MaterialCommunityIcons
                                name="package-variant-closed"
                                size={36}
                                color="#94a3b8"
                            />
                            <TextComponent style={styles.emptyTitle}>
                                No damaged items logged yet
                            </TextComponent>
                            <TextComponent style={styles.emptyText}>
                                Use "+ Add damaged item" to report a broken or damaged item.
                            </TextComponent>
                        </View>
                    ) : (
                        items.map(item => renderItemCard(item))
                    )}
                </View>
            </ScrollView>

            {/* Composer / Add Damage Item Modal */}
            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={styles.modalBackdrop}>
                    <View style={styles.modalBox}>
                        <View style={styles.modalHeader}>
                            <TextComponent style={styles.modalTitle}>
                                Add damaged item
                            </TextComponent>
                            <TouchableOpacity
                                style={styles.modalCloseBtn}
                                onPress={() => setModalVisible(false)}>
                                <MaterialCommunityIcons
                                    name="close"
                                    size={20}
                                    color="#64748b"
                                />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.inputWrap}>
                            <TextComponent style={styles.label}>
                                Product
                            </TextComponent>
                            <View style={styles.pickerWrap}>
                                <Picker
                                    selectedValue={form.item_name}
                                    onValueChange={value =>
                                        setForm(prev => ({
                                            ...prev,
                                            item_name: value,
                                            manual_item_name:
                                                value === '__other__'
                                                    ? prev.manual_item_name
                                                    : '',
                                        }))
                                    }
                                    style={styles.picker}>
                                    <Picker.Item
                                        label="Select a product"
                                        value=""
                                    />
                                    {products.map(product => (
                                        <Picker.Item
                                            key={product.id}
                                            label={product.product_name}
                                            value={product.id}
                                        />
                                    ))}
                                    <Picker.Item
                                        label="Other (enter manually)"
                                        value="__other__"
                                    />
                                </Picker>
                            </View>
                        </View>
                        {form.item_name === '__other__' && (
                            <TextInput
                                placeholder="Enter item name"
                                placeholderTextColor="#94a3b8"
                                value={form.manual_item_name}
                                onChangeText={text =>
                                    setForm(prev => ({
                                        ...prev,
                                        manual_item_name: text,
                                    }))
                                }
                                style={styles.input}
                            />
                        )}
                        <View style={styles.inputWrap}>
                            <TextComponent style={styles.label}>
                                Quantity
                            </TextComponent>
                            <TextInput
                                placeholder="Quantity"
                                placeholderTextColor="#94a3b8"
                                keyboardType="numeric"
                                value={form.quantity}
                                onChangeText={text =>
                                    setForm(prev => ({...prev, quantity: text}))
                                }
                                style={styles.input}
                            />
                        </View>
                        <View style={styles.inputWrap}>
                            <TextComponent style={styles.label}>
                                Reason for damage
                            </TextComponent>
                            <TextInput
                                placeholder="Explain damage (e.g. cracked during transit, scratched)"
                                placeholderTextColor="#94a3b8"
                                multiline
                                numberOfLines={3}
                                value={form.reason}
                                onChangeText={text =>
                                    setForm(prev => ({...prev, reason: text}))
                                }
                                style={[styles.input, styles.textArea]}
                            />
                        </View>

                        <TouchableOpacity
                            style={styles.pictureBtn}
                            onPress={pickDamageImage}
                            activeOpacity={0.8}>
                            <MaterialCommunityIcons
                                name="camera-plus-outline"
                                size={18}
                                color="#0f766e"
                            />
                            <TextComponent style={styles.pictureBtnText}>
                                {form.image ? 'Change damage picture' : 'Attach damage picture'}
                            </TextComponent>
                        </TouchableOpacity>
                        {form.image?.uri && (
                            <Image
                                source={{uri: form.image.uri}}
                                style={styles.selectedImage}
                                resizeMode="cover"
                            />
                        )}

                        <TouchableOpacity
                            style={styles.saveBtn}
                            onPress={saveItem}
                            activeOpacity={0.85}>
                            <TextComponent style={styles.saveBtnText}>
                                Save damaged item
                            </TextComponent>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Success Modal */}
            <Modal visible={successModalVisible} animationType="fade" transparent>
                <View style={styles.successModalBackdrop}>
                    <View style={styles.successModalBox}>
                        <View style={styles.successIconWrap}>
                            <MaterialCommunityIcons
                                name="check-circle"
                                size={40}
                                color="#16a34a"
                            />
                        </View>
                        <TextComponent style={styles.successModalTitle}>
                            Success
                        </TextComponent>
                        <TextComponent style={styles.successModalText}>
                            {successMessage}
                        </TextComponent>
                        <TouchableOpacity
                            style={styles.successModalButton}
                            onPress={() => setSuccessModalVisible(false)}
                            activeOpacity={0.85}>
                            <TextComponent style={styles.successModalButtonText}>
                                OK
                            </TextComponent>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Full Picture Preview Modal */}
            <Modal
                visible={pictureModalVisible}
                animationType="fade"
                transparent
                onRequestClose={() => setPictureModalVisible(false)}>
                <View style={styles.pictureModalBackdrop}>
                    <View style={styles.pictureModalBox}>
                        <View style={styles.pictureModalHeader}>
                            <TextComponent style={styles.pictureModalTitle}>
                                Damage Picture
                            </TextComponent>
                            <TouchableOpacity
                                onPress={() => setPictureModalVisible(false)}
                                style={styles.pictureCloseBtn}>
                                <MaterialCommunityIcons
                                    name="close"
                                    size={22}
                                    color="#fff"
                                />
                            </TouchableOpacity>
                        </View>
                        {selectedPictureUri && (
                            <Image
                                source={{uri: selectedPictureUri}}
                                style={styles.fullDamageImage}
                                resizeMode="contain"
                            />
                        )}
                    </View>
                </View>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal visible={deleteModalVisible} animationType="fade" transparent>
                <View style={styles.successModalBackdrop}>
                    <View style={styles.deleteModalBox}>
                        <View style={styles.deleteIconWrap}>
                            <MaterialCommunityIcons
                                name="alert-circle-outline"
                                size={38}
                                color="#ef4444"
                            />
                        </View>
                        <TextComponent style={styles.successModalTitle}>
                            Confirm Delete
                        </TextComponent>
                        <TextComponent style={styles.successModalText}>
                            Are you sure you want to remove this damaged item record?
                        </TextComponent>
                        <View style={styles.deleteModalActions}>
                            <TouchableOpacity
                                style={[styles.deleteModalButton, styles.cancelButton]}
                                onPress={cancelDelete}
                                activeOpacity={0.8}>
                                <TextComponent style={styles.cancelButtonText}>
                                    Cancel
                                </TextComponent>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.deleteModalButton, styles.confirmButton]}
                                onPress={handleDeleteConfirmed}
                                activeOpacity={0.8}>
                                <TextComponent style={styles.confirmButtonText}>
                                    Delete
                                </TextComponent>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    screen: {flex: 1, backgroundColor: '#ffffff'},
    scrollView: {flex: 1},
    scrollContent: {flexGrow: 1},

    // Overview Section
    overviewSection: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 4,
        backgroundColor: '#ffffff',
    },
    overviewCard: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        padding: 14,
        shadowColor: '#0f172a',
        shadowOpacity: 0.04,
        shadowRadius: 8,
        shadowOffset: {width: 0, height: 2},
        elevation: 1,
    },
    overviewTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 12,
    },
    overviewIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: '#ccfbf1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    overviewTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: '#0f172a',
    },
    overviewSubtitle: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 1,
    },
    metricsStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: '#f1f5f9',
    },
    metricItem: {
        flex: 1,
        alignItems: 'center',
    },
    metricNumber: {
        fontSize: 18,
        fontWeight: '800',
        color: '#0f766e',
    },
    metricLabel: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 2,
        fontWeight: '600',
    },
    metricDivider: {
        width: 1,
        height: 24,
        backgroundColor: '#e2e8f0',
    },

    // Sticky Action Bar
    stickyBar: {
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 10,
        zIndex: 10,
        elevation: 3,
        shadowColor: '#0f172a',
        shadowOpacity: 0.05,
        shadowRadius: 6,
        shadowOffset: {width: 0, height: 2},
    },
    headingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    sectionHeading: {
        fontSize: 16,
        fontWeight: '800',
        color: '#0f172a',
    },
    countBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
        backgroundColor: '#ccfbf1',
    },
    countBadgeText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#0f766e',
    },
    addBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0f766e',
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 16,
        gap: 6,
        width: '100%',
    },
    addBtnText: {
        color: '#ffffff',
        fontWeight: '700',
        fontSize: 14,
    },

    // Items List Container
    itemsContainer: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 24,
    },
    emptyBox: {
        marginTop: 36,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 30,
        borderRadius: 16,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    emptyTitle: {
        marginTop: 12,
        fontSize: 15,
        fontWeight: '700',
        color: '#0f172a',
    },
    emptyText: {
        marginTop: 4,
        color: '#64748b',
        fontSize: 13,
        textAlign: 'center',
    },

    // Item Card
    itemCard: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#a7f3d0',
        padding: 14,
        marginBottom: 12,
        shadowColor: '#0f172a',
        shadowOpacity: 0.04,
        shadowRadius: 8,
        shadowOffset: {width: 0, height: 2},
        elevation: 1,
    },
    itemTopRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    itemBadge: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#ccfbf1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    itemName: {
        fontSize: 15,
        fontWeight: '800',
        color: '#0f172a',
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 3,
        gap: 4,
    },
    qtyBadge: {
        backgroundColor: '#f1f5f9',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    qtyText: {
        fontSize: 11,
        fontWeight: '700',
        color: '#0f766e',
    },
    metaDot: {
        fontSize: 12,
        color: '#94a3b8',
    },
    metaDate: {
        fontSize: 11,
        color: '#64748b',
    },
    cardTopActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
        gap: 5,
    },
    statusPillPending: {
        backgroundColor: '#fef3c7',
    },
    statusPillFixed: {
        backgroundColor: '#dcfce7',
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusDotPending: {
        backgroundColor: '#d97706',
    },
    statusDotFixed: {
        backgroundColor: '#16a34a',
    },
    statusPillText: {
        fontSize: 11,
        fontWeight: '700',
    },
    statusTextPending: {
        color: '#b45309',
    },
    statusTextFixed: {
        color: '#15803d',
    },
    deleteBtn: {
        width: 30,
        height: 30,
        borderRadius: 8,
        backgroundColor: '#fef2f2',
        alignItems: 'center',
        justifyContent: 'center',
    },

    // Reason box
    reasonBox: {
        backgroundColor: '#f8fafc',
        borderRadius: 10,
        padding: 10,
        marginTop: 10,
        borderWidth: 1,
        borderColor: '#f1f5f9',
    },
    cashierRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginBottom: 4,
    },
    cashierText: {
        fontSize: 11,
        color: '#64748b',
        fontWeight: '500',
    },
    reasonContentRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 4,
    },
    reasonLabel: {
        fontSize: 12,
        color: '#0f766e',
        fontWeight: '700',
    },
    reasonText: {
        flex: 1,
        fontSize: 12,
        color: '#334155',
        lineHeight: 17,
    },

    // Image preview
    imageWrapper: {
        marginTop: 10,
        borderRadius: 12,
        overflow: 'hidden',
        height: 120,
        backgroundColor: '#f1f5f9',
    },
    damageImage: {
        width: '100%',
        height: '100%',
    },
    pictureOverlayBadge: {
        position: 'absolute',
        right: 8,
        bottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
    },
    pictureHint: {
        color: '#ffffff',
        fontSize: 11,
        fontWeight: '600',
    },

    // Fix button
    fixedBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: '#e6f7f2',
        borderWidth: 1,
        borderColor: '#a7f3d0',
        borderRadius: 10,
        paddingVertical: 9,
        marginTop: 10,
    },
    fixedBtnText: {
        fontSize: 13,
        color: '#0f766e',
        fontWeight: '700',
    },

    // Modals
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        justifyContent: 'flex-end',
    },
    modalBox: {
        backgroundColor: '#ffffff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 18,
        paddingBottom: Platform.OS === 'ios' ? 32 : 20,
        maxHeight: '90%',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#0f172a',
    },
    modalCloseBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    inputWrap: {
        marginTop: 10,
    },
    label: {
        fontSize: 12,
        color: '#64748b',
        marginBottom: 4,
        fontWeight: '600',
    },
    pickerWrap: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        backgroundColor: '#f8fafc',
        overflow: 'hidden',
    },
    picker: {
        color: '#0f172a',
    },
    input: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 9,
        backgroundColor: '#f8fafc',
        color: '#0f172a',
        fontSize: 14,
        marginTop: 6,
    },
    textArea: {
        minHeight: 70,
        textAlignVertical: 'top',
    },
    pictureBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: '#a7f3d0',
        borderRadius: 12,
        paddingVertical: 10,
        marginTop: 12,
        backgroundColor: '#e6f7f2',
    },
    pictureBtnText: {
        fontSize: 13,
        color: '#0f766e',
        fontWeight: '700',
    },
    selectedImage: {
        width: '100%',
        height: 110,
        borderRadius: 10,
        marginTop: 8,
    },
    saveBtn: {
        backgroundColor: '#0f766e',
        borderRadius: 12,
        paddingVertical: 13,
        alignItems: 'center',
        marginTop: 14,
    },
    saveBtnText: {
        color: '#ffffff',
        fontWeight: '700',
        fontSize: 14,
    },

    // Success Modal
    successModalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    successModalBox: {
        width: '100%',
        backgroundColor: '#ffffff',
        borderRadius: 20,
        padding: 20,
        alignItems: 'center',
    },
    successIconWrap: {
        marginBottom: 10,
    },
    successModalTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#0f172a',
    },
    successModalText: {
        fontSize: 14,
        color: '#64748b',
        textAlign: 'center',
        marginTop: 8,
        lineHeight: 20,
    },
    successModalButton: {
        backgroundColor: '#0f766e',
        borderRadius: 12,
        paddingVertical: 11,
        paddingHorizontal: 32,
        marginTop: 16,
    },
    successModalButtonText: {
        color: '#ffffff',
        fontWeight: '700',
        fontSize: 14,
    },

    // Delete Modal
    deleteModalBox: {
        width: '100%',
        backgroundColor: '#ffffff',
        borderRadius: 20,
        padding: 20,
        alignItems: 'center',
    },
    deleteIconWrap: {
        marginBottom: 10,
    },
    deleteModalActions: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 16,
        width: '100%',
    },
    deleteModalButton: {
        flex: 1,
        borderRadius: 12,
        paddingVertical: 11,
        alignItems: 'center',
    },
    cancelButton: {
        backgroundColor: '#f1f5f9',
    },
    cancelButtonText: {
        color: '#64748b',
        fontWeight: '700',
    },
    confirmButton: {
        backgroundColor: '#ef4444',
    },
    confirmButtonText: {
        color: '#ffffff',
        fontWeight: '700',
    },

    // Picture Preview Modal
    pictureModalBackdrop: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        padding: 16,
    },
    pictureModalBox: {
        width: '100%',
        height: '80%',
        borderRadius: 20,
        overflow: 'hidden',
        backgroundColor: '#0f172a',
    },
    pictureModalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    pictureModalTitle: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700',
    },
    pictureCloseBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    fullDamageImage: {
        flex: 1,
        width: '100%',
    },
});

export default POSDamageTab;
