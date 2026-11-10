// @ts-nocheck
import React, {useEffect, useState} from 'react';
import {
    View,
    StyleSheet,
    FlatList,
    TextInput,
    Modal,
    ActivityIndicator,
    Alert,
    RefreshControl,
    TouchableOpacity,
    Image,
    ScrollView,
    Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {TextComponent} from '../../components';
import {
    fetchPosProducts,
    fetchPosProductCategories,
    savePosSale,
} from '../../utils/posService';
import {PRIMARY_COLOR, PRODUCT_IMG_URL} from '../../utils/constant';

const BASE_IMG = PRODUCT_IMG_URL;
import {
    getLimitedCartQuantity,
    normalizeInventoryQuantity,
    parseCartPrice,
} from '../../utils/posInventory';

const money = n =>
    '₱ ' +
    Number(n || 0).toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const POSSaleTab = () => {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([
        {id: 'all', category_name: 'All'},
        {id: 'Hardware', category_name: 'Hardware'},
        {id: 'Tools', category_name: 'Tools'},
        {id: 'Plumbing', category_name: 'Plumbing'},
    ]);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState('');
    const [cart, setCart] = useState([]);
    const [cartOpen, setCartOpen] = useState(false);
    const [discount, setDiscount] = useState('');
    const [payment, setPayment] = useState('');
    const [saving, setSaving] = useState(false);
    const [branchId, setBranchId] = useState(0);
    const [cashierId, setCashierId] = useState(0);

    const load = async () => {
        try {
            const bId = Number(await AsyncStorage.getItem('branch_id')) || 0;
            const cId = Number(await AsyncStorage.getItem('userid')) || 0;
            setBranchId(bId);
            setCashierId(cId);
            const data = await fetchPosProducts(bId);
            setProducts(data);

            try {
                const cats = await fetchPosProductCategories();
                if (Array.isArray(cats) && cats.length > 0) {
                    setCategories([
                        {id: 'all', category_name: 'All'},
                        ...cats,
                    ]);
                } else {
                    const uniqueCats = Array.from(
                        new Set(
                            data
                                .map(p => p.category_name)
                                .filter(Boolean),
                        ),
                    );
                    if (uniqueCats.length > 0) {
                        setCategories([
                            {id: 'all', category_name: 'All'},
                            ...uniqueCats.map(c => ({
                                id: c,
                                category_name: c,
                            })),
                        ]);
                    }
                }
            } catch {
                // Keep default categories if request fails
            }
        } catch {
            Alert.alert('Error', 'Failed to load products.');
        }
        setLoading(false);
        setRefreshing(false);
    };

    useEffect(() => {
        load();
    }, []);

    const text = search.toLowerCase();
    const list = products.filter(p => {
        const matchesText =
            p.product_name.toLowerCase().includes(text) ||
            (p.product_code && p.product_code.toLowerCase().includes(text));

        const matchesCategory =
            selectedCategory === 'all' ||
            String(p.category_id) === String(selectedCategory) ||
            p.category_name === selectedCategory;

        return matchesText && matchesCategory;
    });

    const addToCart = product => {
        const maxQty = normalizeInventoryQuantity(product.quantity_on_hand);
        if (maxQty <= 0) {
            Alert.alert(
                'Out of stock',
                'This product is currently unavailable.',
            );
            return;
        }

        setCart(prev => {
            const found = prev.find(c => c.product_id === product.id);
            if (found) {
                const nextQty = getLimitedCartQuantity(found.qty, 1, maxQty);
                return prev.map(c =>
                    c.product_id === product.id ? {...c, qty: nextQty} : c,
                );
            }
            return [
                ...prev,
                {
                    product_id: product.id,
                    product_name: product.product_name,
                    price: Number(product.unit_price),
                    qty: 1,
                },
            ];
        });
    };

    const changeQty = (id, delta) => {
        setCart(prev =>
            prev
                .map(item => {
                    if (item.product_id !== id) {
                        return item;
                    }

                    const product = products.find(p => p.id === id);
                    const maxQty = normalizeInventoryQuantity(
                        product?.quantity_on_hand,
                    );
                    const nextQty = getLimitedCartQuantity(
                        item.qty,
                        delta,
                        maxQty,
                    );
                    return nextQty > 0 ? {...item, qty: nextQty} : null;
                })
                .filter(Boolean),
        );
    };

    const changePrice = (id, value) => {
        const nextPrice = parseCartPrice(value);
        if (nextPrice === null) {
            return;
        }

        setCart(prev =>
            prev.map(item =>
                item.product_id === id ? {...item, price: nextPrice} : item,
            ),
        );
    };

    const removeItem = id => setCart(cart.filter(c => c.product_id !== id));

    let cartCount = 0;
    let subtotal = 0;
    cart.forEach(c => {
        cartCount += c.qty;
        subtotal += c.price * c.qty;
    });

    // Require Discount and Payment fields to be present (non-empty)
    const discountValue = discount?.toString().trim();
    const paymentValue = payment?.toString().trim();

    // Convert to numbers only after presence check
    const discountNum =
        discountValue === undefined ||
        discountValue === null ||
        discountValue === ''
            ? NaN
            : Number(discountValue);
    const total =
        subtotal -
        (Number.isFinite(discountNum) ? Math.min(discountNum, subtotal) : 0);
    const paymentNum =
        paymentValue === undefined ||
        paymentValue === null ||
        paymentValue === ''
            ? NaN
            : Number(paymentValue);
    const change =
        Number.isFinite(paymentNum) && paymentNum > 0
            ? Math.max(0, paymentNum - total)
            : 0;

    const checkout = async () => {
        if (cart.length === 0) {
            return;
        }
        // Validate required fields
        if (
            discountValue === undefined ||
            discountValue === null ||
            discountValue === ''
        ) {
            Alert.alert(
                'Validation',
                'Please enter Discount and Cash Payment (if no Discount enter 0)',
            );
            return;
        }
        if (!Number.isFinite(discountNum) || discountNum < 0) {
            Alert.alert(
                'Validation',
                'Enter a valid non-negative Discount amount.',
            );
            return;
        }
        if (discountNum > subtotal) {
            Alert.alert('Validation', 'Discount cannot exceed subtotal.');
            return;
        }
        if (
            paymentValue === undefined ||
            paymentValue === null ||
            paymentValue === ''
        ) {
            Alert.alert(
                'Validation',
                'Please enter Cash Payment (enter 0 if none).',
            );
            return;
        }
        if (!Number.isFinite(paymentNum) || paymentNum < 0) {
            Alert.alert(
                'Validation',
                'Enter a valid non-negative Cash Payment amount.',
            );
            return;
        }
        if (paymentNum > 0 && paymentNum < total) {
            Alert.alert('Not enough', 'Payment is less than the total.');
            return;
        }
        setSaving(true);
        try {
            const res = await savePosSale({
                branch_id: branchId,
                cashier_id: cashierId,
                discount: discountNum,
                payment: paymentNum,
                items: cart,
            });
            if (res && res.result) {
                Alert.alert(
                    'Sale Complete',
                    'Invoice: ' +
                        res.invoice_no +
                        '\nChange: ' +
                        money(res.change),
                );
                setCart([]);
                setDiscount('');
                setPayment('');
                setCartOpen(false);
                load();
            } else {
                Alert.alert('Error', (res && res.message) || 'Failed to save.');
            }
        } catch {
            Alert.alert('Error', 'Failed to save sale.');
        }
        setSaving(false);
    };

    const renderGridProduct = ({item}) => {
        const inCart = cart.find(c => c.product_id === item.id);
        const out = Number(item.quantity_on_hand) <= 0;
        return (
            <View style={[styles.gridCard, out && styles.cardMuted]}>
                <View style={styles.gridImageContainer}>
                    {item.image ? (
                        <Image
                            source={{uri: BASE_IMG + item.image}}
                            style={styles.gridImage}
                            resizeMode="contain"
                        />
                    ) : (
                        <View style={styles.gridImagePlaceholder}>
                            <MaterialCommunityIcons
                                name="cube-outline"
                                size={36}
                                color="#0f766e"
                            />
                        </View>
                    )}
                </View>
                <TextComponent style={styles.gridTitle} numberOfLines={2}>
                    {item.product_name}
                </TextComponent>
                <View style={styles.gridPriceStockRow}>
                    <TextComponent style={styles.gridPrice}>
                        {money(item.unit_price)}
                    </TextComponent>
                    <TextComponent style={styles.gridStock}>
                        {Number(item.quantity_on_hand)} in stock
                    </TextComponent>
                </View>

                {out ? (
                    <View style={styles.outOfStockBtn}>
                        <TextComponent style={styles.outOfStockText}>
                            Out of stock
                        </TextComponent>
                    </View>
                ) : inCart ? (
                    <View style={styles.gridStepper}>
                        <TouchableOpacity
                            style={styles.gridStepperMinus}
                            onPress={() => changeQty(item.id, -1)}
                            activeOpacity={0.7}>
                            <MaterialCommunityIcons
                                name="minus"
                                size={16}
                                color="#0f766e"
                            />
                        </TouchableOpacity>
                        <TextComponent style={styles.gridStepperQty}>
                            {inCart.qty}
                        </TextComponent>
                        <TouchableOpacity
                            style={styles.gridStepperPlus}
                            onPress={() => changeQty(item.id, 1)}
                            activeOpacity={0.7}>
                            <MaterialCommunityIcons
                                name="plus"
                                size={16}
                                color="#ffffff"
                            />
                        </TouchableOpacity>
                    </View>
                ) : (
                    <TouchableOpacity
                        style={styles.gridAddBtn}
                        onPress={() => addToCart(item)}
                        activeOpacity={0.8}>
                        <MaterialCommunityIcons
                            name="plus"
                            size={16}
                            color="#0f766e"
                        />
                        <TextComponent style={styles.gridAddBtnText}>
                            Add
                        </TextComponent>
                    </TouchableOpacity>
                )}
            </View>
        );
    };

    const renderListProduct = ({item}) => {
        const inCart = cart.find(c => c.product_id === item.id);
        const out = Number(item.quantity_on_hand) <= 0;
        return (
            <View style={[styles.listRow, out && styles.cardMuted]}>
                {item.image ? (
                    <Image
                        source={{uri: BASE_IMG + item.image}}
                        style={styles.listImage}
                        resizeMode="contain"
                    />
                ) : (
                    <View style={styles.listImagePlaceholder}>
                        <MaterialCommunityIcons
                            name="cube-outline"
                            size={24}
                            color="#0f766e"
                        />
                    </View>
                )}
                <View style={styles.listDetails}>
                    <TextComponent style={styles.listTitle} numberOfLines={2}>
                        {item.product_name}
                    </TextComponent>
                    <TextComponent style={styles.listPrice}>
                        {money(item.unit_price)}
                    </TextComponent>
                    <TextComponent style={styles.listStock}>
                        {Number(item.quantity_on_hand)} in stock
                    </TextComponent>
                </View>
                <View style={styles.listActionCol}>
                    {out ? (
                        <View style={styles.outOfStockBadge}>
                            <TextComponent style={styles.outOfStockBadgeText}>
                                Out
                            </TextComponent>
                        </View>
                    ) : inCart ? (
                        <View style={styles.listStepper}>
                            <TouchableOpacity
                                style={styles.listStepperBtn}
                                onPress={() => changeQty(item.id, -1)}>
                                <MaterialCommunityIcons
                                    name="minus"
                                    size={16}
                                    color="#0f766e"
                                />
                            </TouchableOpacity>
                            <TextComponent style={styles.listStepperQty}>
                                {inCart.qty}
                            </TextComponent>
                            <TouchableOpacity
                                style={[styles.listStepperBtn, styles.listStepperPlus]}
                                onPress={() => changeQty(item.id, 1)}>
                                <MaterialCommunityIcons
                                    name="plus"
                                    size={16}
                                    color="#ffffff"
                                />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <TouchableOpacity
                            style={styles.listAddBtn}
                            onPress={() => addToCart(item)}
                            activeOpacity={0.8}>
                            <MaterialCommunityIcons
                                name="plus"
                                size={16}
                                color="#0f766e"
                            />
                            <TextComponent style={styles.gridAddBtnText}>
                                Add
                            </TextComponent>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        );
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={PRIMARY_COLOR} size="large" />
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            {/* Product search */}
            <View style={styles.searchRow}>
                <View style={styles.searchWrap}>
                    <MaterialCommunityIcons
                        name="magnify"
                        size={20}
                        color="#64748b"
                    />
                    <TextInput
                        placeholder="Search products"
                        placeholderTextColor="#94a3b8"
                        value={search}
                        onChangeText={setSearch}
                        style={styles.searchInput}
                    />
                    {search.length > 0 && (
                        <TouchableOpacity onPress={() => setSearch('')}>
                            <MaterialCommunityIcons
                                name="close-circle"
                                size={18}
                                color="#94a3b8"
                            />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Category Filter Pills */}
            <View style={styles.categoriesWrap}>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoryScroll}>
                    {categories.map(cat => {
                        const active = selectedCategory === cat.id;
                        return (
                            <TouchableOpacity
                                key={String(cat.id)}
                                style={[
                                    styles.categoryPill,
                                    active && styles.categoryPillActive,
                                ]}
                                onPress={() => setSelectedCategory(cat.id)}
                                activeOpacity={0.8}>
                                <TextComponent
                                    style={[
                                        styles.categoryText,
                                        active && styles.categoryTextActive,
                                    ]}>
                                    {cat.category_name}
                                </TextComponent>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </View>

            {/* Products Header + View Switcher */}
            <View style={styles.sectionHeaderRow}>
                <TextComponent style={styles.sectionTitle}>
                    Products
                </TextComponent>
                <View style={styles.toggleGroup}>
                    <TouchableOpacity
                        style={[
                            styles.toggleBtn,
                            viewMode === 'list' && styles.toggleBtnActive,
                        ]}
                        onPress={() => setViewMode('list')}
                        activeOpacity={0.8}>
                        <MaterialCommunityIcons
                            name="format-list-bulleted"
                            size={18}
                            color={viewMode === 'list' ? '#ffffff' : '#64748b'}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[
                            styles.toggleBtn,
                            viewMode === 'grid' && styles.toggleBtnActive,
                        ]}
                        onPress={() => setViewMode('grid')}
                        activeOpacity={0.8}>
                        <MaterialCommunityIcons
                            name="view-grid"
                            size={18}
                            color={viewMode === 'grid' ? '#ffffff' : '#64748b'}
                        />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Products List */}
            <FlatList
                key={viewMode}
                data={list}
                keyExtractor={i => i.id.toString()}
                numColumns={viewMode === 'grid' ? 2 : 1}
                columnWrapperStyle={
                    viewMode === 'grid' ? styles.gridColumnWrapper : null
                }
                renderItem={
                    viewMode === 'grid' ? renderGridProduct : renderListProduct
                }
                contentContainerStyle={[
                    styles.listContent,
                    cartCount > 0 && styles.listContentWithCart,
                ]}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            load();
                        }}
                    />
                }
                ListEmptyComponent={
                    <TextComponent style={styles.empty}>
                        No products found.
                    </TextComponent>
                }
            />

            {/* Floating Review Sale Bar */}
            {cartCount > 0 && (
                <TouchableOpacity
                    style={styles.reviewSaleBar}
                    activeOpacity={0.9}
                    onPress={() => setCartOpen(true)}>
                    <MaterialCommunityIcons
                        name="shopping-outline"
                        size={22}
                        color="#ffffff"
                    />
                    <View style={styles.reviewSaleDivider} />
                    <View>
                        <TextComponent style={styles.reviewSaleCount}>
                            {cartCount} {cartCount === 1 ? 'item' : 'items'}
                        </TextComponent>
                        <TextComponent style={styles.reviewSaleTotal}>
                            {money(total)}
                        </TextComponent>
                    </View>
                    <View style={{flex: 1}} />
                    <View style={styles.reviewSaleAction}>
                        <TextComponent style={styles.reviewSaleActionText}>
                            Review sale
                        </TextComponent>
                        <MaterialCommunityIcons
                            name="chevron-right"
                            size={18}
                            color="#ffffff"
                        />
                    </View>
                </TouchableOpacity>
            )}

            {/* Cart / Checkout Modal */}
            <Modal visible={cartOpen} animationType="slide" transparent>
                <View style={styles.modalBg}>
                    <View style={styles.modalBox}>
                        <View style={styles.modalTop}>
                            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                                <MaterialCommunityIcons
                                    name="shopping-outline"
                                    size={20}
                                    color="#0f766e"
                                />
                                <TextComponent style={styles.modalTitle}>
                                    Cart ({cartCount})
                                </TextComponent>
                            </View>
                            <TouchableOpacity
                                style={styles.closeBtn}
                                onPress={() => setCartOpen(false)}>
                                <MaterialCommunityIcons
                                    name="close"
                                    size={20}
                                    color="#64748b"
                                />
                            </TouchableOpacity>
                        </View>

                        <FlatList
                            data={cart}
                            keyExtractor={i => i.product_id.toString()}
                            style={styles.cartList}
                            renderItem={({item}) => (
                                <View style={styles.cartRow}>
                                    <View style={{flex: 1}}>
                                        <TextComponent style={styles.cartItemName}>
                                            {item.product_name}
                                        </TextComponent>
                                        <View style={styles.priceRow}>
                                            <TextComponent style={styles.label}>
                                                Price:
                                            </TextComponent>
                                            <TextInput
                                                value={String(item.price)}
                                                onChangeText={value =>
                                                    changePrice(
                                                        item.product_id,
                                                        value,
                                                    )
                                                }
                                                keyboardType="decimal-pad"
                                                selectTextOnFocus
                                                style={styles.priceInput}
                                            />
                                        </View>
                                        <TextComponent style={styles.cartSubtotal}>
                                            {money(item.price)} × {item.qty} = {money(item.price * item.qty)}
                                        </TextComponent>
                                    </View>
                                    <View style={styles.cartRightAction}>
                                        <View style={styles.modalStepper}>
                                            <TouchableOpacity
                                                style={styles.stepBtn}
                                                onPress={() =>
                                                    changeQty(item.product_id, -1)
                                                }>
                                                <MaterialCommunityIcons
                                                    name="minus"
                                                    size={16}
                                                    color="#0f766e"
                                                />
                                            </TouchableOpacity>
                                            <TextComponent style={styles.stepQty}>
                                                {item.qty}
                                            </TextComponent>
                                            <TouchableOpacity
                                                style={[styles.stepBtn, styles.stepBtnPlus]}
                                                onPress={() =>
                                                    changeQty(item.product_id, 1)
                                                }>
                                                <MaterialCommunityIcons
                                                    name="plus"
                                                    size={16}
                                                    color="#ffffff"
                                                />
                                            </TouchableOpacity>
                                        </View>
                                        <TouchableOpacity
                                            style={styles.removeBtn}
                                            onPress={() =>
                                                removeItem(item.product_id)
                                            }>
                                            <MaterialCommunityIcons
                                                name="trash-can-outline"
                                                size={18}
                                                color="#ef4444"
                                            />
                                            <TextComponent style={styles.remove}>
                                                Remove
                                            </TextComponent>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        />

                        <View style={styles.inputRow}>
                            <View style={{flex: 1, marginRight: 8}}>
                                <TextComponent style={styles.label}>
                                    Discount
                                </TextComponent>
                                <TextInput
                                    value={discount}
                                    onChangeText={setDiscount}
                                    keyboardType="numeric"
                                    placeholder="0.00"
                                    placeholderTextColor="#94a3b8"
                                    style={styles.input}
                                />
                            </View>
                            <View style={{flex: 1}}>
                                <TextComponent style={styles.label}>
                                    Cash Payment
                                </TextComponent>
                                <TextInput
                                    value={payment}
                                    onChangeText={setPayment}
                                    keyboardType="numeric"
                                    placeholder="0.00"
                                    placeholderTextColor="#94a3b8"
                                    style={styles.input}
                                />
                            </View>
                        </View>

                        <View style={styles.divider} />

                        <View style={styles.totalRow}>
                            <TextComponent style={styles.totalLabel}>
                                Subtotal
                            </TextComponent>
                            <TextComponent style={styles.totalValue}>
                                {money(subtotal)}
                            </TextComponent>
                        </View>
                        <View style={styles.totalRow}>
                            <TextComponent style={styles.totalLabel}>
                                Discount
                            </TextComponent>
                            <TextComponent style={styles.totalValue}>
                                - {money(discountNum || 0)}
                            </TextComponent>
                        </View>
                        <View style={[styles.totalRow, {marginTop: 6}]}>
                            <TextComponent style={styles.boldTotalLabel}>
                                Total
                            </TextComponent>
                            <TextComponent style={styles.boldTotalValue}>
                                {money(total)}
                            </TextComponent>
                        </View>
                        {paymentNum > 0 && (
                            <View style={styles.totalRow}>
                                <TextComponent style={styles.totalLabel}>
                                    Change
                                </TextComponent>
                                <TextComponent style={styles.changeValue}>
                                    {money(change)}
                                </TextComponent>
                            </View>
                        )}

                        <TouchableOpacity
                            style={styles.checkoutBtn}
                            onPress={checkout}
                            disabled={saving}
                            activeOpacity={0.85}>
                            <TextComponent style={styles.checkoutText}>
                                {saving
                                    ? 'Saving...'
                                    : 'Complete Sale  ' + money(total)}
                            </TextComponent>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    screen: {flex: 1, backgroundColor: '#ffffff'},
    center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
    empty: {textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 14},

    // Product search row
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        marginTop: 12,
        marginBottom: 10,
    },
    searchWrap: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        paddingHorizontal: 12,
        paddingVertical: Platform.OS === 'ios' ? 10 : 4,
    },
    searchInput: {
        flex: 1,
        marginLeft: 8,
        color: '#0f172a',
        fontSize: 14,
    },
    // Categories
    categoriesWrap: {
        marginBottom: 12,
    },
    categoryScroll: {
        paddingHorizontal: 16,
        gap: 8,
    },
    categoryPill: {
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        alignItems: 'center',
        justifyContent: 'center',
    },
    categoryPillActive: {
        backgroundColor: '#0f766e',
        borderColor: '#0f766e',
    },
    categoryText: {
        fontSize: 13,
        color: '#475569',
        fontWeight: '500',
    },
    categoryTextActive: {
        color: '#ffffff',
        fontWeight: '700',
    },

    // Section Header Row
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#0f172a',
    },
    toggleGroup: {
        flexDirection: 'row',
        backgroundColor: '#f1f5f9',
        borderRadius: 8,
        padding: 3,
        gap: 3,
    },
    toggleBtn: {
        width: 32,
        height: 32,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    toggleBtnActive: {
        backgroundColor: '#0f766e',
    },

    // FlatList
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 24,
    },
    listContentWithCart: {
        paddingBottom: 90,
    },
    gridColumnWrapper: {
        justifyContent: 'space-between',
        marginBottom: 12,
    },

    // Grid Product Card
    gridCard: {
        width: '48.5%',
        backgroundColor: '#ffffff',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#a7f3d0',
        padding: 12,
        shadowColor: '#0f172a',
        shadowOpacity: 0.04,
        shadowRadius: 8,
        shadowOffset: {width: 0, height: 2},
        elevation: 1,
    },
    cardMuted: {
        opacity: 0.55,
    },
    gridImageContainer: {
        height: 100,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    gridImage: {
        width: '100%',
        height: '100%',
    },
    gridImagePlaceholder: {
        width: '100%',
        height: '100%',
        borderRadius: 8,
        backgroundColor: '#ecfeff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    gridTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0f172a',
        minHeight: 36,
        lineHeight: 18,
    },
    gridPriceStockRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 6,
        marginBottom: 10,
        gap: 6,
    },
    gridPrice: {
        fontSize: 15,
        fontWeight: '800',
        color: '#0f766e',
        flexShrink: 0,
        marginRight: 6,
    },
    gridStock: {
        fontSize: 11,
        color: '#64748b',
        flexShrink: 1,
        textAlign: 'right',
    },
    gridAddBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#e6f7f2',
        borderRadius: 8,
        paddingVertical: 7,
        gap: 4,
    },
    gridAddBtnText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0f766e',
    },
    gridStepper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#ccfbf1',
        overflow: 'hidden',
    },
    gridStepperMinus: {
        backgroundColor: '#d1fae5',
        paddingVertical: 7,
        paddingHorizontal: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    gridStepperQty: {
        flex: 1,
        textAlign: 'center',
        fontWeight: '800',
        fontSize: 14,
        color: '#0f172a',
    },
    gridStepperPlus: {
        backgroundColor: '#0f766e',
        paddingVertical: 7,
        paddingHorizontal: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    outOfStockBtn: {
        backgroundColor: '#f1f5f9',
        borderRadius: 8,
        paddingVertical: 7,
        alignItems: 'center',
    },
    outOfStockText: {
        fontSize: 12,
        color: '#94a3b8',
        fontWeight: '600',
    },

    // List Product Row
    listRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ffffff',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#a7f3d0',
        padding: 12,
        marginBottom: 10,
        shadowColor: '#0f172a',
        shadowOpacity: 0.04,
        shadowRadius: 8,
        shadowOffset: {width: 0, height: 2},
        elevation: 1,
    },
    listImage: {
        width: 60,
        height: 60,
        borderRadius: 10,
        marginRight: 12,
    },
    listImagePlaceholder: {
        width: 60,
        height: 60,
        borderRadius: 10,
        backgroundColor: '#ecfeff',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    listDetails: {
        flex: 1,
    },
    listTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0f172a',
    },
    listPrice: {
        fontSize: 15,
        fontWeight: '800',
        color: '#0f766e',
        marginTop: 2,
    },
    listStock: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 2,
    },
    listActionCol: {
        alignItems: 'flex-end',
        marginLeft: 8,
    },
    listAddBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#e6f7f2',
        borderRadius: 8,
        paddingVertical: 7,
        paddingHorizontal: 14,
        gap: 4,
    },
    listStepper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#ccfbf1',
        overflow: 'hidden',
    },
    listStepperBtn: {
        backgroundColor: '#d1fae5',
        paddingVertical: 6,
        paddingHorizontal: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    listStepperPlus: {
        backgroundColor: '#0f766e',
    },
    listStepperQty: {
        minWidth: 26,
        textAlign: 'center',
        fontWeight: '800',
        fontSize: 13,
        color: '#0f172a',
    },
    outOfStockBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        backgroundColor: '#f1f5f9',
    },
    outOfStockBadgeText: {
        fontSize: 11,
        color: '#94a3b8',
        fontWeight: '600',
    },

    // Floating Review Sale Bar
    reviewSaleBar: {
        position: 'absolute',
        bottom: 12,
        left: 16,
        right: 16,
        backgroundColor: '#0f766e',
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: '#0f172a',
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: {width: 0, height: 6},
        elevation: 6,
    },
    reviewSaleDivider: {
        width: 1,
        height: 26,
        backgroundColor: 'rgba(255,255,255,0.3)',
        marginHorizontal: 12,
    },
    reviewSaleCount: {
        color: '#ccfbf1',
        fontSize: 11,
        fontWeight: '600',
    },
    reviewSaleTotal: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '800',
    },
    reviewSaleAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    reviewSaleActionText: {
        color: '#ffffff',
        fontWeight: '700',
        fontSize: 14,
    },

    // Modal
    modalBg: {
        flex: 1,
        backgroundColor: 'rgba(15,23,42,0.45)',
        justifyContent: 'flex-end',
    },
    modalBox: {
        backgroundColor: '#ffffff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 18,
        maxHeight: '84%',
    },
    modalTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    modalTitle: {fontSize: 18, fontWeight: '800', color: '#0f172a'},
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cartList: {maxHeight: 250},
    cartRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    cartItemName: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0f172a',
    },
    priceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    priceInput: {
        marginLeft: 6,
        width: 90,
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 4,
        backgroundColor: '#f8fafc',
        color: '#0f172a',
        fontSize: 13,
    },
    cartSubtotal: {
        fontSize: 12,
        color: '#0f766e',
        fontWeight: '600',
        marginTop: 4,
    },
    cartRightAction: {
        alignItems: 'flex-end',
        gap: 6,
    },
    modalStepper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        overflow: 'hidden',
    },
    stepBtn: {
        width: 28,
        height: 28,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f1f5f9',
    },
    stepBtnPlus: {
        backgroundColor: '#0f766e',
    },
    stepQty: {
        minWidth: 28,
        textAlign: 'center',
        fontWeight: '800',
        color: '#0f172a',
        fontSize: 13,
    },
    removeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        marginTop: 2,
    },
    remove: {color: '#ef4444', fontSize: 12, fontWeight: '600'},
    inputRow: {flexDirection: 'row', marginTop: 12},
    label: {fontSize: 12, color: '#64748b', marginBottom: 4},
    input: {
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: '#f8fafc',
        color: '#0f172a',
        fontSize: 14,
    },
    divider: {
        height: 1,
        backgroundColor: '#f1f5f9',
        marginVertical: 10,
    },
    totalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 4,
    },
    totalLabel: {color: '#64748b', fontSize: 13},
    totalValue: {color: '#0f172a', fontWeight: '600', fontSize: 13},
    boldTotalLabel: {fontWeight: '800', fontSize: 16, color: '#0f172a'},
    boldTotalValue: {fontWeight: '800', fontSize: 16, color: '#0f766e'},
    changeValue: {fontWeight: '700', fontSize: 13, color: '#16a34a'},
    checkoutBtn: {
        backgroundColor: '#0f766e',
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
        marginTop: 14,
    },
    checkoutText: {color: '#ffffff', fontWeight: '700', fontSize: 15},
});

export default POSSaleTab;
