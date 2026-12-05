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
import LinearGradient from 'react-native-linear-gradient';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {TextComponent} from '../components';
import axiosConfig from '../utils/axiosConfig';

const {width: SCREEN_WIDTH} = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2; // 2-col grid with 16px side padding + 16px gap

interface ReportCard {
    id: string;
    title: string;
    icon: string;
    description: string;
    color: string;
    bgColor: string;
    route?: string;
}

// ─── Stat summary strip (top 3 numbers) ─────────────────────────────────────
interface StatItem {
    label: string;
    value: string;
    icon: string;
    trend: string;
}

const OwnerDashboard = ({navigation}) => {
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Summary stats (header strip)
    const [salesTotal, setSalesTotal]           = useState(0);
    const [approvedCollections, setApprovedCollections] = useState(0);
    const [inventoryCount, setInventoryCount]   = useState(0);

    // Per-card live data
    const [pendingCollections, setPendingCollections] = useState(0);
    const [attendanceRate, setAttendanceRate]   = useState(0);
    const [employeeCount, setEmployeeCount]     = useState(0);
    const [payableCount, setPayableCount]       = useState(0);
    const [totalPayable, setTotalPayable]       = useState(0);
    const [quotationCount, setQuotationCount]   = useState(0);
    const [quotationTotal, setQuotationTotal]   = useState(0);
    const [damageCount, setDamageCount]         = useState(0);
    const [pendingDamage, setPendingDamage]     = useState(0);

    const loadOwnerData = async () => {
        try {
            setLoading(true);
            const userName = await AsyncStorage.getItem('name');
            setName(userName || 'Owner');

            try {
                const salesRes = await axiosConfig.get('?action=owner-report-sales');
                if (salesRes.data.success) setSalesTotal(salesRes.data.total || 0);
            } catch (e) { console.error('Error fetching sales:', e); }

            try {
                const collectionsRes = await axiosConfig.get('?action=owner-report-collections');
                if (collectionsRes.data.success) {
                    setApprovedCollections(collectionsRes.data.approved || 0);
                    setPendingCollections(collectionsRes.data.pending || 0);
                }
            } catch (e) { console.error('Error fetching collections:', e); }

            try {
                const inventoryRes = await axiosConfig.get('?action=owner-report-inventory');
                if (inventoryRes.data.success) setInventoryCount(inventoryRes.data.count || 0);
            } catch (e) { console.error('Error fetching inventory:', e); }

            try {
                const attendanceRes = await axiosConfig.get('?action=owner-report-attendance');
                if (attendanceRes.data.success) setAttendanceRate(attendanceRes.data.rate || 0);
            } catch (e) { console.error('Error fetching attendance:', e); }

            try {
                const payrollRes = await axiosConfig.get('?action=owner-report-payroll');
                if (payrollRes.data.success) setEmployeeCount(payrollRes.data.count || 0);
            } catch (e) { console.error('Error fetching payroll:', e); }

            try {
                const payableRes = await axiosConfig.get('?action=owner-report-payable');
                if (payableRes.data.success) {
                    setPayableCount(payableRes.data.count || 0);
                    setTotalPayable(payableRes.data.total || 0);
                }
            } catch (e) { console.error('Error fetching payable:', e); }

            try {
                const quotationRes = await axiosConfig.get('?action=owner-report-quotations');
                if (quotationRes.data.success) {
                    setQuotationCount(quotationRes.data.count || 0);
                    setQuotationTotal(quotationRes.data.total || 0);
                }
            } catch (e) { console.error('Error fetching quotations:', e); }

            try {
                const damageRes = await axiosConfig.get('?action=owner-report-damage');
                if (damageRes.data.success) {
                    setDamageCount(damageRes.data.count || 0);
                    setPendingDamage(damageRes.data.pending || 0);
                }
            } catch (e) { console.error('Error fetching damage reports:', e); }

        } catch (error) {
            console.error('Error loading owner data:', error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadOwnerData();
        }, []),
    );

    const handleLogout = async () => {
        await AsyncStorage.multiRemove(['userType', 'userid', 'name', 'branch_name']);
        navigation.reset({index: 0, routes: [{name: 'MainScreen'}]});
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadOwnerData();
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

    // ── Report cards definition (UI only — data shown via description) ──────── 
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
                <TextComponent style={styles.loadingText}>Loading dashboard...</TextComponent>
            </LinearGradient>
        );
    }

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="#01544c" />

            {/* ── STICKY ADMINISTRATOR HEADER (Magpabilin sa taas) ──────── */}
            <LinearGradient
                colors={['#01544c', '#01433d']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={styles.stickyHeader}>

                {/* Decorative circles */}
                <View style={styles.decorCircle1} />
                <View style={styles.decorCircle2} />

                {/* Top row: Logo + Refresh + Avatar */}
                <View style={styles.headerTopRow}>
                    {/* GV Text Logo */}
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
                    {/* Right: refresh + avatar */}
                    <View style={styles.headerActions}>
                        <TouchableOpacity style={styles.refreshBtn} onPress={handleRefresh}>
                            <MaterialCommunityIcons name="refresh" size={18} color="#fff" />
                        </TouchableOpacity>
                        <View style={styles.avatarBadge}>
                            <TextComponent style={styles.avatarText}>{initials}</TextComponent>
                        </View>
                    </View>
                </View>

                {/* Administrator Row (Name + Crown Pill) */}
                <View style={styles.adminRow}>
                    <TextComponent style={styles.welcomeName}>{name || 'Owner'}</TextComponent>
                    <View style={styles.adminPill}>
                        <MaterialCommunityIcons name="crown" size={12} color="#f4b42e" />
                        <TextComponent style={styles.adminPillText}>Owner</TextComponent>
                    </View>
                </View>

                {/* Gold divider line at the bottom of the sticky header */}
                <View style={styles.goldDivider} />
            </LinearGradient>

            {/* ── SCROLLABLE CONTENT (Stats and reports scroll under the header) ── */}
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

                {/* ── STATS STRIP CARD (Scrolls with the content) ── */}
                <View style={styles.statsCardContainer}>
                    <LinearGradient
                        colors={['#01544c', '#01433d']}
                        start={{x: 0, y: 0}}
                        end={{x: 1, y: 1}}
                        style={styles.statsStrip}>
                        <View style={styles.statItem}>
                            <MaterialCommunityIcons name="chart-bar" size={22} color="#f4b42e" />
                            <TextComponent style={styles.statValue}>
                                ₱{salesTotal.toLocaleString('en-PH', {maximumFractionDigits: 0})}
                            </TextComponent>
                            <TextComponent style={styles.statLabel}>Total Sales</TextComponent>
                            <TextComponent style={styles.statTrend}>↑ All Branches</TextComponent>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <MaterialCommunityIcons name="wallet" size={22} color="#f4b42e" />
                            <TextComponent style={styles.statValue}>
                                ₱{approvedCollections.toLocaleString('en-PH', {maximumFractionDigits: 0})}
                            </TextComponent>
                            <TextComponent style={styles.statLabel}>Total Collections</TextComponent>
                            <TextComponent style={styles.statTrend}>↑ Approved</TextComponent>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <MaterialCommunityIcons name="cube-outline" size={22} color="#f4b42e" />
                            <TextComponent style={styles.statValue}>{inventoryCount}</TextComponent>
                            <TextComponent style={styles.statLabel}>Total Products</TextComponent>
                            <TextComponent style={styles.statTrend}>↑ In Stock</TextComponent>
                        </View>
                    </LinearGradient>
                </View>

                {/* Summary Insights Guide */}
                <View style={[styles.insightsCard, {marginHorizontal: 16, marginBottom: 16}]}>
                    <View style={styles.insightsHeader}>
                        <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color="#01544c" />
                        <TextComponent style={styles.insightsTitle}>Dashboard Summary Guide</TextComponent>
                    </View>
                    <View style={styles.insightRow}>
                        <View style={[styles.insightIconWrap, {backgroundColor: '#dcfce7'}]}>
                            <MaterialCommunityIcons name="chart-bar" size={16} color="#01544c" />
                        </View>
                        <View style={styles.insightTextWrap}>
                            <TextComponent style={styles.insightItemTitle}>Total Sales</TextComponent>
                            <TextComponent style={styles.insightItemDesc}>
                                Combined gross sales from all POS transactions across all branches.
                            </TextComponent>
                        </View>
                    </View>
                    <View style={styles.insightDivider} />
                    <View style={styles.insightRow}>
                        <View style={[styles.insightIconWrap, {backgroundColor: '#ede9fe'}]}>
                            <MaterialCommunityIcons name="wallet" size={16} color="#7c3aed" />
                        </View>
                        <View style={styles.insightTextWrap}>
                            <TextComponent style={styles.insightItemTitle}>Total Collections</TextComponent>
                            <TextComponent style={styles.insightItemDesc}>
                                Total approved payments collected from POS sales across all branches.
                            </TextComponent>
                        </View>
                    </View>
                    <View style={styles.insightDivider} />
                    <View style={styles.insightRow}>
                        <View style={[styles.insightIconWrap, {backgroundColor: '#e0f2fe'}]}>
                            <MaterialCommunityIcons name="cube-outline" size={16} color="#0284c7" />
                        </View>
                        <View style={styles.insightTextWrap}>
                            <TextComponent style={styles.insightItemTitle}>Total Products</TextComponent>
                            <TextComponent style={styles.insightItemDesc}>
                                Total active products currently tracked in inventory across all branches.
                            </TextComponent>
                        </View>
                    </View>
                </View>

                {/* ── REPORTS SECTION ────────────────────────────────────── */}
                <View style={styles.reportsContainer}>

                    {/* Section header */}
                    <View style={styles.sectionHeader}>
                        <View style={styles.sectionTitleRow}>
                            <View style={styles.sectionIconWrap}>
                                <MaterialCommunityIcons name="view-grid" size={18} color="#01544c" />
                            </View>
                            <View>
                                <TextComponent style={styles.sectionTitle}>Reports Dashboard</TextComponent>
                                <TextComponent style={styles.sectionSubtitle}>Access all reports in one place</TextComponent>
                            </View>
                        </View>
                    </View>

                {/* 2-column report grid */}
                <View style={styles.grid}>
                    {reportCards.map(item => (
                        <TouchableOpacity
                            key={item.id}
                            style={styles.gridCard}
                            activeOpacity={0.75}
                            onPress={() => {
                                console.log(`Opening ${item.id} report`);
                                navigation.navigate('ReportDetailScreen', {
                                    title: item.title,
                                    reportId: item.id,
                                });
                            }}>
                            {/* Icon circle */}
                            <View style={[styles.gridCardIcon, {backgroundColor: item.bgColor}]}>
                                <MaterialCommunityIcons name={item.icon} size={28} color={item.color} />
                            </View>
                            <TextComponent style={styles.gridCardTitle}>{item.title}</TextComponent>
                            <TextComponent style={styles.gridCardDesc}>{item.description}</TextComponent>
                            {/* Arrow */}
                            <View style={styles.gridCardArrow}>
                                <MaterialCommunityIcons name="chevron-right" size={16} color="#94a3b8" />
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Secure access banner */}
                <View style={styles.secureBanner}>
                    <View style={[styles.secureBannerIcon, {backgroundColor: '#dcfce7'}]}>
                        <MaterialCommunityIcons name="shield-check" size={28} color="#16a34a" />
                    </View>
                    <View style={styles.secureBannerText}>
                        <TextComponent style={styles.secureBannerTitle}>Secure & Reliable Access</TextComponent>
                        <TextComponent style={styles.secureBannerSub}>
                            Manage your business reports safely and efficiently.
                        </TextComponent>
                    </View>
                    <View style={styles.secureBannerChart}>
                        <MaterialCommunityIcons name="chart-areaspline" size={40} color="#01544c" style={{opacity: 0.15}} />
                    </View>
                </View>

                {/* Logout button */}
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

                {/* Footer label */}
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
        opacity: 0.8,
    },

    // ── STICKY ADMINISTRATOR HEADER ─────────────────────────────────────────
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

    // Top row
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
    logoTextBlock: {
        gap: 0,
    },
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

    // Administrator Row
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

    // Gold divider
    goldDivider: {
        height: 2,
        backgroundColor: '#f4b42e',
        borderRadius: 2,
        marginTop: 4,
        opacity: 0.7,
    },

    // Stats strip card (inside ScrollView)
    statsCardContainer: {
        paddingHorizontal: 16,
        paddingTop: 16,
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
    },

    // ── CONTENT ─────────────────────────────────────────────────────────────
    content: {
        flex: 1,
        backgroundColor: '#f1f5f9',
    },
    scrollContent: {
        flexGrow: 1,
    },
    reportsContainer: {
        padding: 16,
        paddingBottom: 32,
    },

    // Section header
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

    // Grid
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

    // Secure banner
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
    secureBannerText: { flex: 1 },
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

    // Summary Insights Guide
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
        alignItems: 'flex-start',
        gap: 10,
        paddingVertical: 6,
    },
    insightIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 2,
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

    // Logout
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

    // Footer label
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
});

export default OwnerDashboard;
