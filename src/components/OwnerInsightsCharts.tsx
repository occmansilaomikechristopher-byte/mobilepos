import React from 'react';
import {View, StyleSheet} from 'react-native';
import Svg, {
    Path,
    Defs,
    LinearGradient as SvgLinearGradient,
    Stop,
    Circle,
    Line,
    Text as SvgText,
    Rect,
} from 'react-native-svg';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {TextComponent} from './index';
import {BranchPerformanceRow, TrendPoint} from '../utils/ownerInsightsService';

interface SalesTrendChartProps {
    data: TrendPoint[];
    width: number;
    height?: number;
}

const formatCompactPeso = (val: number): string => {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(val >= 10_000 ? 0 : 1)}k`;
    return String(Math.round(val));
};

export const SalesTrendChart: React.FC<SalesTrendChartProps> = ({
    data,
    width,
    height = 148,
}) => {
    const safeData = data.length > 0 ? data : [{label: '-', value: 0}];
    const padLeft = 36;
    const padRight = 14;
    const padTop = 26;
    const padBottom = 22;
    const chartW = Math.max(80, width - padLeft - padRight);
    const chartH = Math.max(60, height - padTop - padBottom);

    const maxVal = Math.max(...safeData.map(d => d.value), 100);
    const stepCount = 3;

    const points = safeData.map((d, idx) => {
        const x =
            safeData.length === 1
                ? padLeft + chartW / 2
                : padLeft + (idx / (safeData.length - 1)) * chartW;
        const y = padTop + chartH - (d.value / maxVal) * chartH;
        return {x, y, ...d};
    });

    const linePath = points
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');

    const areaPath =
        points.length > 0
            ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
            : '';

    const lastPt = points[points.length - 1];
    const badgeLabel = `₱${Math.round(lastPt.value).toLocaleString('en-PH')}`;
    const badgeW = Math.max(54, badgeLabel.length * 6.8 + 14);
    const badgeX = Math.min(Math.max(padLeft, lastPt.x - badgeW + 6), width - badgeW - 4);
    const badgeY = Math.max(2, lastPt.y - 24);

    return (
        <View>
            <Svg width={width} height={height}>
                <Defs>
                    <SvgLinearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#16a34a" stopOpacity="0.28" />
                        <Stop offset="100%" stopColor="#16a34a" stopOpacity="0.02" />
                    </SvgLinearGradient>
                </Defs>

                {Array.from({length: stepCount + 1}).map((_, i) => {
                    const ratio = i / stepCount;
                    const y = padTop + chartH - ratio * chartH;
                    const val = maxVal * ratio;
                    return (
                        <React.Fragment key={`grid-${i}`}>
                            <Line
                                x1={padLeft}
                                y1={y}
                                x2={width - padRight}
                                y2={y}
                                stroke="#e2e8f0"
                                strokeWidth="1"
                                strokeDasharray={i === 0 ? undefined : '3,3'}
                            />
                            <SvgText
                                x={padLeft - 6}
                                y={y + 3}
                                fontSize="9"
                                fill="#64748b"
                                textAnchor="end">
                                {formatCompactPeso(val)}
                            </SvgText>
                        </React.Fragment>
                    );
                })}

                {areaPath ? <Path d={areaPath} fill="url(#salesAreaGrad)" /> : null}
                {linePath ? (
                    <Path
                        d={linePath}
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                ) : null}

                {points.map((p, idx) => (
                    <React.Fragment key={`pt-${idx}`}>
                        <Circle
                            cx={p.x}
                            cy={p.y}
                            r={idx === points.length - 1 ? 4.5 : 3}
                            fill={idx === points.length - 1 ? '#01544c' : '#16a34a'}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                        />
                        <SvgText
                            x={p.x}
                            y={height - 5}
                            fontSize="9"
                            fill="#475569"
                            fontWeight={idx === points.length - 1 ? '700' : '400'}
                            textAnchor="middle">
                            {p.label}
                        </SvgText>
                    </React.Fragment>
                ))}

                {/* Latest value pill badge */}
                <Rect
                    x={badgeX}
                    y={badgeY}
                    width={badgeW}
                    height={18}
                    rx={6}
                    fill="#01544c"
                />
                <SvgText
                    x={badgeX + badgeW / 2}
                    y={badgeY + 12}
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#ffffff"
                    textAnchor="middle">
                    {badgeLabel}
                </SvgText>
            </Svg>
        </View>
    );
};

interface BranchComparisonChartProps {
    branches: BranchPerformanceRow[];
}

export const BranchComparisonChart: React.FC<BranchComparisonChartProps> = ({branches}) => {
    if (branches.length === 0) {
        return (
            <View style={styles.emptyBox}>
                <TextComponent style={styles.emptyText}>No branch data available.</TextComponent>
            </View>
        );
    }

    const maxMetric = Math.max(
        ...branches.map(b => Math.max(b.total_sales, b.approved_collections)),
        1,
    );

    return (
        <View style={styles.branchList}>
            <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, {backgroundColor: '#01544c'}]} />
                    <TextComponent style={styles.legendText}>Sales</TextComponent>
                </View>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, {backgroundColor: '#7c3aed'}]} />
                    <TextComponent style={styles.legendText}>Approved Collections</TextComponent>
                </View>
            </View>

            {branches.map(branch => {
                const salesPct = Math.max(
                    branch.total_sales > 0 ? 4 : 0,
                    Math.round((branch.total_sales / maxMetric) * 100),
                );
                const colPct = Math.max(
                    branch.approved_collections > 0 ? 4 : 0,
                    Math.round((branch.approved_collections / maxMetric) * 100),
                );

                return (
                    <View key={branch.id} style={styles.branchRow}>
                        <View style={styles.branchHeader}>
                            <View style={styles.branchNameWrap}>
                                <TextComponent style={styles.branchName} numberOfLines={1}>
                                    {branch.branch_name}
                                </TextComponent>
                                {branch.is_top_branch ? (
                                    <View style={styles.topBadge}>
                                        <MaterialCommunityIcons name="trophy" size={10} color="#b45309" />
                                        <TextComponent style={styles.topBadgeText}>Top</TextComponent>
                                    </View>
                                ) : null}
                                {branch.is_declining ? (
                                    <View style={styles.declineBadge}>
                                        <MaterialCommunityIcons name="trending-down" size={10} color="#dc2626" />
                                        <TextComponent style={styles.declineBadgeText}>
                                            {branch.sales_change_pct}%
                                        </TextComponent>
                                    </View>
                                ) : null}
                            </View>
                            <TextComponent style={styles.branchStockText}>
                                {branch.total_products} items ({branch.total_qty} qty)
                            </TextComponent>
                        </View>

                        <View style={styles.barGroup}>
                            <View style={styles.barTrack}>
                                <View style={[styles.barFillSales, {width: `${salesPct}%`}]} />
                            </View>
                            <TextComponent style={styles.barValue}>
                                ₱{branch.total_sales.toLocaleString('en-PH', {maximumFractionDigits: 0})}
                            </TextComponent>
                        </View>

                        <View style={styles.barGroup}>
                            <View style={styles.barTrack}>
                                <View style={[styles.barFillCol, {width: `${colPct}%`}]} />
                            </View>
                            <TextComponent style={[styles.barValue, {color: '#6d28d9'}]}>
                                ₱{branch.approved_collections.toLocaleString('en-PH', {maximumFractionDigits: 0})}
                            </TextComponent>
                        </View>
                    </View>
                );
            })}
        </View>
    );
};

const styles = StyleSheet.create({
    emptyBox: {
        paddingVertical: 14,
        alignItems: 'center',
    },
    emptyText: {
        fontSize: 12,
        color: '#64748b',
    },
    branchList: {
        gap: 12,
    },
    legendRow: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 2,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    legendText: {
        fontSize: 11,
        color: '#475569',
        fontWeight: '600',
    },
    branchRow: {
        backgroundColor: '#f8fafc',
        borderRadius: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        gap: 5,
    },
    branchHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 2,
    },
    branchNameWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flex: 1,
    },
    branchName: {
        fontSize: 12.5,
        fontWeight: '700',
        color: '#1e293b',
        flexShrink: 1,
    },
    topBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        backgroundColor: '#fef3c7',
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 10,
    },
    topBadgeText: {
        fontSize: 9.5,
        fontWeight: '700',
        color: '#b45309',
    },
    declineBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        backgroundColor: '#fee2e2',
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 10,
    },
    declineBadgeText: {
        fontSize: 9.5,
        fontWeight: '700',
        color: '#dc2626',
    },
    branchStockText: {
        fontSize: 10.5,
        color: '#64748b',
        fontWeight: '600',
    },
    barGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    barTrack: {
        flex: 1,
        height: 7,
        backgroundColor: '#e2e8f0',
        borderRadius: 4,
        overflow: 'hidden',
    },
    barFillSales: {
        height: '100%',
        backgroundColor: '#01544c',
        borderRadius: 4,
    },
    barFillCol: {
        height: '100%',
        backgroundColor: '#7c3aed',
        borderRadius: 4,
    },
    barValue: {
        width: 68,
        textAlign: 'right',
        fontSize: 11,
        fontWeight: '700',
        color: '#01544c',
    },
});
