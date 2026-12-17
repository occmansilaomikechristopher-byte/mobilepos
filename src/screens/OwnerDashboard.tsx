// @ts-nocheck
import React, {useState, useCallback} from 'react';
import {
    View,
    StyleSheet,
    StatusBar,
    ScrollView,
    RefreshControl,
    TouchableOpacity,
    Platform,
    ActivityIndicator,
    Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useFocusEffect} from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import LinearGradient from 'react-native-linear-gradient';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {TextComponent} from '../components';
import {
    BranchComparisonChart,
    SalesTrendChart,
} from '../components/OwnerInsightsCharts';
import {
    DatePreset,
    fetchOwnerBusinessInsights,
    getActualCollection,
    OwnerBusinessInsights,
    TrendGranularity,
} from '../utils/ownerInsightsService';

const {width: SCREEN_WIDTH} = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2;

interface ReportCard {
    id: string;
    title: string;
    icon: string;
    description: string;
    color: string;
    bgColor: string;
    route?: string;
}

const DATE_PRESETS: Array<{key: DatePreset; label: string}> = [
    {key: 'today', label: 'Today'},
    {key: 'week', label: 'This Week'},
    {key: 'month', label: 'This Month'},
    {key: 'year', label: 'This Year'},
    {key: 'custom', label: 'Custom'},
];

const TREND_TABS: Array<{key: TrendGranularity; label: string}> = [
    {key: 'daily', label: 'Daily'},
    {key: 'weekly', label: 'Weekly'},
    {key: 'monthly', label: 'Monthly'},
    {key: 'yearly', label: 'Yearly'},
];

const formatPeso = (val: number) =>
    `₱${Number(val || 0).toLocaleString('en-PH', {maximumFractionDigits: 0})}`;

const formatShortDate = (date: Date | null) =>
    date
        ? date.toLocaleDateString('en-PH', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
          })
        : 'Select';

const OwnerDashboard = ({navigation}) => {
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(true);
    const [filterLoading, setFilterLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    // Date filter state
    const [datePreset, setDatePreset] = useState<DatePreset>('month');
    const [customFrom, setCustomFrom] = useState<Date | null>(
        new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    );
    const [customTo, setCustomTo] = useState<Date | null>(new Date());
    const [activePicker, setActivePicker] = useState<'from' | 'to' | null>(null);

    // Sales trend granularity
    const [trendTab, setTrendTab] = useState<TrendGranularity>('monthly');
    const [showAllActivities, setShowAllActivities] = useState(false);

    // Consolidated live Business Insights & Data Freshness
    const [insights, setInsights] = useState<OwnerBusinessInsights | null>(null);
    const [dataStatus, setDataStatus] = useState<'loading' | 'updated' | 'failed'>('loading');
    const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
    const [fetchError, setFetchError] = useState<string | null>(null);

    const loadOwnerData = async (
        presetOverride: DatePreset = datePreset,
        fromOverride: Date | null = customFrom,
        toOverride: Date | null = customTo,
        isFilterChange = false,
    ) => {
        try {
            setDataStatus('loading');
            setFetchError(null);
            if (isFilterChange) {
                setFilterLoading(true);
            } else if (!insights) {
                setLoading(true);
            }
            const userName = await AsyncStorage.getItem('name');
            setName(userName || 'Owner');

            const data = await fetchOwnerBusinessInsights(
                presetOverride,
                fromOverride,
                toOverride,
            );
            setInsights(data);
            setLastUpdatedAt(new Date());
            setDataStatus('updated');
        } catch (error: any) {
            console.error('Error loading owner business insights:', error);
            setDataStatus('failed');
            setFetchError(
                error?.message || 'Unable to retrieve latest business data. Showing last available data.',
            );
        } finally {
            setLoading(false);
            setFilterLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadOwnerData(datePreset, customFrom, customTo, false);
        }, [datePreset, customFrom, customTo]),
    );

    const handleSelectPreset = (preset: DatePreset) => {
        setDatePreset(preset);
        if (preset !== 'custom') {
            loadOwnerData(preset, customFrom, customTo, true);
        }
    };

    const handlePickerChange = (_event: any, selected?: Date) => {
        const target = activePicker;
        setActivePicker(null);
        if (!selected || !target) return;

        if (target === 'from') {
            const nextFrom = selected;
            const nextTo = customTo && selected > customTo ? selected : customTo;
            setCustomFrom(nextFrom);
            if (nextTo !== customTo) setCustomTo(nextTo);
            loadOwnerData('custom', nextFrom, nextTo, true);
        } else {
            const nextTo = selected;
            const nextFrom = customFrom && selected < customFrom ? selected : customFrom;
            setCustomTo(nextTo);
            if (nextFrom !== customFrom) setCustomFrom(nextFrom);
            loadOwnerData('custom', nextFrom, nextTo, true);
        }
    };

    const handleLogout = async () => {
        await AsyncStorage.multiRemove(['userType', 'userid', 'name', 'branch_name']);
        navigation.reset({index: 0, routes: [{name: 'MainScreen'}]});
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadOwnerData(datePreset, customFrom, customTo, false);
        setRefreshing(false);
    };

    const initials =
        (name || 'O')
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map(part => part[0])
            .join('')
            .toUpperCase() || 'O';

    const salesTotal = insights?.totalSales ?? 0;
    const approvedCollections = insights?.approvedCollections ?? 0;
    const pendingCollections = insights?.pendingCollections ?? 0;
    const rejectedCollections = insights?.rejectedCollections ?? 0;
    const outstandingBalance = insights?.outstandingBalance ?? 0;
    const inventoryCount = insights?.totalActiveProducts ?? 0;
    const salesGrowthPct = insights?.salesGrowthPct ?? 0;
    const collectionsGrowthPct = insights?.collectionsGrowthPct ?? 0;
    const collectionRatePct = insights?.collectionRatePct ?? 0;
    const inStockCount = insights?.inStockCount ?? 0;
    const lowStockProducts = insights?.lowStockProducts ?? [];
    const outOfStockProducts = insights?.outOfStockProducts ?? [];
    const branchPerformance = insights?.branchPerformance ?? [];
    const alerts = insights?.alerts ?? [];
    const recommendations = insights?.recommendations ?? [];
    const executiveSummary =
        insights?.executiveSummary || 'Insufficient data to generate business summary.';
    const recentActivities = insights?.recentActivities ?? [];
    const topProducts = insights?.topProducts ?? [];
    const collectionHistory = insights?.collectionHistory ?? [];
    const trendData = insights?.trends?.[trendTab] ?? [];

    const formatLastUpdated = (dt: Date | null) =>
        dt
            ? dt.toLocaleString('en-PH', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
              })
            : 'Not yet updated';

    const formatTrendLabel = (pct: number | null, suffix: string) => {
        if (pct === null) return suffix;
        const arrow = pct >= 0 ? '↑' : '↓';
        return `${arrow} ${pct >= 0 ? '+' : ''}${pct}% ${suffix}`;
    };

    const reportCards: ReportCard[] = [
        {
            id: 'sales',
            title: 'Sales Report',
            icon: 'chart-line',
            description: 'View sales analytics\nand summaries',
            color: '#16a34a',
            bgColor: '#dcfce7',
        },
        {
            id: 'attendance',
            title: 'Attendance Report',
            icon: 'calendar-check',
            description: 'Track attendance\nrate',
            color: '#2563eb',
            bgColor: '#dbeafe',
        },
        {
            id: 'collections',
            title: 'Collections Report',
            icon: 'wallet',
            description: 'View collected\npayments',
            color: '#7c3aed',
            bgColor: '#ede9fe',
        },
        {
            id: 'payable',
            title: 'Payable Report',
            icon: 'hand-coin',
            description: 'View payable orders',
            color: '#d97706',
            bgColor: '#fef3c7',
        },
        {
            id: 'inventory',
            title: 'Inventory Report',
            icon: 'cube-outline',
            description: 'Check stock levels\nand inventory',
            color: '#1d4ed8',
            bgColor: '#dbeafe',
        },
        {
            id: 'payroll',
            title: 'Payroll Report',
            icon: 'account-group',
            description: 'View payroll details',
            color: '#7c3aed',
            bgColor: '#ede9fe',
        },
        {
            id: 'damage',
            title: 'Damage Report',
            icon: 'alert-circle',
            description: 'View damaged items\nand reports',
            color: '#dc2626',
            bgColor: '#fee2e2',
        },
        {
            id: 'quotations',
            title: 'Quotations Report',
            icon: 'file-document-edit',
            description: 'View quotations\nand estimates',
            color: '#db2777',
            bgColor: '#fce7f3',
        },
    ];

    if (loading) {
        return (
            <LinearGradient colors={['#01544c', '#01433d']} style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#f4b42e" />
                <TextComponent style={styles.loadingText}>Loading Owner Business Insights...</TextComponent>
            </LinearGradient>
        );
    }

    const salesChartWidth = Math.max(185, Math.round((SCREEN_WIDTH - 64) * 0.6));

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="#01544c" />

            {/* ── STICKY ADMINISTRATOR HEADER ─────────────────────────────── */}
            <LinearGradient
                colors={['#01544c', '#01433d']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={styles.stickyHeader}>
                <View style={styles.decorCircle1} />
                <View style={styles.decorCircle2} />

                <View style={styles.headerTopRow}>
                    <View style={styles.logoWrap}>
                        <View style={styles.logoIconBadge}>
                            <MaterialCommunityIcons name="home-city" size={20} color="#f4b42e" />
                        </View>
                        <View style={styles.logoTextBlock}>
                            <TextComponent style={styles.logoTextMain}>GV ALUMINUM &</TextComponent>
                            <TextComponent style={styles.logoTextMain}>GLASS WORKS</TextComponent>
                            <TextComponent style={styles.logoTextSub}>Quality · Precision · Trust</TextComponent>
                        </View>
                    </View>
                    <View style={styles.headerActions}>
                        <TouchableOpacity style={styles.refreshBtn} onPress={handleRefresh}>
                            <MaterialCommunityIcons name="refresh" size={18} color="#fff" />
                        </TouchableOpacity>
                        <View style={styles.avatarBadge}>
                            <TextComponent style={styles.avatarText}>{initials}</TextComponent>
                        </View>
                    </View>
                </View>

                <View style={styles.adminRow}>
                    <TextComponent style={styles.welcomeName}>{name || 'Owner'}</TextComponent>
                    <View style={styles.adminPill}>
                        <MaterialCommunityIcons name="crown" size={12} color="#f4b42e" />
                        <TextComponent style={styles.adminPillText}>Owner</TextComponent>
                    </View>
                </View>

                <View style={styles.goldDivider} />
            </LinearGradient>

            {/* ── SCROLLABLE CONTENT ──────────────────────────────────────── */}
            <ScrollView
                style={styles.content}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        colors={['#01544c']}
                        tintColor="#01544c"
                    />
                }>

                {/* ── DATE FILTER BAR ────────────────────────────────────── */}
                <View style={styles.filterContainer}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.filterScroll}>
                        {DATE_PRESETS.map(p => {
                            const active = datePreset === p.key;
                            return (
                                <TouchableOpacity
                                    key={p.key}
                                    style={[styles.filterPill, active && styles.filterPillActive]}
                                    onPress={() => handleSelectPreset(p.key)}>
                                    <TextComponent
                                        style={[
                                            styles.filterPillText,
                                            active && styles.filterPillTextActive,
                                        ]}>
                                        {p.label}
                                    </TextComponent>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>

                    {datePreset === 'custom' && (
                        <View style={styles.customDateRow}>
                            <TouchableOpacity
                                style={styles.datePickBtn}
                                onPress={() => setActivePicker('from')}>
                                <MaterialCommunityIcons name="calendar" size={14} color="#01544c" />
                                <TextComponent style={styles.datePickText}>
                                    From: {formatShortDate(customFrom)}
                                </TextComponent>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.datePickBtn}
                                onPress={() => setActivePicker('to')}>
                                <MaterialCommunityIcons name="calendar" size={14} color="#01544c" />
                                <TextComponent style={styles.datePickText}>
                                    To: {formatShortDate(customTo)}
                                </TextComponent>
                            </TouchableOpacity>
                        </View>
                    )}

                    {filterLoading && (
                        <View style={styles.filterLoadingRow}>
                            <ActivityIndicator size="small" color="#01544c" />
                            <TextComponent style={styles.filterLoadingText}>
                                Updating insights for {insights?.dateRange.label || datePreset}...
                            </TextComponent>
                        </View>
                    )}

                    {/* Data Freshness Indicator */}
                    <View style={styles.freshnessBar}>
                        <View style={styles.freshnessLeft}>
                            <MaterialCommunityIcons
                                name={
                                    dataStatus === 'failed'
                                        ? 'cloud-alert'
                                        : dataStatus === 'loading'
                                        ? 'cloud-sync-outline'
                                        : 'cloud-check-outline'
                                }
                                size={14}
                                color={
                                    dataStatus === 'failed'
                                        ? '#dc2626'
                                        : dataStatus === 'loading'
                                        ? '#d97706'
                                        : '#15803d'
                                }
                            />
                            <TextComponent style={styles.freshnessTime}>
                                Last Updated: {formatLastUpdated(lastUpdatedAt)}
                            </TextComponent>
                        </View>
                        <View
                            style={[
                                styles.freshnessBadge,
                                dataStatus === 'failed'
                                    ? styles.freshnessBadgeFailed
                                    : dataStatus === 'loading'
                                    ? styles.freshnessBadgeLoading
                                    : styles.freshnessBadgeOk,
                            ]}>
                            <TextComponent
                                style={[
                                    styles.freshnessBadgeText,
                                    {
                                        color:
                                            dataStatus === 'failed'
                                                ? '#b91c1c'
                                                : dataStatus === 'loading'
                                                ? '#b45309'
                                                : '#15803d',
                                    },
                                ]}>
                                {dataStatus === 'failed'
                                    ? 'Failed'
                                    : dataStatus === 'loading'
                                    ? 'Loading'
                                    : 'Updated'}
                            </TextComponent>
                        </View>
                    </View>

                    {dataStatus === 'failed' && fetchError ? (
                        <View style={styles.fetchErrorBanner}>
                            <MaterialCommunityIcons name="alert-circle-outline" size={15} color="#dc2626" />
                            <TextComponent style={styles.fetchErrorText}>{fetchError}</TextComponent>
                        </View>
                    ) : null}
                </View>

                {activePicker && (
                    <DateTimePicker
                        value={(activePicker === 'from' ? customFrom : customTo) || new Date()}
                        mode="date"
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        onChange={handlePickerChange}
                    />
                )}

                {/* ── STATS STRIP CARD ───────────────────────────────────── */}
                <View style={styles.statsCardContainer}>
                    <LinearGradient
                        colors={['#01544c', '#01433d']}
                        start={{x: 0, y: 0}}
                        end={{x: 1, y: 1}}
                        style={styles.statsStrip}>
                        <View style={styles.statItem}>
                            <MaterialCommunityIcons name="chart-bar" size={22} color="#f4b42e" />
                            <TextComponent style={styles.statValue}>
                                {formatPeso(salesTotal)}
                            </TextComponent>
                            <TextComponent style={styles.statLabel}>Total Sales</TextComponent>
                            <TextComponent
                                style={[
                                    styles.statTrend,
                                    salesGrowthPct !== null && salesGrowthPct < 0 && styles.statTrendDown,
                                ]}>
                                {formatTrendLabel(salesGrowthPct, 'vs prev')}
                            </TextComponent>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <MaterialCommunityIcons name="wallet" size={22} color="#f4b42e" />
                            <TextComponent style={styles.statValue}>
                                {formatPeso(approvedCollections)}
                            </TextComponent>
                            <TextComponent style={styles.statLabel}>Total Collections</TextComponent>
                            <TextComponent
                                style={[
                                    styles.statTrend,
                                    collectionsGrowthPct !== null &&
                                        collectionsGrowthPct < 0 &&
                                        styles.statTrendDown,
                                ]}>
                                {formatTrendLabel(collectionsGrowthPct, 'approved')}
                            </TextComponent>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <MaterialCommunityIcons name="cube-outline" size={22} color="#f4b42e" />
                            <TextComponent style={styles.statValue}>{inventoryCount}</TextComponent>
                            <TextComponent style={styles.statLabel}>Total Products</TextComponent>
                            <TextComponent style={styles.statTrend}>
                                {inStockCount} In Stock
                            </TextComponent>
                        </View>
                    </LinearGradient>
                </View>

                {/* ── DASHBOARD SUMMARY GUIDE (Preserved) ────────────────── */}
                <View style={[styles.insightsCard, {marginHorizontal: 16, marginTop: 12}]}>
                    <View style={styles.insightsHeader}>
                        <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color="#01544c" />
                        <TextComponent style={styles.insightsTitle}>Dashboard Summary Guide</TextComponent>
                    </View>
                    <TouchableOpacity
                        style={styles.insightRow}
                        onPress={() =>
                            navigation.navigate('ReportDetailScreen', {
                                title: 'Sales Report',
                                reportId: 'sales',
                            })
                        }>
                        <View style={[styles.insightIconWrap, {backgroundColor: '#dcfce7'}]}>
                            <MaterialCommunityIcons name="chart-bar" size={16} color="#01544c" />
                        </View>
                        <View style={styles.insightTextWrap}>
                            <TextComponent style={styles.insightItemTitle}>Total Sales</TextComponent>
                            <TextComponent style={styles.insightItemDesc}>
                                Combined gross sales from all POS transactions across all branches.
                            </TextComponent>
                        </View>
                        <MaterialCommunityIcons name="chevron-right" size={18} color="#94a3b8" />
                    </TouchableOpacity>
                    <View style={styles.insightDivider} />
                    <TouchableOpacity
                        style={styles.insightRow}
                        onPress={() =>
                            navigation.navigate('ReportDetailScreen', {
                                title: 'Collections Report',
                                reportId: 'collections',
                            })
                        }>
                        <View style={[styles.insightIconWrap, {backgroundColor: '#ede9fe'}]}>
                            <MaterialCommunityIcons name="wallet" size={16} color="#7c3aed" />
                        </View>
                        <View style={styles.insightTextWrap}>
                            <TextComponent style={styles.insightItemTitle}>Total Collections</TextComponent>
                            <TextComponent style={styles.insightItemDesc}>
                                Total approved payments collected from POS sales across all branches.
                            </TextComponent>
                        </View>
                        <MaterialCommunityIcons name="chevron-right" size={18} color="#94a3b8" />
                    </TouchableOpacity>
                    <View style={styles.insightDivider} />
                    <TouchableOpacity
                        style={styles.insightRow}
                        onPress={() =>
                            navigation.navigate('ReportDetailScreen', {
                                title: 'Inventory Report',
                                reportId: 'inventory',
                            })
                        }>
                        <View style={[styles.insightIconWrap, {backgroundColor: '#e0f2fe'}]}>
                            <MaterialCommunityIcons name="cube-outline" size={16} color="#0284c7" />
                        </View>
                        <View style={styles.insightTextWrap}>
                            <TextComponent style={styles.insightItemTitle}>Total Products</TextComponent>
                            <TextComponent style={styles.insightItemDesc}>
                                Total active products currently tracked in inventory across all branches.
                            </TextComponent>
                        </View>
                        <MaterialCommunityIcons name="chevron-right" size={18} color="#94a3b8" />
                    </TouchableOpacity>
                </View>

                {/* ── EXECUTIVE SUMMARY ──────────────────────────────────── */}
                <View style={styles.execSummaryCard}>
                    <View style={styles.execSummaryHeader}>
                        <MaterialCommunityIcons name="text-box-check-outline" size={18} color="#01544c" />
                        <TextComponent style={styles.biHeaderTitle}>Executive Summary</TextComponent>
                    </View>
                    <TextComponent style={styles.execSummaryText}>{executiveSummary}</TextComponent>
                </View>

                {/* ── BUSINESS INSIGHTS (3-Column Live Summary) ──────────── */}
                <View style={styles.biCard}>
                    <View style={styles.biCardHeader}>
                        <View style={styles.biHeaderLeft}>
                            <MaterialCommunityIcons name="trending-up" size={18} color="#01544c" />
                            <TextComponent style={styles.biHeaderTitle}>Business Insights</TextComponent>
                        </View>
                        <View style={styles.liveBadge}>
                            <View style={styles.liveDot} />
                            <TextComponent style={styles.liveBadgeText}>Live Data</TextComponent>
                        </View>
                    </View>

                    <View style={styles.biGrid3}>
                        <View style={styles.biSubCard}>
                            <View style={styles.biSubTop}>
                                <View style={[styles.biMiniIcon, {backgroundColor: '#dcfce7'}]}>
                                    <MaterialCommunityIcons name="chart-bar" size={14} color="#16a34a" />
                                </View>
                                <TextComponent style={styles.biSubTitle}>Sales Performance</TextComponent>
                            </View>
                            <TextComponent
                                style={[
                                    styles.biBigValue,
                                    {color: (salesGrowthPct ?? 0) >= 0 ? '#16a34a' : '#dc2626'},
                                ]}>
                                {(salesGrowthPct ?? 0) >= 0 ? '↑ +' : '↓ '}
                                {salesGrowthPct ?? 0}%
                            </TextComponent>
                            <TextComponent style={styles.biSubDesc}>
                                Sales {(salesGrowthPct ?? 0) >= 0 ? 'increased' : 'declined'} by{' '}
                                {Math.abs(salesGrowthPct ?? 0)}% vs previous period.
                            </TextComponent>
                        </View>

                        <View style={styles.biSubCard}>
                            <View style={styles.biSubTop}>
                                <View style={[styles.biMiniIcon, {backgroundColor: '#fef3c7'}]}>
                                    <MaterialCommunityIcons name="database" size={14} color="#d97706" />
                                </View>
                                <TextComponent style={styles.biSubTitle}>Collection Rate</TextComponent>
                            </View>
                            <TextComponent style={[styles.biBigValue, {color: '#16a34a'}]}>
                                {collectionRatePct}%
                            </TextComponent>
                            <TextComponent style={styles.biSubDesc}>
                                Approved payments equal {collectionRatePct}% of total sales.
                            </TextComponent>
                        </View>

                        <View style={styles.biSubCard}>
                            <View style={styles.biSubTop}>
                                <View style={[styles.biMiniIcon, {backgroundColor: '#ede9fe'}]}>
                                    <MaterialCommunityIcons name="cube-outline" size={14} color="#7c3aed" />
                                </View>
                                <TextComponent style={styles.biSubTitle}>Inventory Status</TextComponent>
                            </View>
                            <TextComponent style={[styles.biBigValue, {color: '#1e293b'}]}>
                                {inStockCount} / {inventoryCount}
                            </TextComponent>
                            <TextComponent style={styles.biSubDesc}>
                                {lowStockProducts.length} low stock, {outOfStockProducts.length} out of stock.
                            </TextComponent>
                        </View>
                    </View>
                </View>

                {/* ── BUSINESS ALERTS ────────────────────────────────────── */}
                {alerts.length > 0 && (
                    <View style={styles.biCard}>
                        <View style={styles.biCardHeader}>
                            <View style={styles.biHeaderLeft}>
                                <MaterialCommunityIcons name="bell-ring-outline" size={18} color="#d97706" />
                                <TextComponent style={styles.biHeaderTitle}>Business Alerts</TextComponent>
                            </View>
                            <View style={styles.alertCountPill}>
                                <TextComponent style={styles.alertCountText}>
                                    {alerts.length} Active
                                </TextComponent>
                            </View>
                        </View>
                        <View style={styles.alertsList}>
                            {alerts.map(alert => {
                                const isDanger = alert.severity === 'danger';
                                const isWarning = alert.severity === 'warning';
                                const bg = isDanger ? '#fef2f2' : isWarning ? '#fffbeb' : '#eff6ff';
                                const border = isDanger ? '#fecaca' : isWarning ? '#fde68a' : '#bfdbfe';
                                const fg = isDanger ? '#dc2626' : isWarning ? '#d97706' : '#2563eb';
                                return (
                                    <View
                                        key={alert.id}
                                        style={[styles.alertRow, {backgroundColor: bg, borderColor: border}]}>
                                        <MaterialCommunityIcons name={alert.icon} size={18} color={fg} />
                                        <View style={styles.alertTextWrap}>
                                            <TextComponent style={[styles.alertTitle, {color: fg}]}>
                                                {alert.title}
                                            </TextComponent>
                                            <TextComponent style={styles.alertMsg}>{alert.message}</TextComponent>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                )}

                {/* ── ACTIONABLE RECOMMENDATIONS ─────────────────────────── */}
                {recommendations.length > 0 && (
                    <View style={styles.biCard}>
                        <View style={styles.biCardHeader}>
                            <View style={styles.biHeaderLeft}>
                                <MaterialCommunityIcons name="lightbulb-outline" size={18} color="#01544c" />
                                <TextComponent style={styles.biHeaderTitle}>
                                    Business Recommendations
                                </TextComponent>
                            </View>
                        </View>
                        <View style={styles.alertsList}>
                            {recommendations.map(rec => (
                                <View key={rec.id} style={styles.recRow}>
                                    <View style={[styles.recIconWrap, {backgroundColor: rec.bgColor}]}>
                                        <MaterialCommunityIcons name={rec.icon} size={16} color={rec.color} />
                                    </View>
                                    <View style={styles.alertTextWrap}>
                                        <TextComponent style={styles.recTitle}>{rec.title}</TextComponent>
                                        <TextComponent style={styles.alertMsg}>{rec.message}</TextComponent>
                                    </View>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* ── SALES ANALYTICS (Chart + Period Summary + Top Products) ── */}
                <View style={styles.biCard}>
                    <View style={styles.biCardHeader}>
                        <View style={styles.biHeaderLeft}>
                            <MaterialCommunityIcons name="chart-areaspline" size={18} color="#01544c" />
                            <TextComponent style={styles.biHeaderTitle}>Sales Analytics</TextComponent>
                        </View>
                    </View>

                    <View style={styles.trendTabsRow}>
                        {TREND_TABS.map(t => {
                            const active = trendTab === t.key;
                            return (
                                <TouchableOpacity
                                    key={t.key}
                                    style={[styles.trendTabPill, active && styles.trendTabPillActive]}
                                    onPress={() => setTrendTab(t.key)}>
                                    <TextComponent
                                        style={[
                                            styles.trendTabText,
                                            active && styles.trendTabTextActive,
                                        ]}>
                                        {t.label}
                                    </TextComponent>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <View style={styles.salesAnalyticsRow}>
                        <View style={styles.salesChartBox}>
                            <SalesTrendChart data={trendData} width={salesChartWidth} height={150} />
                        </View>
                        <View style={styles.salesSummaryBox}>
                            <TextComponent style={styles.salesSummaryLabel}>
                                {insights?.dateRange.label || 'Selected'} Sales
                            </TextComponent>
                            <TextComponent style={styles.salesSummaryValue}>
                                {formatPeso(salesTotal)}
                            </TextComponent>
                            <View
                                style={[
                                    styles.growthPill,
                                    (salesGrowthPct ?? 0) < 0 && styles.growthPillDown,
                                ]}>
                                <TextComponent
                                    style={[
                                        styles.growthPillText,
                                        (salesGrowthPct ?? 0) < 0 && styles.growthPillTextDown,
                                    ]}>
                                    {formatTrendLabel(salesGrowthPct, 'vs prev')}
                                </TextComponent>
                            </View>
                            <View style={styles.topBranchBox}>
                                <MaterialCommunityIcons name="trophy" size={16} color="#eab308" />
                                <View style={styles.topBranchTextWrap}>
                                    <TextComponent style={styles.topBranchLabel}>Top Branch</TextComponent>
                                    <TextComponent style={styles.topBranchName} numberOfLines={2}>
                                        {insights?.bestBranchName || 'No Sales'}
                                    </TextComponent>
                                </View>
                            </View>
                        </View>
                    </View>

                    {topProducts.length > 0 && (
                        <View style={styles.subSection}>
                            <TextComponent style={styles.subSectionTitle}>
                                Top 5 Highest-Selling Products (Gross Item Sales)
                            </TextComponent>
                            {(insights?.totalDiscounts ?? 0) > 0 && (
                                <TextComponent style={styles.discountNote}>
                                    Product totals reflect gross line items ({formatPeso(insights?.grossItemSales ?? 0)}) before{' '}
                                    {formatPeso(insights?.totalDiscounts ?? 0)} in invoice discounts (Net Sales: {formatPeso(salesTotal)}).
                                </TextComponent>
                            )}
                            {topProducts.map((prod, idx) => (
                                <View key={prod.product_id} style={styles.topProdRow}>
                                    <View style={styles.rankBadge}>
                                        <TextComponent style={styles.rankBadgeText}>{idx + 1}</TextComponent>
                                    </View>
                                    <TextComponent style={styles.topProdName} numberOfLines={1}>
                                        {prod.product_name}
                                    </TextComponent>
                                    <TextComponent style={styles.topProdQty}>{prod.qty_sold} sold</TextComponent>
                                    <TextComponent style={styles.topProdRev}>
                                        {formatPeso(prod.revenue)}
                                    </TextComponent>
                                </View>
                            ))}
                        </View>
                    )}
                </View>

                {/* ── COLLECTION MONITORING ──────────────────────────────── */}
                <View style={styles.biCard}>
                    <View style={styles.biCardHeader}>
                        <View style={styles.biHeaderLeft}>
                            <MaterialCommunityIcons name="cash-check" size={18} color="#7c3aed" />
                            <TextComponent style={styles.biHeaderTitle}>Collection Monitoring</TextComponent>
                        </View>
                        <TouchableOpacity
                            onPress={() =>
                                navigation.navigate('ReportDetailScreen', {
                                    title: 'Collections Report',
                                    reportId: 'collections',
                                })
                            }>
                            <TextComponent style={styles.viewAllLink}>View Details ›</TextComponent>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.colMetricsGrid}>
                        <View style={[styles.colMetricBox, {backgroundColor: '#dcfce7'}]}>
                            <TextComponent style={styles.colMetricLabel}>Approved</TextComponent>
                            <TextComponent style={[styles.colMetricVal, {color: '#15803d'}]}>
                                {formatPeso(approvedCollections)}
                            </TextComponent>
                        </View>
                        <View style={[styles.colMetricBox, {backgroundColor: '#fef3c7'}]}>
                            <TextComponent style={styles.colMetricLabel}>Pending</TextComponent>
                            <TextComponent style={[styles.colMetricVal, {color: '#b45309'}]}>
                                {formatPeso(pendingCollections)}
                            </TextComponent>
                        </View>
                        <View style={[styles.colMetricBox, {backgroundColor: '#fee2e2'}]}>
                            <TextComponent style={styles.colMetricLabel}>Rejected</TextComponent>
                            <TextComponent style={[styles.colMetricVal, {color: '#b91c1c'}]}>
                                {formatPeso(rejectedCollections)}
                            </TextComponent>
                        </View>
                        <View style={[styles.colMetricBox, {backgroundColor: '#ede9fe'}]}>
                            <TextComponent style={styles.colMetricLabel}>Outstanding</TextComponent>
                            <TextComponent style={[styles.colMetricVal, {color: '#6d28d9'}]}>
                                {formatPeso(outstandingBalance)}
                            </TextComponent>
                        </View>
                    </View>

                    {collectionHistory.length > 0 && (
                        <View style={styles.subSection}>
                            <TextComponent style={styles.subSectionTitle}>
                                Recent Collection History
                            </TextComponent>
                            {collectionHistory.slice(0, 4).map(item => {
                                const status = String(item.collection_status || 'Pending');
                                const isApp = status.toLowerCase() === 'approved';
                                const isRej = status.toLowerCase() === 'rejected';
                                return (
                                    <View key={`colhist-${item.id}`} style={styles.colHistRow}>
                                        <View style={styles.colHistLeft}>
                                            <TextComponent style={styles.colHistInv}>
                                                {item.invoice_no}
                                            </TextComponent>
                                            <TextComponent style={styles.colHistSub}>
                                                {item.branch_name} · {item.cashier_name || 'Cashier'}
                                            </TextComponent>
                                        </View>
                                        <View style={styles.colHistRight}>
                                            <TextComponent style={styles.colHistAmt}>
                                                {formatPeso(getActualCollection(item))}
                                            </TextComponent>
                                            <View
                                                style={[
                                                    styles.statusPill,
                                                    {
                                                        backgroundColor: isApp
                                                            ? '#dcfce7'
                                                            : isRej
                                                            ? '#fee2e2'
                                                            : '#fef3c7',
                                                    },
                                                ]}>
                                                <TextComponent
                                                    style={[
                                                        styles.statusPillText,
                                                        {
                                                            color: isApp
                                                                ? '#15803d'
                                                                : isRej
                                                                ? '#b91c1c'
                                                                : '#b45309',
                                                        },
                                                    ]}>
                                                    {status}
                                                </TextComponent>
                                            </View>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    )}
                </View>

                {/* ── INVENTORY MONITORING ───────────────────────────────── */}
                <View style={styles.biCard}>
                    <View style={styles.biCardHeader}>
                        <View style={styles.biHeaderLeft}>
                            <MaterialCommunityIcons name="cube-outline" size={18} color="#01544c" />
                            <TextComponent style={styles.biHeaderTitle}>Inventory Monitoring</TextComponent>
                        </View>
                        <TouchableOpacity
                            onPress={() =>
                                navigation.navigate('ReportDetailScreen', {
                                    title: 'Inventory Report',
                                    reportId: 'inventory',
                                })
                            }>
                            <TextComponent style={styles.viewAllLink}>View Inventory ›</TextComponent>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.invStatusRow}>
                        <View style={[styles.invStatusPill, {backgroundColor: '#dcfce7'}]}>
                            <MaterialCommunityIcons name="check-circle-outline" size={20} color="#16a34a" />
                            <View>
                                <TextComponent style={styles.invStatusLabel}>In Stock</TextComponent>
                                <TextComponent style={[styles.invStatusNum, {color: '#15803d'}]}>
                                    {inStockCount}
                                </TextComponent>
                            </View>
                        </View>
                        <View style={[styles.invStatusPill, {backgroundColor: '#fef3c7'}]}>
                            <MaterialCommunityIcons name="alert-outline" size={20} color="#d97706" />
                            <View>
                                <TextComponent style={styles.invStatusLabel}>Low Stock</TextComponent>
                                <TextComponent style={[styles.invStatusNum, {color: '#b45309'}]}>
                                    {lowStockProducts.length}
                                </TextComponent>
                            </View>
                        </View>
                        <View style={[styles.invStatusPill, {backgroundColor: '#fee2e2'}]}>
                            <MaterialCommunityIcons name="close-circle-outline" size={20} color="#dc2626" />
                            <View>
                                <TextComponent style={styles.invStatusLabel}>Out of Stock</TextComponent>
                                <TextComponent style={[styles.invStatusNum, {color: '#b91c1c'}]}>
                                    {outOfStockProducts.length}
                                </TextComponent>
                            </View>
                        </View>
                    </View>

                    <View style={styles.invMetaRow}>
                        <TextComponent style={styles.invMetaText}>
                            Total Qty Across Branches:{' '}
                            <TextComponent style={styles.invMetaBold}>
                                {Math.round(insights?.totalInventoryQty ?? 0)} units
                            </TextComponent>
                        </TextComponent>
                        <TextComponent style={styles.invMetaText}>
                            Stock-Out (Period):{' '}
                            <TextComponent style={styles.invMetaBold}>
                                {Math.round(insights?.stockOutQty ?? 0)} units
                            </TextComponent>
                        </TextComponent>
                    </View>

                    {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
                        <View style={styles.subSection}>
                            <TextComponent style={styles.subSectionTitle}>
                                Low-Stock & Out-of-Stock Products
                            </TextComponent>
                            {[...outOfStockProducts, ...lowStockProducts].slice(0, 5).map(prod => {
                                const isOut = prod.quantity_on_hand <= 0;
                                return (
                                    <View
                                        key={`low-${prod.branch_id}-${prod.id}`}
                                        style={styles.lowStockRow}>
                                        <View style={styles.lowStockLeft}>
                                            <TextComponent style={styles.lowStockName} numberOfLines={1}>
                                                {prod.product_name}
                                            </TextComponent>
                                            <TextComponent style={styles.lowStockBranch}>
                                                {prod.branch_name}
                                            </TextComponent>
                                        </View>
                                        <View
                                            style={[
                                                styles.statusPill,
                                                {backgroundColor: isOut ? '#fee2e2' : '#fef3c7'},
                                            ]}>
                                            <TextComponent
                                                style={[
                                                    styles.statusPillText,
                                                    {color: isOut ? '#b91c1c' : '#b45309'},
                                                ]}>
                                                {isOut ? 'Out of Stock' : `${prod.quantity_on_hand} left`}
                                            </TextComponent>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    )}
                </View>

                {/* ── BRANCH PERFORMANCE COMPARISON ──────────────────────── */}
                <View style={styles.biCard}>
                    <View style={styles.biCardHeader}>
                        <View style={styles.biHeaderLeft}>
                            <MaterialCommunityIcons name="store-outline" size={18} color="#01544c" />
                            <TextComponent style={styles.biHeaderTitle}>Branch Performance</TextComponent>
                        </View>
                        <TextComponent style={styles.branchCountText}>
                            {branchPerformance.length} Branches
                        </TextComponent>
                    </View>
                    <BranchComparisonChart branches={branchPerformance} />
                </View>

                {/* ── RECENT ACTIVITIES ──────────────────────────────────── */}
                <View style={styles.biCard}>
                    <View style={styles.biCardHeader}>
                        <View style={styles.biHeaderLeft}>
                            <MaterialCommunityIcons name="format-list-bulleted" size={18} color="#01544c" />
                            <TextComponent style={styles.biHeaderTitle}>Recent Activities</TextComponent>
                        </View>
                        {recentActivities.length > 3 && (
                            <TouchableOpacity onPress={() => setShowAllActivities(v => !v)}>
                                <TextComponent style={styles.viewAllLink}>
                                    {showAllActivities ? 'Show Less' : 'View All ›'}
                                </TextComponent>
                            </TouchableOpacity>
                        )}
                    </View>

                    {recentActivities.length === 0 ? (
                        <TextComponent style={styles.emptyActivityText}>
                            No recent activities in this date range.
                        </TextComponent>
                    ) : (
                        (showAllActivities ? recentActivities : recentActivities.slice(0, 4)).map(
                            act => (
                                <View key={act.id} style={styles.activityRow}>
                                    <View style={[styles.activityIcon, {backgroundColor: act.bgColor}]}>
                                        <MaterialCommunityIcons name={act.icon} size={18} color={act.color} />
                                    </View>
                                    <View style={styles.activityMid}>
                                        <TextComponent style={styles.activityTitle}>{act.title}</TextComponent>
                                        <TextComponent style={styles.activitySub} numberOfLines={1}>
                                            {act.subtitle}
                                        </TextComponent>
                                    </View>
                                    <View style={styles.activityRight}>
                                        <TextComponent style={styles.activityAmt}>{act.amountText}</TextComponent>
                                        <TextComponent style={styles.activityTime}>{act.timeText}</TextComponent>
                                    </View>
                                </View>
                            ),
                        )
                    )}
                </View>

                {/* ── REPORTS SECTION (Existing 2-col Grid) ──────────────── */}
                <View style={styles.reportsContainer}>
                    <View style={styles.sectionHeader}>
                        <View style={styles.sectionTitleRow}>
                            <View style={styles.sectionIconWrap}>
                                <MaterialCommunityIcons name="view-grid" size={18} color="#01544c" />
                            </View>
                            <View>
                                <TextComponent style={styles.sectionTitle}>Reports Dashboard</TextComponent>
                                <TextComponent style={styles.sectionSubtitle}>
                                    Access all reports in one place
                                </TextComponent>
                            </View>
                        </View>
                    </View>

                    <View style={styles.grid}>
                        {reportCards.map(item => (
                            <TouchableOpacity
                                key={item.id}
                                style={styles.gridCard}
                                activeOpacity={0.75}
                                onPress={() => {
                                    navigation.navigate('ReportDetailScreen', {
                                        title: item.title,
                                        reportId: item.id,
                                    });
                                }}>
                                <View style={[styles.gridCardIcon, {backgroundColor: item.bgColor}]}>
                                    <MaterialCommunityIcons name={item.icon} size={28} color={item.color} />
                                </View>
                                <TextComponent style={styles.gridCardTitle}>{item.title}</TextComponent>
                                <TextComponent style={styles.gridCardDesc}>{item.description}</TextComponent>
                                <View style={styles.gridCardArrow}>
                                    <MaterialCommunityIcons name="chevron-right" size={16} color="#94a3b8" />
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <View style={styles.secureBanner}>
                        <View style={[styles.secureBannerIcon, {backgroundColor: '#dcfce7'}]}>
                            <MaterialCommunityIcons name="shield-check" size={28} color="#16a34a" />
                        </View>
                        <View style={styles.secureBannerText}>
                            <TextComponent style={styles.secureBannerTitle}>
                                Secure & Reliable Access
                            </TextComponent>
                            <TextComponent style={styles.secureBannerSub}>
                                Manage your business reports safely and efficiently.
                            </TextComponent>
                        </View>
                        <View style={styles.secureBannerChart}>
                            <MaterialCommunityIcons
                                name="chart-areaspline"
                                size={40}
                                color="#01544c"
                                style={{opacity: 0.15}}
                            />
                        </View>
                    </View>

                    <TouchableOpacity activeOpacity={0.85} onPress={handleLogout}>
                        <LinearGradient
                            colors={['#01544c', '#01433d']}
                            start={{x: 0, y: 0}}
                            end={{x: 1, y: 0}}
                            style={styles.logoutBtn}>
                            <MaterialCommunityIcons name="logout" size={18} color="#fff" />
                            <TextComponent style={styles.logoutText}>Logout</TextComponent>
                        </LinearGradient>
                    </TouchableOpacity>

                    <View style={styles.footerLabel}>
                        <TextComponent style={styles.footerLabelText}>GV Aluminum & Glass Works</TextComponent>
                        <TextComponent style={styles.footerLabelVersion}>v1.0.0</TextComponent>
                    </View>
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#f1f5f9',
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        color: '#fff',
        marginTop: 12,
        fontSize: 14,
        opacity: 0.85,
    },

    // ── STICKY HEADER ────────────────────────────────────────────────────────
    stickyHeader: {
        paddingTop: Platform.OS === 'ios' ? 48 : 28,
        paddingHorizontal: 16,
        paddingBottom: 10,
        overflow: 'hidden',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(244,180,46,0.3)',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.15,
        shadowRadius: 4,
        zIndex: 10,
    },
    decorCircle1: {
        position: 'absolute',
        top: -40,
        right: -40,
        width: 160,
        height: 160,
        borderRadius: 80,
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    decorCircle2: {
        position: 'absolute',
        top: 60,
        right: 60,
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(244,180,46,0.08)',
    },
    headerTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    logoWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    logoIconBadge: {
        width: 44,
        height: 44,
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        borderColor: 'rgba(244,180,46,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    logoTextBlock: {gap: 0},
    logoTextMain: {
        color: '#ffffff',
        fontWeight: '800',
        fontSize: 10.5,
        letterSpacing: 0.5,
        lineHeight: 14,
    },
    logoTextSub: {
        color: '#f4b42e',
        fontSize: 8.5,
        fontWeight: '500',
        letterSpacing: 0.3,
        marginTop: 2,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    refreshBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarBadge: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#01544c',
        borderWidth: 2,
        borderColor: '#f4b42e',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 15,
    },
    adminRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 6,
    },
    welcomeName: {
        fontSize: 18,
        fontWeight: '800',
        color: '#ffffff',
    },
    adminPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(244,180,46,0.18)',
        borderRadius: 20,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: 'rgba(244,180,46,0.4)',
    },
    adminPillText: {
        color: '#f4b42e',
        fontSize: 11,
        fontWeight: '700',
    },
    goldDivider: {
        height: 2,
        backgroundColor: '#f4b42e',
        borderRadius: 2,
        marginTop: 4,
        opacity: 0.7,
    },

    // ── DATE FILTER ──────────────────────────────────────────────────────────
    filterContainer: {
        paddingTop: 12,
        paddingHorizontal: 16,
    },
    filterScroll: {
        gap: 8,
        paddingBottom: 4,
    },
    filterPill: {
        backgroundColor: '#ffffff',
        paddingHorizontal: 13,
        paddingVertical: 7,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#cbd5e1',
    },
    filterPillActive: {
        backgroundColor: '#01544c',
        borderColor: '#01544c',
    },
    filterPillText: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#475569',
    },
    filterPillTextActive: {
        color: '#ffffff',
    },
    customDateRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
    },
    datePickBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#ffffff',
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: '#cbd5e1',
    },
    datePickText: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#1e293b',
    },
    filterLoadingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 6,
    },
    filterLoadingText: {
        fontSize: 11,
        color: '#01544c',
        fontWeight: '600',
    },

    // ── STATS STRIP ──────────────────────────────────────────────────────────
    statsCardContainer: {
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 4,
    },
    statsStrip: {
        flexDirection: 'row',
        backgroundColor: '#01544c',
        borderRadius: 16,
        paddingVertical: 14,
        paddingHorizontal: 8,
    },
    statItem: {
        flex: 1,
        alignItems: 'center',
        gap: 3,
    },
    statDivider: {
        width: 1,
        backgroundColor: 'rgba(255,255,255,0.15)',
        marginVertical: 4,
    },
    statValue: {
        color: '#ffffff',
        fontWeight: '800',
        fontSize: 15,
        marginTop: 2,
    },
    statLabel: {
        color: 'rgba(255,255,255,0.65)',
        fontSize: 10,
        textAlign: 'center',
    },
    statTrend: {
        color: '#4ade80',
        fontSize: 10,
        fontWeight: '600',
        textAlign: 'center',
    },
    statTrendDown: {
        color: '#fca5a5',
    },

    // ── BUSINESS INSIGHTS CARDS ──────────────────────────────────────────────
    biCard: {
        backgroundColor: '#ffffff',
        marginHorizontal: 16,
        marginBottom: 14,
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    biCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    biHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    biHeaderTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: '#0f172a',
    },
    liveBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#dcfce7',
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 12,
    },
    liveDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: '#16a34a',
    },
    liveBadgeText: {
        fontSize: 10.5,
        fontWeight: '700',
        color: '#15803d',
    },
    biGrid3: {
        flexDirection: 'row',
        gap: 8,
    },
    biSubCard: {
        flex: 1,
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        padding: 9,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    biSubTop: {
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 5,
        marginBottom: 6,
    },
    biMiniIcon: {
        width: 24,
        height: 24,
        borderRadius: 7,
        justifyContent: 'center',
        alignItems: 'center',
    },
    biSubTitle: {
        fontSize: 11,
        fontWeight: '700',
        color: '#334155',
        lineHeight: 14,
    },
    biBigValue: {
        fontSize: 15,
        fontWeight: '800',
        marginBottom: 4,
    },
    biSubDesc: {
        fontSize: 10,
        color: '#64748b',
        lineHeight: 13.5,
    },

    // ── ALERTS ───────────────────────────────────────────────────────────────
    alertCountPill: {
        backgroundColor: '#fef3c7',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    alertCountText: {
        fontSize: 11,
        fontWeight: '700',
        color: '#b45309',
    },
    alertsList: {
        gap: 8,
    },
    alertRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
    },
    alertTextWrap: {
        flex: 1,
    },
    alertTitle: {
        fontSize: 12,
        fontWeight: '700',
        marginBottom: 1,
    },
    alertMsg: {
        fontSize: 11,
        color: '#475569',
    },

    // ── SALES ANALYTICS ──────────────────────────────────────────────────────
    trendTabsRow: {
        flexDirection: 'row',
        gap: 6,
        marginBottom: 12,
    },
    trendTabPill: {
        flex: 1,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: '#f1f5f9',
        alignItems: 'center',
    },
    trendTabPillActive: {
        backgroundColor: '#01544c',
    },
    trendTabText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#475569',
    },
    trendTabTextActive: {
        color: '#ffffff',
    },
    salesAnalyticsRow: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
    },
    salesChartBox: {
        flex: 1.5,
    },
    salesSummaryBox: {
        flex: 1,
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        padding: 10,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        gap: 6,
    },
    salesSummaryLabel: {
        fontSize: 10.5,
        color: '#64748b',
        fontWeight: '600',
    },
    salesSummaryValue: {
        fontSize: 17,
        fontWeight: '800',
        color: '#0f172a',
    },
    growthPill: {
        backgroundColor: '#dcfce7',
        borderRadius: 12,
        paddingHorizontal: 7,
        paddingVertical: 3,
        alignSelf: 'flex-start',
    },
    growthPillDown: {
        backgroundColor: '#fee2e2',
    },
    growthPillText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#15803d',
    },
    growthPillTextDown: {
        color: '#b91c1c',
    },
    topBranchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderTopWidth: 1,
        borderTopColor: '#e2e8f0',
        paddingTop: 6,
        marginTop: 2,
    },
    topBranchTextWrap: {
        flex: 1,
    },
    topBranchLabel: {
        fontSize: 9.5,
        color: '#64748b',
    },
    topBranchName: {
        fontSize: 11,
        fontWeight: '700',
        color: '#0f172a',
    },

    // ── SUBSECTIONS (Top Products / Collection History / Low Stock) ──────────
    subSection: {
        marginTop: 12,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
        gap: 7,
    },
    subSectionTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#334155',
        marginBottom: 2,
    },
    topProdRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    rankBadge: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: '#dcfce7',
        justifyContent: 'center',
        alignItems: 'center',
    },
    rankBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#01544c',
    },
    topProdName: {
        flex: 1,
        fontSize: 12,
        color: '#1e293b',
        fontWeight: '600',
    },
    topProdQty: {
        fontSize: 11,
        color: '#64748b',
    },
    topProdRev: {
        fontSize: 12,
        fontWeight: '700',
        color: '#01544c',
        minWidth: 62,
        textAlign: 'right',
    },

    // ── COLLECTIONS ──────────────────────────────────────────────────────────
    viewAllLink: {
        fontSize: 11.5,
        fontWeight: '700',
        color: '#01544c',
    },
    colMetricsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    colMetricBox: {
        width: '48.5%',
        borderRadius: 10,
        padding: 10,
    },
    colMetricLabel: {
        fontSize: 10.5,
        color: '#475569',
        fontWeight: '600',
        marginBottom: 2,
    },
    colMetricVal: {
        fontSize: 14,
        fontWeight: '800',
    },
    colHistRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 5,
        borderBottomWidth: 1,
        borderBottomColor: '#f8fafc',
    },
    colHistLeft: {flex: 1},
    colHistInv: {fontSize: 12, fontWeight: '700', color: '#1e293b'},
    colHistSub: {fontSize: 10.5, color: '#64748b'},
    colHistRight: {alignItems: 'flex-end', gap: 2},
    colHistAmt: {fontSize: 12, fontWeight: '700', color: '#0f172a'},
    statusPill: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    statusPillText: {
        fontSize: 10,
        fontWeight: '700',
    },

    // ── INVENTORY MONITORING ─────────────────────────────────────────────────
    invStatusRow: {
        flexDirection: 'row',
        gap: 8,
    },
    invStatusPill: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        padding: 10,
        borderRadius: 12,
    },
    invStatusLabel: {
        fontSize: 10,
        color: '#475569',
        fontWeight: '600',
    },
    invStatusNum: {
        fontSize: 15,
        fontWeight: '800',
    },
    invMetaRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 10,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
    },
    invMetaText: {
        fontSize: 11,
        color: '#64748b',
    },
    invMetaBold: {
        fontWeight: '700',
        color: '#0f172a',
    },
    lowStockRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 4,
    },
    lowStockLeft: {flex: 1, paddingRight: 8},
    lowStockName: {fontSize: 12, fontWeight: '600', color: '#1e293b'},
    lowStockBranch: {fontSize: 10.5, color: '#64748b'},

    // ── BRANCH PERFORMANCE ───────────────────────────────────────────────────
    branchCountText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#64748b',
    },

    // ── RECENT ACTIVITIES ────────────────────────────────────────────────────
    emptyActivityText: {
        fontSize: 12,
        color: '#64748b',
        textAlign: 'center',
        paddingVertical: 10,
    },
    activityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 7,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    activityIcon: {
        width: 34,
        height: 34,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    activityMid: {flex: 1},
    activityTitle: {fontSize: 12.5, fontWeight: '700', color: '#1e293b'},
    activitySub: {fontSize: 10.5, color: '#64748b'},
    activityRight: {alignItems: 'flex-end'},
    activityAmt: {fontSize: 12.5, fontWeight: '700', color: '#0f172a'},
    activityTime: {fontSize: 10, color: '#94a3b8'},

    // ── CONTENT & EXISTING REPORTS GRID ──────────────────────────────────────
    content: {
        flex: 1,
        backgroundColor: '#f1f5f9',
    },
    scrollContent: {
        flexGrow: 1,
    },
    reportsContainer: {
        padding: 16,
        paddingTop: 4,
        paddingBottom: 32,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
        marginTop: 4,
    },
    sectionTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    sectionIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#dcfce7',
        justifyContent: 'center',
        alignItems: 'center',
    },
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1e293b',
    },
    sectionSubtitle: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 1,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 20,
    },
    gridCard: {
        width: CARD_WIDTH,
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 3,
        position: 'relative',
        minHeight: 140,
    },
    gridCardIcon: {
        width: 54,
        height: 54,
        borderRadius: 27,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 10,
    },
    gridCardTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#1e293b',
        marginBottom: 4,
    },
    gridCardDesc: {
        fontSize: 11,
        color: '#64748b',
        lineHeight: 16,
    },
    gridCardArrow: {
        position: 'absolute',
        top: 14,
        right: 14,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#f1f5f9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    secureBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
        overflow: 'hidden',
    },
    secureBannerIcon: {
        width: 50,
        height: 50,
        borderRadius: 25,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
    },
    secureBannerText: {flex: 1},
    secureBannerTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#1e293b',
        marginBottom: 3,
    },
    secureBannerSub: {
        fontSize: 11,
        color: '#64748b',
        lineHeight: 15,
    },
    secureBannerChart: {
        position: 'absolute',
        right: 12,
        bottom: 4,
    },
    insightsCard: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderTopWidth: 3,
        borderTopColor: '#01544c',
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    insightsHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    insightsTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#0f172a',
    },
    insightRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 6,
    },
    insightIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    insightTextWrap: {
        flex: 1,
    },
    insightItemTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#1e293b',
        marginBottom: 2,
    },
    insightItemDesc: {
        fontSize: 11,
        color: '#64748b',
        lineHeight: 16,
    },
    insightDivider: {
        height: 1,
        backgroundColor: '#f1f5f9',
        marginVertical: 4,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        paddingVertical: 16,
        gap: 10,
        marginBottom: 20,
    },
    logoutText: {
        color: '#ffffff',
        fontWeight: '700',
        fontSize: 15,
        letterSpacing: 0.3,
    },
    footerLabel: {
        alignItems: 'center',
        paddingBottom: 8,
        gap: 2,
    },
    footerLabelText: {
        fontSize: 13,
        color: '#94a3b8',
        fontWeight: '600',
    },
    footerLabelVersion: {
        fontSize: 11,
        color: '#cbd5e1',
    },
    // ── DATA FRESHNESS & EXECUTIVE SUMMARY & RECOMMENDATIONS ─────────────────
    freshnessBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 8,
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: '#ffffff',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    freshnessLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flex: 1,
    },
    freshnessTime: {
        fontSize: 11,
        color: '#475569',
        fontWeight: '600',
    },
    freshnessBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    freshnessBadgeOk: {backgroundColor: '#dcfce7'},
    freshnessBadgeLoading: {backgroundColor: '#fef3c7'},
    freshnessBadgeFailed: {backgroundColor: '#fee2e2'},
    freshnessBadgeText: {
        fontSize: 10,
        fontWeight: '700',
    },
    fetchErrorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 6,
        padding: 8,
        borderRadius: 8,
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
    },
    fetchErrorText: {
        flex: 1,
        fontSize: 11,
        color: '#b91c1c',
        fontWeight: '600',
    },
    execSummaryCard: {
        backgroundColor: '#ffffff',
        marginHorizontal: 16,
        marginBottom: 14,
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderLeftWidth: 4,
        borderLeftColor: '#01544c',
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    execSummaryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 6,
    },
    execSummaryText: {
        fontSize: 12.5,
        color: '#334155',
        lineHeight: 18,
    },
    recRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        padding: 10,
        borderRadius: 10,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    recIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 1,
    },
    recTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#0f172a',
        marginBottom: 2,
    },
    discountNote: {
        fontSize: 10.5,
        color: '#64748b',
        fontStyle: 'italic',
        marginBottom: 4,
    },
});

export default OwnerDashboard;
