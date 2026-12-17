import {
    buildOwnerInsightsFromRaw,
    buildSalesTrends,
    computeGrowthPct,
    getActualCollection,
    getDateRangeForPreset,
} from '../src/utils/ownerInsightsService';

jest.mock('../src/utils/axiosConfig', () => ({
    __esModule: true,
    default: {
        post: jest.fn(),
        get: jest.fn(),
    },
}));

describe('ownerInsightsService', () => {
    const fixedNow = new Date(2026, 11, 17); // Dec 17, 2026

    test('getDateRangeForPreset computes today, week, month, year, and custom ranges', () => {
        const today = getDateRangeForPreset('today', null, null, fixedNow);
        expect(today.from).toBe('2026-12-17');
        expect(today.to).toBe('2026-12-17');
        expect(today.prevFrom).toBe('2026-12-16');

        const month = getDateRangeForPreset('month', null, null, fixedNow);
        expect(month.from).toBe('2026-12-01');
        expect(month.to).toBe('2026-12-17');
        expect(month.prevFrom).toBe('2026-11-01');
        expect(month.prevTo).toBe('2026-11-30');

        const year = getDateRangeForPreset('year', null, null, fixedNow);
        expect(year.from).toBe('2026-01-01');
        expect(year.to).toBe('2026-12-17');
        expect(year.prevFrom).toBe('2025-01-01');
        expect(year.prevTo).toBe('2025-12-17');

        const custom = getDateRangeForPreset(
            'custom',
            new Date(2026, 11, 10),
            new Date(2026, 11, 15),
            fixedNow,
        );
        expect(custom.from).toBe('2026-12-10');
        expect(custom.to).toBe('2026-12-15');
        expect(custom.prevFrom).toBe('2026-12-04');
        expect(custom.prevTo).toBe('2026-12-09');
    });

    test('computeGrowthPct handles positive, negative, and zero baselines', () => {
        expect(computeGrowthPct(112, 100)).toBe(12);
        expect(computeGrowthPct(80, 100)).toBe(-20);
        expect(computeGrowthPct(500, 0)).toBe(100);
        expect(computeGrowthPct(0, 0)).toBe(0);
    });

    test('buildOwnerInsightsFromRaw calculates sales, collections, inventory, branches, and alerts accurately', () => {
        const dateRange = getDateRangeForPreset('month', null, null, fixedNow);

        const insights = buildOwnerInsightsFromRaw({
            dateRange,
            salesBranches: [
                {id: 1, branch_name: 'Main Branch', total_sales: 8000},
                {id: 2, branch_name: 'Branch 2', total_sales: 995},
            ],
            prevSalesBranches: [
                {id: 1, branch_name: 'Main Branch', total_sales: 6000},
                {id: 2, branch_name: 'Branch 2', total_sales: 2000},
            ],
            collectionBranches: [
                {id: 1, branch_name: 'Main Branch', approved_collections: 9000, pending_collections: 500},
                {id: 2, branch_name: 'Branch 2', approved_collections: 1200, pending_collections: 300},
            ],
            prevCollectionBranches: [
                {id: 1, branch_name: 'Main Branch', approved_collections: 8000, pending_collections: 0},
                {id: 2, branch_name: 'Branch 2', approved_collections: 900, pending_collections: 0},
            ],
            inventoryBranches: [
                {
                    id: 1,
                    branch_name: 'Main Branch',
                    total_products: 3,
                    products: [
                        {id: 1, product_name: 'Insulated Glass', quantity_on_hand: 20},
                        {id: 2, product_name: 'Aluminum Frame', quantity_on_hand: 3},
                        {id: 3, product_name: 'Sealant Tube', quantity_on_hand: 0},
                    ],
                },
            ],
            allSalesInRange: [
                {
                    id: 10,
                    invoice_no: 'INV-10',
                    subtotal: '5000',
                    discount: '0',
                    total: '5000',
                    payment: '4500',
                    change_due: '0',
                    collection_status: 'Approved',
                    created_at: '2026-12-17 10:00:00',
                    branch_id: 1,
                    branch_name: 'Main Branch',
                },
                {
                    id: 11,
                    invoice_no: 'INV-11',
                    subtotal: '1000',
                    discount: '0',
                    total: '1000',
                    payment: '500',
                    change_due: '0',
                    collection_status: 'Pending',
                    created_at: '2026-12-17 09:00:00',
                    branch_id: 2,
                    branch_name: 'Branch 2',
                },
            ],
            trendSales: [],
            saleItemsList: [
                {product_id: 1, product_name: 'Insulated Glass', qty: 6, line_total: 6000},
                {product_id: 2, product_name: 'Aluminum Frame', qty: 2, line_total: 1000},
            ],
            damageBranches: [],
            attendanceRate: 95,
            employeeCount: 12,
            payableCount: 2,
            totalPayable: 1500,
            quotationCount: 4,
            quotationTotal: 12000,
            damageCount: 1,
            pendingDamage: 1,
        });

        // Sales & Collections strictly separate
        expect(insights.totalSales).toBe(8995);
        expect(insights.approvedCollections).toBe(10200);
        expect(insights.pendingCollections).toBe(800);
        expect(insights.outstandingBalance).toBe(1000); // (5000-4500) + (1000-500)
        expect(insights.salesGrowthPct).toBe(12); // (8995-8000)/8000 = 12.4% -> 12%

        // Inventory
        expect(insights.totalActiveProducts).toBe(3);
        expect(insights.totalInventoryQty).toBe(23);
        expect(insights.inStockCount).toBe(1);
        expect(insights.lowStockProducts).toHaveLength(1);
        expect(insights.outOfStockProducts).toHaveLength(1);
        expect(insights.stockOutQty).toBe(8);

        // Branch comparison
        expect(insights.bestBranchName).toBe('Main Branch');
        expect(insights.decliningBranches.map(b => b.branch_name)).toEqual(['Branch 2']);

        // Alerts include out-of-stock, low-stock, pending collections, branch decline, high movement
        expect(insights.alerts.length).toBeGreaterThanOrEqual(4);
        expect(insights.executiveSummary).toContain('Main Branch recorded the highest sales performance');
        expect(insights.recommendations.length).toBeGreaterThanOrEqual(2);
    });

    test('alert count matches 2 low-stock warnings + 1 sales decline = 3, and tracks gross vs net discount', () => {
        const dateRange = getDateRangeForPreset('month', null, null, fixedNow);
        const insights = buildOwnerInsightsFromRaw({
            dateRange,
            salesBranches: [{id: 1, branch_name: 'Main Branch', total_sales: 5250}],
            prevSalesBranches: [{id: 1, branch_name: 'Main Branch', total_sales: 8200}],
            collectionBranches: [{id: 1, branch_name: 'Main Branch', approved_collections: 5250, pending_collections: 0}],
            prevCollectionBranches: [{id: 1, branch_name: 'Main Branch', approved_collections: 8200, pending_collections: 0}],
            inventoryBranches: [
                {
                    id: 1,
                    branch_name: 'Main Branch',
                    total_products: 2,
                    products: [
                        {id: 1, product_name: 'Fiberglass Insect Screen Mesh', quantity_on_hand: 4},
                        {id: 2, product_name: 'Clear Glass 5mm', quantity_on_hand: 2},
                    ],
                },
            ],
            allSalesInRange: [
                {
                    id: 1,
                    invoice_no: 'INV-1',
                    subtotal: '5300',
                    discount: '50',
                    total: '5250',
                    payment: '5250',
                    change_due: '0',
                    collection_status: 'Approved',
                    created_at: '2026-12-17 10:00:00',
                    branch_id: 1,
                    branch_name: 'Main Branch',
                },
            ],
            trendSales: [],
            saleItemsList: [
                {product_id: 1, product_name: 'Fiberglass Insect Screen Mesh', qty: 3, line_total: 5300},
            ],
            damageBranches: [],
            attendanceRate: 0,
            employeeCount: 0,
            payableCount: 0,
            totalPayable: 0,
            quotationCount: 0,
            quotationTotal: 0,
            damageCount: 0,
            pendingDamage: 0,
        });

        expect(insights.salesGrowthPct).toBe(-36);
        expect(insights.alerts).toHaveLength(3);
        expect(insights.totalDiscounts).toBe(50);
        expect(insights.grossItemSales).toBe(5300);
        expect(insights.totalSales).toBe(5250);
        expect(insights.executiveSummary).toContain('Sales decreased by 36%');
    });

    test('returns insufficient data message when no records exist', () => {
        const dateRange = getDateRangeForPreset('today', null, null, fixedNow);
        const insights = buildOwnerInsightsFromRaw({
            dateRange,
            salesBranches: [],
            prevSalesBranches: [],
            collectionBranches: [],
            prevCollectionBranches: [],
            inventoryBranches: [],
            allSalesInRange: [],
            trendSales: [],
            saleItemsList: [],
            damageBranches: [],
            attendanceRate: 0,
            employeeCount: 0,
            payableCount: 0,
            totalPayable: 0,
            quotationCount: 0,
            quotationTotal: 0,
            damageCount: 0,
            pendingDamage: 0,
        });

        expect(insights.executiveSummary).toBe('Insufficient data to generate business summary.');
        expect(insights.recommendations).toEqual([]);
        expect(insights.alerts).toEqual([]);
    });

    test('getActualCollection excludes returned change from cash received', () => {
        // Invoice: ₱5,250 | Cash Received: ₱6,000 | Change: ₱750 => Actual Collection: ₱5,250
        expect(getActualCollection({payment: '6000', change_due: '750'})).toBe(5250);
        expect(getActualCollection({payment: '500', change_due: '0'})).toBe(500);
        expect(getActualCollection({payment: '0', change_due: '0'})).toBe(0);
    });

    test('buildSalesTrends buckets daily, weekly, monthly, and yearly totals', () => {
        const trends = buildSalesTrends(
            [
                {
                    id: 1,
                    invoice_no: 'INV-1',
                    subtotal: '1000',
                    discount: '0',
                    total: '1000',
                    payment: '1000',
                    change_due: '0',
                    created_at: '2026-12-17 12:00:00',
                    branch_id: 1,
                    branch_name: 'Main Branch',
                },
            ],
            fixedNow,
        );

        expect(trends.daily).toHaveLength(7);
        expect(trends.daily[6].value).toBe(1000);
        expect(trends.weekly).toHaveLength(4);
        expect(trends.weekly[3].value).toBe(1000);
        expect(trends.monthly).toHaveLength(6);
        expect(trends.monthly[5].value).toBe(1000);
        expect(trends.yearly).toHaveLength(3);
        expect(trends.yearly[2].value).toBe(1000);
    });
});
