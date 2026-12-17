import axiosConfig from './axiosConfig';
import {fetchPosSaleDetails, fetchPosSales, PosSale} from './posService';

export type DatePreset = 'today' | 'week' | 'month' | 'year' | 'custom';
export type TrendGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

export const LOW_STOCK_THRESHOLD = 5;

export interface DateRangeResult {
    from: string;
    to: string;
    prevFrom: string;
    prevTo: string;
    label: string;
}

export interface BranchSalesRow {
    id: number;
    branch_name: string;
    total_sales: number;
}

export interface BranchCollectionRow {
    id: number;
    branch_name: string;
    approved_collections: number;
    pending_collections: number;
}

export interface BranchInventoryProduct {
    id: number;
    product_name: string;
    quantity_on_hand: number;
    branch_id: number;
    branch_name: string;
}

export interface BranchInventoryRow {
    id: number;
    branch_name: string;
    total_products: number;
    products: Array<{
        id: number;
        product_name: string;
        quantity_on_hand: number;
    }>;
}

export interface SaleWithBranch extends PosSale {
    branch_id: number;
    branch_name: string;
}

export interface TrendPoint {
    label: string;
    value: number;
}

export interface TopProductItem {
    product_id: number;
    product_name: string;
    qty_sold: number;
    revenue: number;
}

export interface BranchPerformanceRow {
    id: number;
    branch_name: string;
    total_sales: number;
    prev_sales: number;
    sales_change_pct: number | null;
    approved_collections: number;
    pending_collections: number;
    total_products: number;
    total_qty: number;
    in_stock_count: number;
    low_stock_count: number;
    out_of_stock_count: number;
    is_top_branch: boolean;
    is_declining: boolean;
}

export interface BusinessAlertItem {
    id: string;
    category: 'out_of_stock' | 'low_stock' | 'pending_collections' | 'sales_decline' | 'high_movement';
    severity: 'danger' | 'warning' | 'info';
    title: string;
    message: string;
    icon: string;
}

export interface BusinessRecommendation {
    id: string;
    category: 'inventory' | 'sales' | 'product' | 'collections';
    title: string;
    message: string;
    icon: string;
    color: string;
    bgColor: string;
}

export interface RecentActivityItem {
    id: string;
    type: 'sale' | 'collection_approved' | 'collection_pending' | 'damage';
    title: string;
    subtitle: string;
    amountText: string;
    timeText: string;
    timestamp: number;
    icon: string;
    color: string;
    bgColor: string;
}

export interface OwnerBusinessInsights {
    dateRange: DateRangeResult;
    // Sales
    totalSales: number;
    prevTotalSales: number;
    salesGrowthPct: number | null;
    totalDiscounts: number;
    grossItemSales: number;
    bestBranchName: string;
    bestBranchSales: number;
    topProducts: TopProductItem[];
    trends: Record<TrendGranularity, TrendPoint[]>;
    // Collections (separate from Sales)
    approvedCollections: number;
    prevApprovedCollections: number;
    collectionsGrowthPct: number | null;
    pendingCollections: number;
    rejectedCollections: number;
    outstandingBalance: number;
    collectionRatePct: number;
    collectionHistory: SaleWithBranch[];
    // Inventory
    totalActiveProducts: number;
    totalInventoryQty: number;
    inStockCount: number;
    lowStockProducts: BranchInventoryProduct[];
    outOfStockProducts: BranchInventoryProduct[];
    stockOutQty: number;
    highMovementProducts: TopProductItem[];
    // Branch Performance
    branchPerformance: BranchPerformanceRow[];
    decliningBranches: BranchPerformanceRow[];
    // Executive Summary, Alerts, Recommendations & Recent Activities
    executiveSummary: string;
    alerts: BusinessAlertItem[];
    recommendations: BusinessRecommendation[];
    recentActivities: RecentActivityItem[];
    // Existing summary card metrics
    attendanceRate: number;
    employeeCount: number;
    payableCount: number;
    totalPayable: number;
    quotationCount: number;
    quotationTotal: number;
    damageCount: number;
    pendingDamage: number;
}

export const formatYMD = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

export const parseServerDate = (value?: string | null): Date | null => {
    if (!value) return null;
    const raw = String(value).trim();
    const normalized = raw.includes(' ') && !raw.includes('T') ? raw.replace(' ', 'T') : raw;
    const dt = new Date(normalized);
    return Number.isNaN(dt.getTime()) ? null : dt;
};

export const getDateRangeForPreset = (
    preset: DatePreset,
    customFrom?: Date | null,
    customTo?: Date | null,
    nowInput: Date = new Date(),
): DateRangeResult => {
    const now = new Date(nowInput.getFullYear(), nowInput.getMonth(), nowInput.getDate());
    const to = formatYMD(now);

    if (preset === 'today') {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const ymd = formatYMD(yesterday);
        return {from: to, to, prevFrom: ymd, prevTo: ymd, label: 'Today'};
    }

    if (preset === 'week') {
        const start = new Date(now);
        const day = start.getDay();
        const diffToMonday = day === 0 ? 6 : day - 1;
        start.setDate(start.getDate() - diffToMonday);
        const prevEnd = new Date(start);
        prevEnd.setDate(prevEnd.getDate() - 1);
        const prevStart = new Date(prevEnd);
        prevStart.setDate(prevStart.getDate() - 6);
        return {
            from: formatYMD(start),
            to,
            prevFrom: formatYMD(prevStart),
            prevTo: formatYMD(prevEnd),
            label: 'This Week',
        };
    }

    if (preset === 'year') {
        const start = new Date(now.getFullYear(), 0, 1);
        const prevStart = new Date(now.getFullYear() - 1, 0, 1);
        const prevEnd = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
        return {
            from: formatYMD(start),
            to,
            prevFrom: formatYMD(prevStart),
            prevTo: formatYMD(prevEnd),
            label: 'This Year',
        };
    }

    if (preset === 'custom' && customFrom && customTo) {
        const start = customFrom <= customTo ? customFrom : customTo;
        const end = customFrom <= customTo ? customTo : customFrom;
        const spanDays = Math.max(
            1,
            Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1,
        );
        const prevEnd = new Date(start);
        prevEnd.setDate(prevEnd.getDate() - 1);
        const prevStart = new Date(prevEnd);
        prevStart.setDate(prevStart.getDate() - (spanDays - 1));
        return {
            from: formatYMD(start),
            to: formatYMD(end),
            prevFrom: formatYMD(prevStart),
            prevTo: formatYMD(prevEnd),
            label: `${formatYMD(start)} – ${formatYMD(end)}`,
        };
    }

    // Default: 'month'
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
        from: formatYMD(start),
        to,
        prevFrom: formatYMD(prevStart),
        prevTo: formatYMD(prevEnd),
        label: 'This Month',
    };
};

export const computeGrowthPct = (current: number, previous: number): number | null => {
    if (previous <= 0 && current <= 0) return 0;
    if (previous <= 0 && current > 0) return 100;
    return Math.round(((current - previous) / previous) * 100);
};

export const buildSalesTrends = (
    sales: SaleWithBranch[],
    nowInput: Date = new Date(),
): Record<TrendGranularity, TrendPoint[]> => {
    const now = new Date(nowInput.getFullYear(), nowInput.getMonth(), nowInput.getDate());
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const daily: TrendPoint[] = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = formatYMD(d);
        const total = sales
            .filter(s => {
                const dt = parseServerDate(s.created_at);
                return dt ? formatYMD(dt) === key : false;
            })
            .reduce((sum, s) => sum + Number(s.total || 0), 0);
        daily.push({label: dayNames[d.getDay()], value: total});
    }

    const weekly: TrendPoint[] = [];
    for (let w = 3; w >= 0; w--) {
        const end = new Date(now);
        end.setDate(end.getDate() - w * 7);
        const start = new Date(end);
        start.setDate(start.getDate() - 6);
        const fromStr = formatYMD(start);
        const toStr = formatYMD(end);
        const total = sales
            .filter(s => {
                const dt = parseServerDate(s.created_at);
                if (!dt) return false;
                const ymd = formatYMD(dt);
                return ymd >= fromStr && ymd <= toStr;
            })
            .reduce((sum, s) => sum + Number(s.total || 0), 0);
        weekly.push({label: `W${4 - w}`, value: total});
    }

    const monthly: TrendPoint[] = [];
    for (let m = 5; m >= 0; m--) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const targetYear = d.getFullYear();
        const targetMonth = d.getMonth();
        const total = sales
            .filter(s => {
                const dt = parseServerDate(s.created_at);
                return dt ? dt.getFullYear() === targetYear && dt.getMonth() === targetMonth : false;
            })
            .reduce((sum, s) => sum + Number(s.total || 0), 0);
        monthly.push({label: monthNames[targetMonth], value: total});
    }

    const yearly: TrendPoint[] = [];
    for (let y = 2; y >= 0; y--) {
        const targetYear = now.getFullYear() - y;
        const total = sales
            .filter(s => {
                const dt = parseServerDate(s.created_at);
                return dt ? dt.getFullYear() === targetYear : false;
            })
            .reduce((sum, s) => sum + Number(s.total || 0), 0);
        yearly.push({label: String(targetYear), value: total});
    }

    return {daily, weekly, monthly, yearly};
};

export const formatShortTime = (value?: string | null): string => {
    const dt = parseServerDate(value);
    if (!dt) return 'Recently';
    const now = new Date();
    const isToday = formatYMD(dt) === formatYMD(now);
    const timeStr = dt.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
    if (isToday) return `Today, ${timeStr}`;
    return `${dt.toLocaleDateString([], {month: 'short', day: 'numeric'})}, ${timeStr}`;
};

const formatPesoInline = (val: number): string =>
    `₱${Math.round(val).toLocaleString('en-PH')}`;

export const getActualCollection = (sale: Pick<PosSale, 'payment' | 'change_due'>): number =>
    Math.max(0, Number(sale.payment || 0) - Number(sale.change_due || 0));

export const isExcludedTransaction = (sale: PosSale): boolean => {
    const status = String((sale as any).status || sale.collection_status || '').toLowerCase();
    return status === 'voided' || status === 'canceled' || status === 'cancelled';
};

export const buildOwnerInsightsFromRaw = (params: {
    dateRange: DateRangeResult;
    salesBranches: BranchSalesRow[];
    prevSalesBranches: BranchSalesRow[];
    collectionBranches: BranchCollectionRow[];
    prevCollectionBranches: BranchCollectionRow[];
    inventoryBranches: BranchInventoryRow[];
    allSalesInRange: SaleWithBranch[];
    trendSales: SaleWithBranch[];
    saleItemsList: Array<{product_id: number; product_name: string; qty: number; line_total: number}>;
    damageBranches: Array<{
        id: number;
        branch_name: string;
        damage_items?: Array<{id: number; item_name: string; status: string; created_at: string}>;
    }>;
    attendanceRate: number;
    employeeCount: number;
    payableCount: number;
    totalPayable: number;
    quotationCount: number;
    quotationTotal: number;
    damageCount: number;
    pendingDamage: number;
}): OwnerBusinessInsights => {
    const {
        dateRange,
        salesBranches,
        prevSalesBranches,
        collectionBranches,
        prevCollectionBranches,
        inventoryBranches,
        allSalesInRange,
        trendSales,
        saleItemsList,
        damageBranches,
    } = params;

    const validSalesInRange = allSalesInRange.filter(s => !isExcludedTransaction(s));
    const validTrendSales = trendSales.filter(s => !isExcludedTransaction(s));

    // 1. Sales totals (strictly from POS transactions)
    const totalSales = salesBranches.reduce((sum, b) => sum + Number(b.total_sales || 0), 0);
    const prevTotalSales = prevSalesBranches.reduce((sum, b) => sum + Number(b.total_sales || 0), 0);
    const salesGrowthPct = computeGrowthPct(totalSales, prevTotalSales);
    const totalDiscounts = validSalesInRange.reduce(
        (sum, s) => sum + Number(s.discount || 0),
        0,
    );

    // 2. Collection totals (strictly from approved/pending/rejected payments)
    const approvedCollections = collectionBranches.reduce(
        (sum, b) => sum + Number(b.approved_collections || 0),
        0,
    );
    const prevApprovedCollections = prevCollectionBranches.reduce(
        (sum, b) => sum + Number(b.approved_collections || 0),
        0,
    );
    const pendingCollections = collectionBranches.reduce(
        (sum, b) => sum + Number(b.pending_collections || 0),
        0,
    );
    const rejectedCollections = validSalesInRange
        .filter(s => String(s.collection_status || '').toLowerCase() === 'rejected')
        .reduce((sum, s) => sum + getActualCollection(s), 0);

    const outstandingBalance = validSalesInRange.reduce((sum, s) => {
        const total = Number(s.total || 0);
        const actualCollected = getActualCollection(s);
        return sum + Math.max(0, total - actualCollected);
    }, 0);

    const collectionsGrowthPct = computeGrowthPct(approvedCollections, prevApprovedCollections);
    const collectionRatePct =
        totalSales > 0 ? Math.round((approvedCollections / totalSales) * 100) : 0;

    // 3. Inventory aggregation (deduplicated per branch + product_id)
    let totalActiveProducts = 0;
    let totalInventoryQty = 0;
    let inStockCount = 0;
    const lowStockProducts: BranchInventoryProduct[] = [];
    const outOfStockProducts: BranchInventoryProduct[] = [];
    const seenInvKeys = new Set<string>();

    const invMap = new Map<
        number,
        {totalProducts: number; totalQty: number; inStock: number; low: number; out: number}
    >();

    inventoryBranches.forEach(branch => {
        const products = Array.isArray(branch.products) ? branch.products : [];
        let branchQty = 0;
        let branchIn = 0;
        let branchLow = 0;
        let branchOut = 0;
        let uniqueInBranch = 0;

        products.forEach(p => {
            const key = `${branch.id}-${p.id}`;
            if (seenInvKeys.has(key)) return;
            seenInvKeys.add(key);

            uniqueInBranch += 1;
            const qty = Number(p.quantity_on_hand || 0);
            totalActiveProducts += 1;
            totalInventoryQty += qty;
            branchQty += qty;

            if (qty <= 0) {
                branchOut += 1;
                outOfStockProducts.push({
                    id: p.id,
                    product_name: p.product_name,
                    quantity_on_hand: qty,
                    branch_id: branch.id,
                    branch_name: branch.branch_name,
                });
            } else if (qty <= LOW_STOCK_THRESHOLD) {
                branchLow += 1;
                lowStockProducts.push({
                    id: p.id,
                    product_name: p.product_name,
                    quantity_on_hand: qty,
                    branch_id: branch.id,
                    branch_name: branch.branch_name,
                });
            } else {
                branchIn += 1;
                inStockCount += 1;
            }
        });

        invMap.set(branch.id, {
            totalProducts: uniqueInBranch || Number(branch.total_products || 0),
            totalQty: branchQty,
            inStock: branchIn,
            low: branchLow,
            out: branchOut,
        });
    });

    lowStockProducts.sort((a, b) => a.quantity_on_hand - b.quantity_on_hand);

    // 4. Top-selling & high-movement products (Gross Item Sales before invoice discounts)
    const productMap = new Map<number, TopProductItem>();
    let stockOutQty = 0;
    let grossItemSales = 0;
    saleItemsList.forEach(item => {
        const qty = Number(item.qty || 0);
        const rev = Number(item.line_total || 0);
        stockOutQty += qty;
        grossItemSales += rev;
        const existing = productMap.get(item.product_id);
        if (existing) {
            existing.qty_sold += qty;
            existing.revenue += rev;
        } else {
            productMap.set(item.product_id, {
                product_id: item.product_id,
                product_name: item.product_name,
                qty_sold: qty,
                revenue: rev,
            });
        }
    });
    const topProducts = Array.from(productMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
    const highMovementProducts = Array.from(productMap.values())
        .sort((a, b) => b.qty_sold - a.qty_sold)
        .slice(0, 5);

    // 5. Branch performance comparison
    const prevSalesMap = new Map(prevSalesBranches.map(b => [b.id, Number(b.total_sales || 0)]));
    const collMap = new Map(collectionBranches.map(b => [b.id, b]));
    let maxBranchSales = -1;
    let bestBranchId = -1;

    salesBranches.forEach(b => {
        if (Number(b.total_sales || 0) > maxBranchSales) {
            maxBranchSales = Number(b.total_sales || 0);
            bestBranchId = b.id;
        }
    });

    const branchPerformance: BranchPerformanceRow[] = salesBranches.map(b => {
        const currSales = Number(b.total_sales || 0);
        const prevSales = prevSalesMap.get(b.id) ?? 0;
        const coll = collMap.get(b.id);
        const inv = invMap.get(b.id);
        const changePct = computeGrowthPct(currSales, prevSales);
        const isDeclining = prevSales > 0 && currSales < prevSales;

        return {
            id: b.id,
            branch_name: b.branch_name,
            total_sales: currSales,
            prev_sales: prevSales,
            sales_change_pct: changePct,
            approved_collections: Number(coll?.approved_collections || 0),
            pending_collections: Number(coll?.pending_collections || 0),
            total_products: inv?.totalProducts ?? 0,
            total_qty: inv?.totalQty ?? 0,
            in_stock_count: inv?.inStock ?? 0,
            low_stock_count: inv?.low ?? 0,
            out_of_stock_count: inv?.out ?? 0,
            is_top_branch: b.id === bestBranchId && currSales > 0,
            is_declining: isDeclining,
        };
    });

    const bestBranch = branchPerformance.find(b => b.is_top_branch) || branchPerformance[0];
    const decliningBranches = branchPerformance.filter(b => b.is_declining);

    // 6. Business Alerts (1 active alert per distinct condition/product so badge count == alerts.length)
    const alerts: BusinessAlertItem[] = [];
    const seenAlertIds = new Set<string>();
    const pushAlert = (item: BusinessAlertItem) => {
        if (!seenAlertIds.has(item.id)) {
            seenAlertIds.add(item.id);
            alerts.push(item);
        }
    };

    outOfStockProducts.forEach(p => {
        pushAlert({
            id: `alert-oos-${p.branch_id}-${p.id}`,
            category: 'out_of_stock',
            severity: 'danger',
            title: `Out of Stock: ${p.product_name}`,
            message: `${p.branch_name} has 0 units remaining. Immediate restock required.`,
            icon: 'package-variant-closed-remove',
        });
    });

    lowStockProducts.forEach(p => {
        pushAlert({
            id: `alert-low-${p.branch_id}-${p.id}`,
            category: 'low_stock',
            severity: 'warning',
            title: `Low-Stock Warning: ${p.product_name}`,
            message: `${p.branch_name} has only ${p.quantity_on_hand} remaining units.`,
            icon: 'alert-outline',
        });
    });

    if (pendingCollections > 0) {
        pushAlert({
            id: 'alert-pending-collections',
            category: 'pending_collections',
            severity: 'warning',
            title: 'Pending Collections',
            message: `${formatPesoInline(pendingCollections)} awaiting approval across branches.`,
            icon: 'clock-alert-outline',
        });
    }

    if (salesGrowthPct !== null && salesGrowthPct <= -15) {
        pushAlert({
            id: 'alert-sales-decline',
            category: 'sales_decline',
            severity: 'danger',
            title: 'Sales Decline Detected',
            message: `Total sales dropped by ${Math.abs(salesGrowthPct)}% vs previous period.`,
            icon: 'trending-down',
        });
    } else if (decliningBranches.length > 0) {
        pushAlert({
            id: 'alert-branch-decline',
            category: 'sales_decline',
            severity: 'warning',
            title: `Branch Sales Decline (${decliningBranches.length})`,
            message: `${decliningBranches.map(b => b.branch_name).join(', ')} recorded lower sales vs previous period.`,
            icon: 'store-alert-outline',
        });
    }

    if (highMovementProducts.length > 0 && highMovementProducts[0].qty_sold >= 5) {
        pushAlert({
            id: `alert-high-movement-${highMovementProducts[0].product_id}`,
            category: 'high_movement',
            severity: 'info',
            title: 'High Stock Movement',
            message: `${highMovementProducts[0].product_name} moved ${highMovementProducts[0].qty_sold} units in this period.`,
            icon: 'fire',
        });
    }

    // 7. Rule-based Executive Summary (only factual records)
    let executiveSummary = 'Insufficient data to generate business summary.';
    const hasMeaningfulData =
        totalSales > 0 || prevTotalSales > 0 || approvedCollections > 0 || totalActiveProducts > 0;
    if (hasMeaningfulData) {
        const parts: string[] = [];
        if (prevTotalSales > 0 && salesGrowthPct !== null) {
            if (salesGrowthPct > 0) {
                parts.push(`Sales increased by ${salesGrowthPct}% compared to the previous period.`);
            } else if (salesGrowthPct < 0) {
                parts.push(
                    `Sales decreased by ${Math.abs(salesGrowthPct)}% compared to the previous period.`,
                );
            } else {
                parts.push('Sales remained steady compared to the previous period.');
            }
        } else if (totalSales > 0) {
            parts.push(`Total sales reached ${formatPesoInline(totalSales)} for ${dateRange.label.toLowerCase()}.`);
        } else {
            parts.push(`No sales were recorded for ${dateRange.label.toLowerCase()}.`);
        }

        if (bestBranch && bestBranch.total_sales > 0) {
            parts.push(`${bestBranch.branch_name} recorded the highest sales performance.`);
        }

        const restockCount = outOfStockProducts.length + lowStockProducts.length;
        if (restockCount > 0) {
            parts.push(
                `${restockCount} inventory item${restockCount === 1 ? ' requires' : 's require'} restocking.`,
            );
        } else if (totalActiveProducts > 0) {
            parts.push('All active inventory items are currently well-stocked.');
        }

        if (pendingCollections > 0) {
            parts.push(`${formatPesoInline(pendingCollections)} in collections are pending approval.`);
        }

        executiveSummary = parts.join(' ');
    }

    // 8. Actionable Business Recommendations (deduplicated, record-backed)
    const recommendations: BusinessRecommendation[] = [];
    if (hasMeaningfulData) {
        const urgentRestock = [...outOfStockProducts, ...lowStockProducts].slice(0, 2);
        urgentRestock.forEach(p => {
            const isOos = p.quantity_on_hand <= 0;
            recommendations.push({
                id: `rec-inv-${p.branch_id}-${p.id}`,
                category: 'inventory',
                title: isOos ? 'Restock Out-of-Stock Item' : 'Low Inventory Alert',
                message: isOos
                    ? `${p.product_name} (${p.branch_name}) has 0 units left. Restock immediately.`
                    : `${p.product_name} (${p.branch_name}) has only ${p.quantity_on_hand} remaining units. Consider restocking.`,
                icon: 'cube-send',
                color: isOos ? '#dc2626' : '#d97706',
                bgColor: isOos ? '#fee2e2' : '#fef3c7',
            });
        });

        if (prevTotalSales > 0 && salesGrowthPct !== null && salesGrowthPct < 0) {
            const branchNote =
                decliningBranches.length > 0
                    ? ` Focus on ${decliningBranches.map(b => b.branch_name).join(', ')}.`
                    : '';
            recommendations.push({
                id: 'rec-sales-decline',
                category: 'sales',
                title: 'Address Sales Decline',
                message: `Sales decreased by ${Math.abs(salesGrowthPct)}%. Review recent sales performance and branch activity.${branchNote}`,
                icon: 'chart-line-variant',
                color: '#dc2626',
                bgColor: '#fee2e2',
            });
        }

        if (topProducts.length > 0) {
            recommendations.push({
                id: `rec-top-prod-${topProducts[0].product_id}`,
                category: 'product',
                title: 'High-Demand Product',
                message: `Monitor the availability of ${topProducts[0].product_name} (${topProducts[0].qty_sold} units sold).`,
                icon: 'star-outline',
                color: '#01544c',
                bgColor: '#dcfce7',
            });
        }

        if (pendingCollections > 0) {
            recommendations.push({
                id: 'rec-pending-col',
                category: 'collections',
                title: 'Pending Collections Follow-Up',
                message: `Follow up on ${formatPesoInline(pendingCollections)} in outstanding pending collections.`,
                icon: 'wallet-outline',
                color: '#7c3aed',
                bgColor: '#ede9fe',
            });
        }
    }

    // 9. Recent Activities
    const activities: RecentActivityItem[] = [];
    validSalesInRange.slice(0, 15).forEach(s => {
        const dt = parseServerDate(s.created_at);
        const ts = dt ? dt.getTime() : 0;
        const isApproved = String(s.collection_status || '').toLowerCase() === 'approved';
        activities.push({
            id: `sale-${s.id}`,
            type: 'sale',
            title: 'POS Sale',
            subtitle: `${s.invoice_no} · ${s.branch_name}`,
            amountText: formatPesoInline(Number(s.total || 0)),
            timeText: formatShortTime(s.created_at),
            timestamp: ts,
            icon: 'cart-outline',
            color: '#16a34a',
            bgColor: '#dcfce7',
        });
        activities.push({
            id: `col-${s.id}`,
            type: isApproved ? 'collection_approved' : 'collection_pending',
            title: isApproved ? 'Payment Approved' : 'Collection Pending',
            subtitle: `${s.invoice_no} · ${s.branch_name}`,
            amountText: formatPesoInline(getActualCollection(s)),
            timeText: formatShortTime(s.created_at),
            timestamp: Math.max(0, ts - 1),
            icon: isApproved ? 'wallet-outline' : 'clock-outline',
            color: isApproved ? '#7c3aed' : '#d97706',
            bgColor: isApproved ? '#ede9fe' : '#fef3c7',
        });
    });

    damageBranches.forEach(b => {
        (b.damage_items || []).slice(0, 3).forEach(d => {
            const dt = parseServerDate(d.created_at);
            activities.push({
                id: `dmg-${d.id}`,
                type: 'damage',
                title: 'Damage Report',
                subtitle: `${d.item_name} · ${b.branch_name}`,
                amountText: d.status || 'Pending',
                timeText: formatShortTime(d.created_at),
                timestamp: dt ? dt.getTime() : 0,
                icon: 'alert-circle-outline',
                color: '#dc2626',
                bgColor: '#fee2e2',
            });
        });
    });

    activities.sort((a, b) => b.timestamp - a.timestamp);

    const collectionHistory = [...validSalesInRange]
        .sort((a, b) => {
            const ta = parseServerDate(a.created_at)?.getTime() ?? 0;
            const tb = parseServerDate(b.created_at)?.getTime() ?? 0;
            return tb - ta;
        })
        .slice(0, 10);

    return {
        dateRange,
        totalSales,
        prevTotalSales,
        salesGrowthPct,
        totalDiscounts,
        grossItemSales,
        bestBranchName: bestBranch?.branch_name || 'No Sales Yet',
        bestBranchSales: bestBranch?.total_sales || 0,
        topProducts,
        trends: buildSalesTrends(validTrendSales),
        approvedCollections,
        prevApprovedCollections,
        collectionsGrowthPct,
        pendingCollections,
        rejectedCollections,
        outstandingBalance,
        collectionRatePct,
        collectionHistory,
        totalActiveProducts,
        totalInventoryQty,
        inStockCount,
        lowStockProducts,
        outOfStockProducts,
        stockOutQty,
        highMovementProducts,
        branchPerformance,
        decliningBranches,
        executiveSummary,
        alerts,
        recommendations,
        recentActivities: activities.slice(0, 8),
        attendanceRate: params.attendanceRate,
        employeeCount: params.employeeCount,
        payableCount: params.payableCount,
        totalPayable: params.totalPayable,
        quotationCount: params.quotationCount,
        quotationTotal: params.quotationTotal,
        damageCount: params.damageCount,
        pendingDamage: params.pendingDamage,
    };
};

export const fetchOwnerBusinessInsights = async (
    preset: DatePreset,
    customFrom?: Date | null,
    customTo?: Date | null,
): Promise<OwnerBusinessInsights> => {
    const dateRange = getDateRangeForPreset(preset, customFrom, customTo);
    const {from, to, prevFrom, prevTo} = dateRange;

    const [
        salesRes,
        prevSalesRes,
        colRes,
        prevColRes,
        invRes,
        dmgBranchRes,
        attRes,
        payRes,
        payableRes,
        quotRes,
        dmgRes,
    ] = await Promise.allSettled([
        axiosConfig.get(`?action=owner-report-sales-branches&from=${from}&to=${to}`),
        axiosConfig.get(`?action=owner-report-sales-branches&from=${prevFrom}&to=${prevTo}`),
        axiosConfig.get(`?action=owner-report-collections-branches&from=${from}&to=${to}`),
        axiosConfig.get(`?action=owner-report-collections-branches&from=${prevFrom}&to=${prevTo}`),
        axiosConfig.get('?action=owner-report-inventory-branches'),
        axiosConfig.get('?action=owner-report-damage-branches'),
        axiosConfig.get('?action=owner-report-attendance'),
        axiosConfig.get('?action=owner-report-payroll'),
        axiosConfig.get('?action=owner-report-payable'),
        axiosConfig.get('?action=owner-report-quotations'),
        axiosConfig.get('?action=owner-report-damage'),
    ]);

    // If core endpoints all failed, throw so UI marks Data Status = Failed and preserves last good data
    if (
        salesRes.status === 'rejected' &&
        colRes.status === 'rejected' &&
        invRes.status === 'rejected'
    ) {
        throw new Error('Unable to connect to the server. Please check your internet connection.');
    }

    const getVal = <T,>(res: PromiseSettledResult<any>, fallback: T): T =>
        res.status === 'fulfilled' && res.value?.data ? res.value.data : fallback;

    const salesBranches: BranchSalesRow[] = getVal(salesRes, {branches: []}).branches || [];
    const prevSalesBranches: BranchSalesRow[] = getVal(prevSalesRes, {branches: []}).branches || [];
    const collectionBranches: BranchCollectionRow[] = getVal(colRes, {branches: []}).branches || [];
    const prevCollectionBranches: BranchCollectionRow[] =
        getVal(prevColRes, {branches: []}).branches || [];
    const inventoryBranches: BranchInventoryRow[] = getVal(invRes, {branches: []}).branches || [];
    const damageBranches = getVal(dmgBranchRes, {branches: []}).branches || [];

    const now = new Date();
    const yearAgo = new Date(now.getFullYear() - 2, 0, 1);
    const trendFrom = formatYMD(yearAgo);
    const trendTo = formatYMD(now);

    const [rangeSalesSettled, trendSalesSettled] = await Promise.all([
        Promise.allSettled(
            salesBranches.map(async b => {
                const list = await fetchPosSales(b.id, from, to, 0);
                return list.map(s => ({...s, branch_id: b.id, branch_name: b.branch_name}));
            }),
        ),
        Promise.allSettled(
            salesBranches.map(async b => {
                const list = await fetchPosSales(b.id, trendFrom, trendTo, 0);
                return list.map(s => ({...s, branch_id: b.id, branch_name: b.branch_name}));
            }),
        ),
    ]);

    const allSalesInRange: SaleWithBranch[] = [];
    rangeSalesSettled.forEach(r => {
        if (r.status === 'fulfilled') allSalesInRange.push(...r.value);
    });
    allSalesInRange.sort((a, b) => {
        const ta = parseServerDate(a.created_at)?.getTime() ?? 0;
        const tb = parseServerDate(b.created_at)?.getTime() ?? 0;
        return tb - ta;
    });

    const trendSales: SaleWithBranch[] = [];
    trendSalesSettled.forEach(r => {
        if (r.status === 'fulfilled') trendSales.push(...r.value);
    });

    // Fetch line items for all non-excluded sales in range (up to 60) so product totals match
    const validSales = allSalesInRange.filter(s => !isExcludedTransaction(s)).slice(0, 60);
    const saleItemsList: Array<{
        product_id: number;
        product_name: string;
        qty: number;
        line_total: number;
    }> = [];
    const detailResults = await Promise.allSettled(
        validSales.map(s => fetchPosSaleDetails(s.id)),
    );
    detailResults.forEach(r => {
        if (r.status === 'fulfilled' && r.value?.items) {
            r.value.items.forEach(item => {
                saleItemsList.push({
                    product_id: Number(item.product_id),
                    product_name: item.product_name,
                    qty: Number(item.qty || 0),
                    line_total: Number(item.line_total || 0),
                });
            });
        }
    });

    return buildOwnerInsightsFromRaw({
        dateRange,
        salesBranches,
        prevSalesBranches,
        collectionBranches,
        prevCollectionBranches,
        inventoryBranches,
        allSalesInRange,
        trendSales,
        saleItemsList,
        damageBranches,
        attendanceRate: Number(getVal(attRes, {rate: 0}).rate || 0),
        employeeCount: Number(getVal(payRes, {count: 0}).count || 0),
        payableCount: Number(getVal(payableRes, {count: 0}).count || 0),
        totalPayable: Number(getVal(payableRes, {total: 0}).total || 0),
        quotationCount: Number(getVal(quotRes, {count: 0}).count || 0),
        quotationTotal: Number(getVal(quotRes, {total: 0}).total || 0),
        damageCount: Number(getVal(dmgRes, {count: 0}).count || 0),
        pendingDamage: Number(getVal(dmgRes, {pending: 0}).pending || 0),
    });
};
