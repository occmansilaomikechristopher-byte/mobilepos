import React, {useEffect, useState} from 'react';
import {
    View,
    StyleSheet,
    StatusBar,
    Modal,
    TouchableOpacity,
    ActivityIndicator,
    Image,
    Platform,
    ScrollView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import DateTimePicker from '@react-native-community/datetimepicker';
import {Picker} from '@react-native-picker/picker';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {TextComponent} from '../components';
import axiosConfig from '../utils/axiosConfig';
import {API_URL} from '../utils/constant';
import {fetchPosSales} from '../utils/posService';

const ReportDetailScreen = ({navigation, route}) => {
    const {title = 'Report', reportId = ''} = route.params || {};
    const [loading, setLoading] = useState(false);
    const [branches, setBranches] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [error, setError] = useState('');
    const [fromDate, setFromDate] = useState<Date | null>(null);
    const [toDate, setToDate] = useState<Date | null>(null);
    const [datePicker, setDatePicker] = useState<'from' | 'to' | null>(null);
    const [selectedBranchId, setSelectedBranchId] = useState('all');
    const [selectedUserId, setSelectedUserId] = useState('all');
    const [selectedDamageImage, setSelectedDamageImage] = useState<string | null>(null);
    const [expandedBranchId, setExpandedBranchId] = useState<number | null>(null);
    const [branchSales, setBranchSales] = useState<Record<string, any[]>>({});
    const [salesLoadingBranchId, setSalesLoadingBranchId] = useState<number | null>(null);

    const formatDateParam = (date: Date | null) => {
        if (!date) return '';
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const formatDateLabel = (date: Date | null) =>
        date
            ? date.toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
              })
            : 'Select date';

    const formatTransactionDate = value => {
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

    useEffect(() => {
        if (reportId === 'sales') {
            loadReportBranches('sales');
        } else if (reportId === 'collections') {
            loadReportBranches('collections');
        } else if (reportId === 'inventory') {
            loadReportBranches('inventory');
        } else if (reportId === 'attendance') {
            loadReportBranches('attendance');
        } else if (reportId === 'payroll') {
            loadReportBranches('payroll');
        } else if (reportId === 'payable') {
            loadReportBranches('payable');
        } else if (reportId === 'quotations') {
            loadReportBranches('quotations');
        } else if (reportId === 'damage') {
            loadReportBranches('damage');
        }
    }, [reportId]);

    const loadReportBranches = async (
        reportType,
        fromOverride: Date | null = fromDate,
        toOverride: Date | null = toDate,
        userOverride: string = selectedUserId,
    ) => {
        setLoading(true);
        setError('');
        setBranches([]);

        let action = '';
        let isAggregateOnly = false;
        if (reportType === 'sales') {
            action = 'owner-report-sales-branches';
        } else if (reportType === 'collections') {
            action = 'owner-report-collections-branches';
        } else if (reportType === 'inventory') {
            action = 'owner-report-inventory-branches';
        } else if (reportType === 'attendance') {
            action = 'owner-report-attendance-branches';
        } else if (reportType === 'payable') {
            action = 'owner-report-payable-branches';
        } else if (reportType === 'payroll') {
            action = 'owner-report-payroll';
            isAggregateOnly = true;
        } else if (reportType === 'quotations') {
            action = 'owner-report-quotations';
            isAggregateOnly = true;
        } else if (reportType === 'damage') {
            action = 'owner-report-damage-branches';
        }

        if (!action) {
            setError('Unsupported report type.');
            setLoading(false);
            return;
        }

        try {
            const userParam = ['sales', 'collections'].includes(reportType) && userOverride !== 'all'
                ? `&user_id=${encodeURIComponent(userOverride)}`
                : '';
            const dateQuery = ['sales', 'collections'].includes(reportType)
                ? `&from=${encodeURIComponent(formatDateParam(fromOverride))}&to=${encodeURIComponent(formatDateParam(toOverride))}${userParam}`
                : '';
            const response = await axiosConfig.get(`?action=${action}${dateQuery}`);
            // Some PHP deployments wrap JSON responses in a single-item array.
            // Normalize that shape so branch reports work with both deployments.
            const data = Array.isArray(response.data)
                ? response.data[0]
                : response.data;
            if (data?.success) {
                if (Array.isArray(data.users) && data.users.length > 0) {
                    setUsers(data.users);
                }
                if (isAggregateOnly) {
                    const aggregateItem = {
                        id: 'all',
                        branch_name: data.branch_name || 'Main Branch',
                        count: data.count || 0,
                        total_value: data.total_value ?? data.total ?? 0,
                        employee_count: data.count || 0,
                    };
                    setBranches([aggregateItem]);
                } else {
                    setBranches(data.branches || []);
                }
            } else {
                setError(data?.message || 'Unable to load branch data.');
            }
        } catch (err) {
            setError('Unable to load branch data.');
            console.error('ReportDetailScreen loadReportBranches error:', err);
        } finally {
            setLoading(false);
        }
    };

    const applyDate = (event, selectedDate?: Date) => {
        if (event?.type === 'dismissed') {
            setDatePicker(null);
            return;
        }

        if (selectedDate && datePicker === 'from') {
            setFromDate(selectedDate);
        } else if (selectedDate && datePicker === 'to') {
            setToDate(selectedDate);
        }
        setDatePicker(null);
    };

    const applyDateRange = () => {
        if (fromDate && toDate && fromDate > toDate) {
            setError('The From date cannot be later than the To date.');
            return;
        }
        setBranchSales({});
        setExpandedBranchId(null);
        loadReportBranches(reportId, fromDate, toDate, selectedUserId);
    };

    const clearDateRange = () => {
        setFromDate(null);
        setToDate(null);
        setSelectedUserId('all');
        setSelectedBranchId('all');
        setError('');
        setBranchSales({});
        setExpandedBranchId(null);
        // The cleared values are passed explicitly because state updates are asynchronous.
        loadReportBranches(reportId, null, null, 'all');
    };

    const visibleBranches = selectedBranchId === 'all'
        ? branches
        : branches.filter(branch => String(branch.id) === selectedBranchId);

    const availableUsers = React.useMemo(() => {
        if (users.length > 0) return users;
        const list: {id: string; name: string}[] = [];
        const seen = new Set<string>();
        Object.values(branchSales).forEach(sales => {
            if (Array.isArray(sales)) {
                sales.forEach(s => {
                    const name = s.cashier_name;
                    const id = String(s.cashier_id || name || '');
                    if (name && id && !seen.has(id)) {
                        seen.add(id);
                        list.push({id, name});
                    }
                });
            }
        });
        return list;
    }, [users, branchSales]);

    const toggleSalesBranch = async branch => {
        const branchId = Number(branch.id);
        if (expandedBranchId === branchId) {
            setExpandedBranchId(null);
            return;
        }

        setExpandedBranchId(branchId);
        if (Object.prototype.hasOwnProperty.call(branchSales, String(branchId))) return;

        try {
            setSalesLoadingBranchId(branchId);
            const sales = await fetchPosSales(
                branchId,
                formatDateParam(fromDate),
                formatDateParam(toDate),
                selectedUserId !== 'all' ? Number(selectedUserId) : undefined,
            );
            setBranchSales(previous => ({...previous, [branchId]: sales}));
        } catch (err) {
            setBranchSales(previous => ({...previous, [branchId]: []}));
            console.error('Failed to load branch sales transactions:', err);
        } finally {
            setSalesLoadingBranchId(null);
        }
    };

    const getImageUri = imagePath => {
        if (!imagePath) return null;
        if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
            return imagePath;
        }
        return `${API_URL}${String(imagePath).replace(/^\/+/, '')}`;
    };

    const openDamageImage = imagePath => {
        const imageUri = getImageUri(imagePath);
        if (imageUri) setSelectedDamageImage(imageUri);
    };

    const getReportSubtitle = () => {
        if (reportId === 'sales') {
            return 'Sales totals broken down by branch.';
        }
        if (reportId === 'collections') {
            return 'Approved and pending collections broken down by branch.';
        }
        if (reportId === 'inventory') {
            return 'Product names and remaining quantities broken down by branch.';
        }
        if (reportId === 'attendance') {
            return 'Attendance rate per branch.';
        }
        if (reportId === 'payable') {
            return 'Outstanding payable amount per branch.';
        }
        if (reportId === 'payroll') {
            return 'Active employee count for all branches.';
        }
        if (reportId === 'quotations') {
            return 'Quotation count and total value for the Main Branch.';
        }
        if (reportId === 'damage') {
            return 'Damage reports and statuses broken down by branch.';
        }
        return 'Detailed owner report details will appear here for the selected report.';
    };

    const getBranchMetric = item => {
        if (reportId === 'sales') {
            return `₱${Number(item.total_sales || 0).toLocaleString('en-PH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })}`;
        }
        if (reportId === 'collections') {
            return `Approved ₱${Number(item.approved_collections || 0).toLocaleString('en-PH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })} · Pending ₱${Number(item.pending_collections || 0).toLocaleString('en-PH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })}`;
        }
        if (reportId === 'inventory') {
            return `${Number(item.total_products || 0).toLocaleString('en-PH')}`;
        }
        if (reportId === 'attendance') {
            return `${Number(item.attendance_rate || 0).toFixed(1)}%`;
        }
        if (reportId === 'payable') {
            if (item.is_paid) {
                return 'Paid';
            }
            return `₱${Number(item.total_payable || 0).toLocaleString('en-PH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })}`;
        }
        if (reportId === 'payroll') {
            return `${Number(item.employee_count || 0).toLocaleString('en-PH')}`;
        }
        if (reportId === 'quotations') {
            return `₱${Number(item.total_value || 0).toLocaleString('en-PH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })}`;
        }
        if (reportId === 'damage') {
            return `${Number(item.total_damage || 0).toLocaleString('en-PH')} total · ${Number(item.pending_damage || 0).toLocaleString('en-PH')} pending · ${Number(item.resolved_damage || 0).toLocaleString('en-PH')} fixed`;
        }
        return '-';
    };

    const getBranchMetricLabel = () => {
        if (reportId === 'sales') return 'Total Sales';
        if (reportId === 'collections') return 'Collections';
        if (reportId === 'inventory') return 'Products';
        if (reportId === 'attendance') return 'Attendance';
        if (reportId === 'payable') return 'Payables';
        if (reportId === 'payroll') return 'Employees';
        if (reportId === 'quotations') return 'Total Value';
        if (reportId === 'damage') return 'Damage Reports';
        return 'Value';
    };

    const renderBranchItem = ({item}) => {
        const isCollectionsReport = reportId === 'collections';
        const isInventoryReport = reportId === 'inventory';
        const isDamageReport = reportId === 'damage';
        const metric = getBranchMetric(item);
        const [approvedMetric, pendingMetric] = metric.split(' · ');

        if (isInventoryReport) {
            return (
                <View style={[styles.branchRow, styles.inventoryBranchRow]}>
                    <View style={styles.inventoryHeader}>
                        <View style={styles.branchInfo}>
                            <TextComponent
                                style={styles.branchName}
                                numberOfLines={1}
                                ellipsizeMode="tail">
                                {item.branch_name}
                            </TextComponent>
                            <TextComponent style={styles.branchLabel}>
                                {getBranchMetricLabel()}
                            </TextComponent>
                        </View>
                        <TextComponent style={styles.branchSales}>
                            {metric}
                        </TextComponent>
                    </View>
                    <View style={styles.productList}>
                        <View style={styles.productHeaderRow}>
                            <TextComponent style={styles.productHeaderText}>
                                Product
                            </TextComponent>
                            <TextComponent
                                style={[styles.productHeaderText, styles.productQuantity]}>
                                Remaining
                            </TextComponent>
                        </View>
                        {item.products?.length ? (
                            item.products.map(product => (
                                <View key={product.id} style={styles.productRow}>
                                    <TextComponent
                                        style={styles.productName}
                                        numberOfLines={1}
                                        ellipsizeMode="tail">
                                        {product.product_name || 'Unnamed product'}
                                    </TextComponent>
                                    <TextComponent style={styles.productQuantity}>
                                        {Number(
                                            product.quantity_on_hand || 0,
                                        ).toLocaleString('en-PH', {
                                            maximumFractionDigits: 2,
                                        })}
                                    </TextComponent>
                                </View>
                            ))
                        ) : (
                            <TextComponent style={styles.noProductsText}>
                                No products available.
                            </TextComponent>
                        )}
                    </View>
                </View>
            );
        }

        if (isDamageReport) {
            const damageItems = (item.damage_items || []).filter(damageItem =>
                Boolean(getImageUri(damageItem.image_path)),
            );
            const fixedDamageItems = damageItems.filter(damageItem =>
                ['Approved', 'Resolved'].includes(damageItem.status),
            );
            const activeDamageItems = damageItems.filter(damageItem =>
                !['Approved', 'Resolved'].includes(damageItem.status),
            );
            const renderDamageImageGroup = (label, group) => group.length > 0 && (
                <View style={styles.damageImageGroup}>
                    <TextComponent style={styles.damageImageTitle}>
                        {label}
                    </TextComponent>
                    <TextComponent style={styles.damageImageHint}>
                        Tap To View
                    </TextComponent>
                    <View style={styles.damageImageRow}>
                        {group.map(damageItem => (
                            <View key={damageItem.id} style={styles.damageImageItem}>
                                <TouchableOpacity
                                    onPress={() => openDamageImage(damageItem.image_path)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`View damage picture for ${damageItem.item_name || 'item'}`}>
                                    <Image
                                        source={{uri: getImageUri(damageItem.image_path)}}
                                        style={styles.damageImage}
                                        resizeMode="cover"
                                    />
                                </TouchableOpacity>
                                <TextComponent
                                    style={styles.damageImageItemName}
                                    numberOfLines={2}
                                    ellipsizeMode="tail">
                                    {damageItem.item_name || 'Unnamed item'}
                                </TextComponent>
                            </View>
                        ))}
                    </View>
                </View>
            );

            return (
                <View style={[styles.branchRow, styles.damageBranchRow]}>
                    <View style={styles.damageHeader}>
                        <View style={styles.branchInfo}>
                            <TextComponent
                                style={styles.branchName}
                                numberOfLines={1}
                                ellipsizeMode="tail">
                                {item.branch_name}
                            </TextComponent>
                            <TextComponent style={styles.branchLabel}>
                                {getBranchMetricLabel()}
                            </TextComponent>
                        </View>
                        <TextComponent
                            style={styles.damageMetric}
                            numberOfLines={2}
                            ellipsizeMode="middle">
                            {metric}
                        </TextComponent>
                    </View>
                    {damageItems.length > 0 && (
                        <View style={styles.damageImageSection}>
                            {renderDamageImageGroup('Damaged items', activeDamageItems)}
                            {renderDamageImageGroup('Fixed items', fixedDamageItems)}
                        </View>
                    )}
                </View>
            );
        }

        if (reportId === 'sales' || reportId === 'collections') {
            const branchId = Number(item.id);
            const isExpanded = expandedBranchId === branchId;
            const rawTransactions = branchSales[String(branchId)] || [];
            const transactions = selectedUserId === 'all'
                ? rawTransactions
                : rawTransactions.filter(t => !t.cashier_id || String(t.cashier_id) === selectedUserId);
            const isCollectionsBranch = reportId === 'collections';

            return (
                <View style={styles.salesBranchCard}>
                    <TouchableOpacity
                        style={[styles.branchRow, styles.salesBranchRow]}
                        onPress={() => toggleSalesBranch(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`View ${isCollectionsBranch ? 'collection' : 'sales'} transactions for ${item.branch_name}`}>
                        <View style={styles.branchInfo}>
                            <TextComponent
                                style={styles.branchName}
                                numberOfLines={1}
                                ellipsizeMode="tail">
                                {item.branch_name}
                            </TextComponent>
                            <TextComponent style={styles.branchLabel}>
                                {isCollectionsBranch
                                    ? 'Tap to view collection dates'
                                    : 'Tap to view sales dates'}
                            </TextComponent>
                        </View>
                        <View style={styles.salesBranchValue}>
                            {isCollectionsBranch ? (
                                <View style={[styles.collectionsMetrics, styles.collectionsHeaderMetrics]}>
                                    <TextComponent
                                        style={[styles.collectionsMetric, styles.approvedCollectionMetric]}
                                        numberOfLines={1}
                                        ellipsizeMode="tail">
                                        {approvedMetric}
                                    </TextComponent>
                                    <TextComponent
                                        style={[styles.collectionsMetric, styles.pendingCollectionMetric]}
                                        numberOfLines={1}
                                        ellipsizeMode="tail">
                                        {pendingMetric}
                                    </TextComponent>
                                </View>
                            ) : (
                                <TextComponent style={[styles.branchSales, styles.salesBranchAmount]}>
                                    {metric}
                                </TextComponent>
                            )}
                            <MaterialCommunityIcons
                                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                                size={20}
                                color="#01544c"
                            />
                        </View>
                    </TouchableOpacity>
                    {isExpanded && (
                        <View style={styles.salesTransactions}>
                            {salesLoadingBranchId === branchId ? (
                                <ActivityIndicator size="small" color="#01544c" />
                            ) : transactions.length > 0 ? (
                                transactions.map(transaction => {
                                    const cashierName = transaction.cashier_name || (transaction.cashier_id ? `User #${transaction.cashier_id}` : 'Admin');
                                    return (
                                        <View key={transaction.id} style={styles.transactionRow}>
                                            <View style={styles.transactionInfo}>
                                                <View style={styles.transactionTopLine}>
                                                    <TextComponent style={styles.transactionInvoice}>
                                                        {transaction.invoice_no || 'Sale'}
                                                    </TextComponent>
                                                    <View style={styles.transactionUserPill}>
                                                        <MaterialCommunityIcons
                                                            name="account"
                                                            size={12}
                                                            color="#01544c"
                                                        />
                                                        <TextComponent style={styles.transactionUserText}>
                                                            {cashierName}
                                                        </TextComponent>
                                                    </View>
                                                </View>
                                                <TextComponent style={styles.transactionDate}>
                                                    {formatTransactionDate(transaction.created_at)}
                                                </TextComponent>
                                                {isCollectionsBranch && (
                                                    <TextComponent
                                                        style={[
                                                            styles.transactionStatus,
                                                            transaction.collection_status === 'Approved'
                                                                ? styles.approvedTransactionStatus
                                                                : styles.pendingTransactionStatus,
                                                        ]}>
                                                        {transaction.collection_status || 'Pending'}
                                                    </TextComponent>
                                                )}
                                            </View>
                                            <TextComponent style={styles.transactionTotal}>
                                                ₱{Number(
                                                    isCollectionsBranch
                                                        ? Math.max(
                                                              0,
                                                              Number(transaction.payment || 0) -
                                                                  Number(transaction.change_due || 0),
                                                          )
                                                        : transaction.total || 0,
                                                ).toLocaleString('en-PH', {
                                                    minimumFractionDigits: 2,
                                                    maximumFractionDigits: 2,
                                                })}
                                            </TextComponent>
                                        </View>
                                    );
                                })
                            ) : (
                                <TextComponent style={styles.noTransactionsText}>
                                    No {isCollectionsBranch ? 'collection' : 'sales'} transactions for this date range.
                                </TextComponent>
                            )}
                        </View>
                    )}
                </View>
            );
        }

        return (
            <View
                style={[
                    styles.branchRow,
                    isCollectionsReport && styles.collectionsBranchRow,
                ]}>
                <View style={styles.branchInfo}>
                    <TextComponent
                        style={styles.branchName}
                        numberOfLines={1}
                        ellipsizeMode="tail">
                        {item.branch_name}
                    </TextComponent>
                    {!isCollectionsReport && (
                        <TextComponent
                            style={styles.branchLabel}
                            numberOfLines={1}>
                            {getBranchMetricLabel()}
                        </TextComponent>
                    )}
                </View>
                {isCollectionsReport ? (
                    <View style={styles.collectionsMetrics}>
                        <TextComponent
                            style={[styles.collectionsMetric, styles.approvedCollectionMetric]}
                            numberOfLines={1}
                            ellipsizeMode="middle">
                            {approvedMetric}
                        </TextComponent>
                        <TextComponent
                            style={[styles.collectionsMetric, styles.pendingCollectionMetric]}
                            numberOfLines={1}
                            ellipsizeMode="middle">
                            {pendingMetric}
                        </TextComponent>
                    </View>
                ) : (
                    <TextComponent
                        style={styles.branchSales}
                        numberOfLines={1}
                        ellipsizeMode="middle">
                        {metric}
                    </TextComponent>
                )}
            </View>
        );
    };

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="#01544c" />
            <LinearGradient
                colors={['#01544c', '#01433d']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={styles.header}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.backButton}>
                    <MaterialCommunityIcons
                        name="arrow-left"
                        size={22}
                        color="#fff"
                    />
                </TouchableOpacity>
                <View style={styles.headerTextWrap}>
                    <TextComponent style={styles.headerTitle}>
                        {title}
                    </TextComponent>
                    <TextComponent style={styles.headerSubtitle}>
                        {getReportSubtitle()}
                    </TextComponent>
                </View>
            </LinearGradient>

            <ScrollView
                style={styles.contentScroll}
                contentContainerStyle={styles.contentScrollContainer}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled">
                {['sales', 'collections', 'inventory', 'attendance', 'payable', 'payroll', 'quotations', 'damage'].includes(reportId) ? (
                    <>
                        {['sales', 'collections'].includes(reportId) && (
                            <View style={styles.dateFilterCard}>
                                <TextComponent style={styles.dateFilterTitle}>
                                    Branch
                                </TextComponent>
                                <View style={styles.branchPickerWrap}>
                                    <Picker
                                        selectedValue={selectedBranchId}
                                        onValueChange={value => setSelectedBranchId(String(value))}
                                        style={styles.branchPicker}>
                                        <Picker.Item label="All branches" value="all" />
                                        {branches.map(branch => (
                                            <Picker.Item
                                                key={branch.id}
                                                label={branch.branch_name}
                                                value={String(branch.id)}
                                            />
                                        ))}
                                    </Picker>
                                </View>

                                {availableUsers.length > 0 && (
                                    <>
                                        <TextComponent style={styles.dateFilterTitle}>
                                            Filter by User / Cashier
                                        </TextComponent>
                                        <ScrollView
                                            horizontal
                                            showsHorizontalScrollIndicator={false}
                                            style={styles.userChipsScroll}
                                            contentContainerStyle={styles.userChipsContainer}>
                                            <TouchableOpacity
                                                style={[
                                                    styles.userChip,
                                                    selectedUserId === 'all' && styles.userChipActive,
                                                ]}
                                                onPress={() => setSelectedUserId('all')}>
                                                <TextComponent
                                                    style={[
                                                        styles.userChipText,
                                                        selectedUserId === 'all' && styles.userChipTextActive,
                                                    ]}>
                                                    All Users
                                                </TextComponent>
                                            </TouchableOpacity>
                                            {availableUsers.map(user => {
                                                const isSelected = selectedUserId === String(user.id);
                                                return (
                                                    <TouchableOpacity
                                                        key={String(user.id)}
                                                        style={[
                                                            styles.userChip,
                                                            isSelected && styles.userChipActive,
                                                        ]}
                                                        onPress={() => setSelectedUserId(isSelected ? 'all' : String(user.id))}>
                                                        <MaterialCommunityIcons
                                                            name="account"
                                                            size={13}
                                                            color={isSelected ? '#ffffff' : '#01544c'}
                                                        />
                                                        <TextComponent
                                                            style={[
                                                                styles.userChipText,
                                                                isSelected && styles.userChipTextActive,
                                                            ]}>
                                                            {user.name}
                                                        </TextComponent>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </ScrollView>
                                    </>
                                )}

                                <TextComponent style={styles.dateFilterTitle}>
                                    {reportId === 'sales' ? 'Sales date range' : 'Collections date range'}
                                </TextComponent>
                                <View style={styles.dateFilterRow}>
                                    <TouchableOpacity
                                        style={styles.dateField}
                                        onPress={() => setDatePicker('from')}>
                                        <TextComponent style={styles.dateFieldLabel}>
                                            From
                                        </TextComponent>
                                        <TextComponent style={styles.dateFieldValue}>
                                            {formatDateLabel(fromDate)}
                                        </TextComponent>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.dateField}
                                        onPress={() => setDatePicker('to')}>
                                        <TextComponent style={styles.dateFieldLabel}>
                                            To
                                        </TextComponent>
                                        <TextComponent style={styles.dateFieldValue}>
                                            {formatDateLabel(toDate)}
                                        </TextComponent>
                                    </TouchableOpacity>
                                </View>
                                <View style={styles.dateActionRow}>
                                    <TouchableOpacity
                                        style={styles.applyDateButton}
                                        onPress={applyDateRange}>
                                        <TextComponent style={styles.applyDateText}>
                                            Apply dates
                                        </TextComponent>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.clearDateButton}
                                        onPress={clearDateRange}>
                                        <TextComponent style={styles.clearDateText}>
                                            Clear
                                        </TextComponent>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                        {datePicker && (
                            <DateTimePicker
                                value={datePicker === 'from' ? fromDate || new Date() : toDate || new Date()}
                                mode="date"
                                display="default"
                                maximumDate={datePicker === 'from' ? toDate || undefined : undefined}
                                minimumDate={datePicker === 'to' ? fromDate || undefined : undefined}
                                onChange={applyDate}
                            />
                        )}
                        {loading ? (
                            <View style={styles.loaderContainer}>
                                <ActivityIndicator size="large" color="#01544c" />
                            </View>
                        ) : error ? (
                            <View style={styles.bodyCard}>
                                <TextComponent style={styles.bodyText}>
                                    {error}
                                </TextComponent>
                            </View>
                        ) : visibleBranches.length > 0 ? (
                            <View style={styles.branchesList}>
                                {visibleBranches.map(item => (
                                    <View key={item.id.toString()}>
                                        {renderBranchItem({item})}
                                    </View>
                                ))}
                            </View>
                        ) : (
                            <View style={styles.bodyCard}>
                                <TextComponent style={styles.bodyText}>
                                    No branch data available.
                                </TextComponent>
                            </View>
                        )}
                    </>
                ) : (
                    <View style={styles.bodyCard}>
                        <TextComponent style={styles.bodyText}>
                            Report ID: {reportId}
                        </TextComponent>
                        <TextComponent style={styles.bodyText}>
                            This screen is now reachable from the owner report
                            dashboard.
                        </TextComponent>
                    </View>
                )}

                <View style={styles.reportFooter}>
                    <TextComponent style={styles.reportFooterText}>
                        GV Aluminum & Glass Works
                    </TextComponent>
                    <TextComponent style={styles.reportFooterVersion}>
                        v1.0.0
                    </TextComponent>
                </View>
            </ScrollView>
            <Modal
                visible={Boolean(selectedDamageImage)}
                transparent
                animationType="fade"
                onRequestClose={() => setSelectedDamageImage(null)}>
                <View style={styles.imageModalBackdrop}>
                    <TouchableOpacity
                        style={styles.imageModalClose}
                        onPress={() => setSelectedDamageImage(null)}
                        accessibilityRole="button"
                        accessibilityLabel="Close damage picture">
                        <MaterialCommunityIcons name="close" size={24} color="#fff" />
                    </TouchableOpacity>
                    {selectedDamageImage && (
                        <Image
                            source={{uri: selectedDamageImage}}
                            style={styles.fullDamageImage}
                            resizeMode="contain"
                        />
                    )}
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#f8fafc',
    },
    header: {
        paddingTop: Platform.OS === 'ios' ? 52 : 36,
        paddingBottom: 16,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.15,
        shadowRadius: 4,
    },
    backButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: 'rgba(255,255,255,0.18)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTextWrap: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 19,
        fontWeight: '700',
        color: '#ffffff',
    },
    headerSubtitle: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.8)',
        marginTop: 2,
    },
    contentScroll: {
        flex: 1,
    },
    contentScrollContainer: {
        padding: 16,
        paddingBottom: 60,
    },
    branchesList: {
        width: '100%',
    },
    reportFooter: {
        alignItems: 'center',
        paddingVertical: 24,
        marginTop: 10,
    },
    reportFooterText: {
        fontSize: 12,
        color: '#94a3b8',
        fontWeight: '600',
    },
    reportFooterVersion: {
        fontSize: 11,
        color: '#cbd5e1',
        marginTop: 2,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1e293b',
        marginBottom: 12,
    },
    sectionSubtitle: {
        fontSize: 14,
        color: '#64748b',
        marginBottom: 20,
    },
    dateFilterCard: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        padding: 12,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    userChipsScroll: {
        marginBottom: 12,
    },
    userChipsContainer: {
        flexDirection: 'row',
        gap: 8,
        paddingVertical: 2,
    },
    userChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: '#f1f5f9',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        gap: 5,
    },
    userChipActive: {
        backgroundColor: '#01544c',
        borderColor: '#01544c',
    },
    userChipText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#334155',
    },
    userChipTextActive: {
        color: '#ffffff',
        fontWeight: '700',
    },
    dateFilterTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#1e293b',
        marginBottom: 9,
    },
    branchPickerWrap: {
        height: 48,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        backgroundColor: '#f8fafc',
        overflow: 'hidden',
        justifyContent: 'center',
    },
    branchPicker: {
        color: '#0f172a',
    },
    dateFilterRow: {
        flexDirection: 'row',
        gap: 8,
    },
    dateField: {
        flex: 1,
        minHeight: 52,
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#cbd5e1',
        backgroundColor: '#f8fafc',
    },
    dateFieldLabel: {
        fontSize: 11,
        color: '#64748b',
        marginBottom: 3,
    },
    dateFieldValue: {
        fontSize: 13,
        fontWeight: '600',
        color: '#01544c',
    },
    dateActionRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 10,
    },
    applyDateButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 38,
        borderRadius: 8,
        backgroundColor: '#01544c',
    },
    applyDateText: {
        color: '#ffffff',
        fontSize: 13,
        fontWeight: '700',
    },
    clearDateButton: {
        paddingHorizontal: 18,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 38,
        borderRadius: 8,
        backgroundColor: '#e2e8f0',
    },
    clearDateText: {
        color: '#334155',
        fontSize: 13,
        fontWeight: '700',
    },
    bodyCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 18,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    bodyText: {
        fontSize: 14,
        color: '#334155',
        marginBottom: 10,
    },
    loaderContainer: {
        marginTop: 24,
        padding: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    branchRow: {
        backgroundColor: '#fff',
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 14,
        minHeight: 76,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    salesBranchCard: {
        marginBottom: 12,
        borderRadius: 12,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        overflow: 'hidden',
    },
    salesBranchRow: {
        marginBottom: 0,
        borderWidth: 0,
        minHeight: 72,
    },
    salesBranchValue: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 6,
    },
    salesBranchAmount: {
        maxWidth: '90%',
        fontSize: 13,
        textAlign: 'right',
    },
    salesTransactions: {
        paddingHorizontal: 14,
        paddingBottom: 12,
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
    },
    transactionRow: {
        minHeight: 48,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    transactionInfo: {
        flex: 1,
        minWidth: 0,
        marginRight: 8,
    },
    transactionInvoice: {
        fontSize: 12,
        fontWeight: '700',
        color: '#1e293b',
    },
    transactionTopLine: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexWrap: 'wrap',
    },
    transactionUserPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#e6f5f3',
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 8,
        gap: 3,
    },
    transactionUserText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#01544c',
    },
    transactionDate: {
        marginTop: 3,
        fontSize: 11,
        color: '#64748b',
    },
    transactionCashierRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 3,
    },
    transactionCashier: {
        fontSize: 11,
        fontWeight: '600',
        color: '#01544c',
    },
    transactionStatus: {
        marginTop: 3,
        fontSize: 10,
        fontWeight: '700',
    },
    approvedTransactionStatus: {color: '#16a34a'},
    pendingTransactionStatus: {color: '#d97706'},
    transactionTotal: {
        fontSize: 13,
        fontWeight: '800',
        color: '#01544c',
    },
    noTransactionsText: {
        paddingTop: 12,
        fontSize: 12,
        color: '#64748b',
        textAlign: 'center',
    },
    branchInfo: {
        flex: 1,
        minWidth: 0,
        marginRight: 10,
    },
    branchName: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1e293b',
    },
    branchLabel: {
        fontSize: 12,
        color: '#64748b',
        marginTop: 4,
    },
    collectionsBranchRow: {
        minHeight: 88,
        paddingVertical: 16,
    },
    inventoryBranchRow: {
        alignItems: 'stretch',
        flexDirection: 'column',
    },
    damageBranchRow: {
        alignItems: 'stretch',
        flexDirection: 'column',
        paddingVertical: 14,
    },
    damageHeader: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    damageMetric: {
        flex: 1.6,
        fontSize: 12,
        lineHeight: 17,
        fontWeight: '700',
        color: '#01544c',
        textAlign: 'right',
    },
    damageImageSection: {
        width: '100%',
        marginTop: 12,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
    },
    damageImageGroup: {
        width: 92,
        flexGrow: 0,
        flexShrink: 0,
        marginBottom: 10,
    },
    damageImageTitle: {
        fontSize: 11,
        fontWeight: '700',
        color: '#64748b',
    },
    damageImageHint: {
        fontSize: 11,
        fontWeight: '700',
        color: '#01544c',
        marginTop: 2,
        marginBottom: 8,
    },
    damageImageRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 5,
    },
    damageImageItem: {
        width: 78,
        alignItems: 'center',
    },
    damageImage: {
        width: 64,
        height: 64,
        borderRadius: 8,
        backgroundColor: '#e2e8f0',
    },
    damageImageItemName: {
        width: '100%',
        marginTop: 4,
        fontSize: 10,
        lineHeight: 13,
        color: '#334155',
        textAlign: 'center',
    },
    imageModalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
    imageModalClose: {
        position: 'absolute',
        top: 48,
        right: 18,
        zIndex: 1,
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)',
    },
    fullDamageImage: {
        width: '100%',
        height: '78%',
    },
    inventoryHeader: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    productList: {
        width: '100%',
        marginTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
    },
    productRow: {
        minHeight: 42,
        paddingVertical: 9,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    productHeaderRow: {
        paddingVertical: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
    },
    productHeaderText: {
        flex: 1,
        fontSize: 11,
        fontWeight: '700',
        color: '#64748b',
        textTransform: 'uppercase',
    },
    productName: {
        flex: 1,
        marginRight: 12,
        fontSize: 13,
        color: '#334155',
    },
    productQuantity: {
        minWidth: 48,
        fontSize: 14,
        fontWeight: '700',
        color: '#01544c',
        textAlign: 'right',
    },
    noProductsText: {
        paddingTop: 10,
        fontSize: 13,
        color: '#64748b',
    },
    collectionsMetrics: {
        flex: 1.5,
        minWidth: 0,
        alignItems: 'flex-end',
        gap: 4,
    },
    collectionsHeaderMetrics: {
        flex: 0,
        width: 132,
    },
    collectionsMetric: {
        maxWidth: '100%',
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '700',
        textAlign: 'right',
    },
    approvedCollectionMetric: {color: '#01544c'},
    pendingCollectionMetric: {color: '#64748b'},
    branchSales: {
        fontSize: 15,
        fontWeight: '700',
        color: '#01544c',
    },
    emptyList: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: 20,
    },
});

export default ReportDetailScreen;
