// @ts-nocheck
import React, {useEffect, useMemo, useState} from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    Image,
    Modal,
    TextInput,
    TouchableOpacity,
    Alert,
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
    // MySQL returns `YYYY-MM-DD HH:mm:ss`, which Android does not parse
    // consistently unless the separator is converted to ISO format.
    const normalizedValue = rawValue.includes(' ') && !rawValue.includes('T')
        // Damage timestamps come from MySQL in UTC. The trailing Z lets
        // Android convert them to the device's local timezone.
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
        second: '2-digit',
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
            // The database is the source of truth. Never re-add local records
            // that are missing from the server response.
            setItems(historyItems);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(historyItems));
        } catch (error) {
            // A cached item cannot be treated as a database record when the
            // server cannot confirm it, so do not display stale local damage.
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

            // Older sessions may have the branch name but not its numeric ID.
            // Resolve the ID before submitting the damage record.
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
                // Reload the confirmed database row instead of keeping an
                // optimistic local-only record in the Damage tab.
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

    return (
        <View style={styles.screen}>
            <View style={styles.summaryCard}>
                <View style={styles.summaryIcon}>
                    <MaterialCommunityIcons
                        name="alert-octagon-outline"
                        size={22}
                        color="#0f766e"
                    />
                </View>
                <View style={{flex: 1}}>
                    <TextComponent style={styles.summaryLabel}>
                        Manage damaged items
                    </TextComponent>
                    <TextComponent style={styles.summaryText}>
                        Track damaged items reported by the cashier.
                    </TextComponent>
                </View>
                <View style={styles.summaryCountWrap}>
                    <TextComponent style={styles.summaryCount}>
                        {items.length}
                    </TextComponent>
                    <TextComponent style={styles.summaryCountLabel}>
                        records
                    </TextComponent>
                </View>
            </View>

            <View style={styles.metricsRow}>
                <View style={styles.metricCard}>
                    <TextComponent style={styles.metricValue}>
                        {damageCounts.total}
                    </TextComponent>
                    <TextComponent style={styles.metricLabel}>
                        Total
                    </TextComponent>
                </View>
                <View style={styles.metricCard}>
                    <TextComponent style={[styles.metricValue, {color: '#d97706'}]}>
                        {damageCounts.pending}
                    </TextComponent>
                    <TextComponent style={styles.metricLabel}>
                        Pending
                    </TextComponent>
                </View>
                <View style={styles.metricCard}>
                    <TextComponent style={[styles.metricValue, {color: '#16a34a'}]}>
                        {damageCounts.fixed}
                    </TextComponent>
                    <TextComponent style={styles.metricLabel}>
                        Fixed
                    </TextComponent>
                </View>
            </View>

            <TouchableOpacity style={styles.addBtn} onPress={openComposer}>
                <MaterialCommunityIcons name="plus" size={18} color="#ffffff" />
                <TextComponent style={styles.addBtnText}>
                    Add damaged item
                </TextComponent>
            </TouchableOpacity>

            <FlatList
                data={items}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <View style={styles.emptyBox}>
                        <MaterialCommunityIcons
                            name="package-variant-closed"
                            size={28}
                            color="#94a3b8"
                        />
                        <TextComponent style={styles.emptyText}>
                            No damaged items logged yet.
                        </TextComponent>
                    </View>
                }
                renderItem={({item}) => (
                    <View style={styles.itemCard}>
                        <View style={styles.itemTopRow}>
                            <View style={styles.itemBadge}>
                                <MaterialCommunityIcons
                                    name="cube-off-outline"
                                    size={16}
                                    color="#0f766e"
                                />
                            </View>
                            <View style={{flex: 1}}>
                                <TextComponent style={styles.itemName}>
                                    {item.item_name}
                                </TextComponent>
                                <TextComponent style={styles.itemMeta}>
                                    Qty: {item.quantity} • Created: {formatDateTime(item.created_at)}
                                </TextComponent>
                                <TextComponent style={styles.itemMeta}>
                                    Cashier: {item.cashier_name || 'Unknown cashier'}
                                </TextComponent>
                            </View>
                        </View>
                        <TextComponent style={styles.reasonLabel}>
                            Reason
                        </TextComponent>
                        <TextComponent style={styles.reasonText}>
                            {item.reason}
                        </TextComponent>
                        {getImageUri(item.image_path) && (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => openPicturePreview(item.image_path)}>
                                <Image
                                    source={{uri: getImageUri(item.image_path)}}
                                    style={styles.damageImage}
                                    resizeMode="cover"
                                />
                                <TextComponent style={styles.pictureHint}>
                                    Tap to view picture
                                </TextComponent>
                            </TouchableOpacity>
                        )}
                        <View style={styles.itemActions}>
                            <TextComponent style={styles.statusText}>
                                Status: {item.status === 'Approved' || item.status === 'Resolved' ? 'Fixed' : 'Pending'}
                            </TextComponent>
                            {item.status !== 'Approved' && item.status !== 'Resolved' && (
                                <TouchableOpacity
                                    style={styles.fixedBtn}
                                    onPress={() => markAsFixed(item)}
                                    disabled={fixingId === item.id}
                                    activeOpacity={0.7}>
                                    <MaterialCommunityIcons
                                        name={fixingId === item.id ? 'loading' : 'check-circle-outline'}
                                        size={16}
                                        color="#0f766e"
                                    />
                                    <TextComponent style={styles.fixedBtnText}>
                                        {fixingId === item.id ? 'Fixing...' : 'Fix damage'}
                                    </TextComponent>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}
                refreshing={refreshing}
                onRefresh={handleRefresh}
            />

            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={styles.modalBackdrop}>
                    <View style={styles.modalBox}>
                        <View style={styles.modalHeader}>
                            <TextComponent style={styles.modalTitle}>
                                Add damaged item
                            </TextComponent>
                            <TouchableOpacity
                                onPress={() => setModalVisible(false)}>
                                <MaterialCommunityIcons
                                    name="close"
                                    size={22}
                                    color="#0f172a"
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
                        <TextInput
                            placeholder="Reason"
                            placeholderTextColor="#94a3b8"
                            multiline
                            value={form.reason}
                            onChangeText={text =>
                                setForm(prev => ({...prev, reason: text}))
                            }
                            style={[styles.input, styles.textArea]}
                        />

                        <TouchableOpacity
                            style={styles.pictureBtn}
                            onPress={pickDamageImage}>
                            <MaterialCommunityIcons
                                name="camera-plus-outline"
                                size={18}
                                color="#0f766e"
                            />
                            <TextComponent style={styles.pictureBtnText}>
                                {form.image ? 'Change damage picture' : 'Add damage picture'}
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
                            onPress={saveItem}>
                            <TextComponent style={styles.saveBtnText}>
                                Save item
                            </TextComponent>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal visible={successModalVisible} animationType="fade" transparent>
                <View style={styles.successModalBackdrop}>
                    <View style={styles.successModalBox}>
                        <TextComponent style={styles.successModalTitle}>
                            Success
                        </TextComponent>
                        <TextComponent style={styles.successModalText}>
                            {successMessage}
                        </TextComponent>
                        <TouchableOpacity
                            style={styles.successModalButton}
                            onPress={() => setSuccessModalVisible(false)}>
                            <TextComponent style={styles.successModalButtonText}>
                                OK
                            </TextComponent>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={pictureModalVisible}
                animationType="fade"
                transparent
                onRequestClose={() => setPictureModalVisible(false)}>
                <View style={styles.pictureModalBackdrop}>
                    <View style={styles.pictureModalBox}>
                        <View style={styles.pictureModalHeader}>
                            <TextComponent style={styles.pictureModalTitle}>
                                Damage picture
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

            <Modal visible={deleteModalVisible} animationType="fade" transparent>
                <View style={styles.successModalBackdrop}>
                    <View style={styles.deleteModalBox}>
                        <TextComponent style={styles.successModalTitle}>
                            Confirm Delete
                        </TextComponent>
                        <TextComponent style={styles.successModalText}>
                            Are you sure you want to remove this damaged item?
                        </TextComponent>
                        <View style={styles.deleteModalActions}>
                            <TouchableOpacity
                                style={[styles.deleteModalButton, styles.cancelButton]}
                                onPress={cancelDelete}>
                                <TextComponent style={styles.cancelButtonText}>
                                    Cancel
                                </TextComponent>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.deleteModalButton, styles.confirmButton]}
                                onPress={handleDeleteConfirmed}>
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
    screen: {flex: 1, backgroundColor: '#f8fafc'},
    summaryCard: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 16,
        marginTop: 14,
        padding: 16,
        borderRadius: 22,
        backgroundColor: '#ffffff',
        shadowColor: '#0f172a',
        shadowOpacity: 0.07,
        shadowRadius: 12,
        shadowOffset: {width: 0, height: 6},
        elevation: 2,
        gap: 12,
    },
    summaryIcon: {
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ecfeff',
    },
    summaryLabel: {fontSize: 16, fontWeight: '800', color: '#0f172a'},
    summaryText: {fontSize: 12, color: '#64748b', marginTop: 4, lineHeight: 18},
    summaryCountWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 64,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 18,
        backgroundColor: '#f0fdfa',
    },
    summaryCount: {fontSize: 20, fontWeight: '800', color: '#0f766e'},
    summaryCountLabel: {fontSize: 11, color: '#0f766e', fontWeight: '700'},
    metricsRow: {
        flexDirection: 'row',
        marginHorizontal: 16,
        marginTop: 12,
        gap: 12,
    },
    metricCard: {
        flex: 1,
        padding: 14,
        borderRadius: 18,
        backgroundColor: '#ffffff',
        alignItems: 'center',
    },
    metricValue: {fontSize: 18, fontWeight: '800', color: '#0f172a'},
    metricLabel: {fontSize: 11, color: '#64748b', marginTop: 4},
    addBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 16,
        marginTop: 12,
        marginBottom: 8,
        paddingVertical: 13,
        borderRadius: 18,
        backgroundColor: '#0f766e',
        gap: 8,
    },
    addBtnText: {color: '#ffffff', fontWeight: '800', fontSize: 14},
    listContent: {paddingHorizontal: 16, paddingBottom: 20, paddingTop: 6},
    emptyBox: {
        marginTop: 32,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        borderRadius: 20,
        backgroundColor: '#ffffff',
    },
    emptyText: {marginTop: 8, color: '#64748b', textAlign: 'center'},
    itemCard: {
        marginBottom: 12,
        borderRadius: 20,
        padding: 14,
        backgroundColor: '#ffffff',
        shadowColor: '#0f172a',
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: {width: 0, height: 5},
        elevation: 2,
    },
    itemTopRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 10},
    itemBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#ecfeff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    itemName: {fontSize: 15, fontWeight: '800', color: '#0f172a'},
    itemMeta: {fontSize: 12, color: '#64748b', marginTop: 3},
    damageImage: {
        width: '100%',
        height: 150,
        borderRadius: 12,
        marginTop: 10,
        backgroundColor: '#f1f5f9',
    },
    pictureHint: {
        position: 'absolute',
        right: 8,
        bottom: 8,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        overflow: 'hidden',
        color: '#fff',
        fontSize: 11,
        fontWeight: '700',
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
    },
    deleteBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fef2f2',
    },
    reasonLabel: {
        fontSize: 11,
        color: '#0f766e',
        fontWeight: '700',
        marginTop: 12,
    },
    itemActions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 12,
        gap: 8,
    },
    statusText: {
        fontSize: 12,
        color: '#64748b',
        fontWeight: '600',
    },
    fixedBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        borderWidth: 1,
        borderColor: '#99f6e4',
        borderRadius: 8,
        paddingHorizontal: 9,
        paddingVertical: 6,
        backgroundColor: '#f0fdfa',
    },
    fixedBtnText: {
        fontSize: 12,
        color: '#0f766e',
        fontWeight: '700',
    },
    reasonText: {fontSize: 13, color: '#334155', marginTop: 4, lineHeight: 18},
    pictureBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        borderWidth: 1,
        borderColor: '#99f6e4',
        borderRadius: 12,
        paddingVertical: 10,
        marginTop: 14,
        backgroundColor: '#f0fdfa',
    },
    pictureBtnText: {fontSize: 13, color: '#0f766e', fontWeight: '700'},
    selectedImage: {
        width: '100%',
        height: 130,
        borderRadius: 12,
        marginTop: 10,
        backgroundColor: '#f1f5f9',
    },
    pictureModalBackdrop: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        padding: 16,
    },
    pictureModalBox: {
        width: '100%',
        height: '80%',
        borderRadius: 18,
        overflow: 'hidden',
        backgroundColor: '#0f172a',
    },
    pictureModalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 10,
    },
    pictureModalTitle: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '800',
    },
    pictureCloseBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    fullDamageImage: {
        flex: 1,
        width: '100%',
    },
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
        paddingBottom: 28,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    modalTitle: {fontSize: 18, fontWeight: '800', color: '#0f172a'},
    inputWrap: {marginTop: 12},
    label: {fontSize: 12, color: '#64748b', marginBottom: 6, fontWeight: '600'},
    pickerWrap: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 16,
        backgroundColor: '#f8fafc',
        overflow: 'hidden',
    },
    picker: {color: '#0f172a'},
    input: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginTop: 12,
        color: '#0f172a',
        backgroundColor: '#f8fafc',
    },
    textArea: {
        minHeight: 96,
        textAlignVertical: 'top',
    },
    saveBtn: {
        marginTop: 14,
        borderRadius: 16,
        paddingVertical: 13,
        alignItems: 'center',
        backgroundColor: '#0f766e',
    },
    saveBtnText: {color: '#ffffff', fontWeight: '800', fontSize: 14},
    successModalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    successModalBox: {
        width: '100%',
        backgroundColor: '#ffffff',
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 24,
        shadowOffset: {width: 0, height: 4},
        elevation: 6,
    },
    successModalTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#0f766e',
        marginBottom: 12,
    },
    successModalText: {
        fontSize: 14,
        color: '#334155',
        textAlign: 'center',
        marginBottom: 20,
        lineHeight: 20,
    },
    successModalButton: {
        backgroundColor: '#0f766e',
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 28,
    },
    successModalButtonText: {
        color: '#ffffff',
        fontWeight: '800',
        fontSize: 14,
    },
    deleteModalBox: {
        width: '100%',
        backgroundColor: '#ffffff',
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 24,
        shadowOffset: {width: 0, height: 4},
        elevation: 6,
    },
    deleteModalActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        marginTop: 20,
    },
    deleteModalButton: {
        flex: 1,
        borderRadius: 16,
        paddingVertical: 12,
        alignItems: 'center',
    },
    cancelButton: {
        backgroundColor: '#e2e8f0',
        marginRight: 10,
    },
    confirmButton: {
        backgroundColor: '#dc2626',
    },
    cancelButtonText: {
        color: '#0f172a',
        fontWeight: '800',
        fontSize: 14,
    },
    confirmButtonText: {
        color: '#ffffff',
        fontWeight: '800',
        fontSize: 14,
    },
});

export default POSDamageTab;
