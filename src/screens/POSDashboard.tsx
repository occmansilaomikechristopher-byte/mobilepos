// @ts-nocheck
import React, {useState, useEffect} from 'react';
import {
    View,
    StyleSheet,
    StatusBar,
    ScrollView,
    TouchableOpacity,
    Platform,
    Modal,
    FlatList,
} from 'react-native';
import {
    TabsProvider,
    useTabIndex,
    useTabNavigation,
} from 'react-native-paper-tabs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LinearGradient from 'react-native-linear-gradient';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {TextComponent} from '../components';
import {playSound} from '../utils/helper';
import notifSound from '../assets/audio/success.mp3';
import {HomeScreenNavigationProp} from '../AppNavigator';
import POSSaleTab from './pos/POSSaleTab';
import POSProductsTab from './pos/POSProductsTab';
import POSInventoryTab from './pos/POSInventoryTab';
import POSSalesTab from './pos/POSSalesTab';
import POSCollectionsTab from './pos/POSCollectionsTab';
import POSQuotationTab from './pos/POSQuotationTab';
import POSDamageTab from './pos/POSDamageTab';
import POSOwnerRequisitionTab from './pos/POSOwnerRequisitionTab';
import NewOrderTab from './NewOrderTab';
import {getTabConfig} from './pos/tabConfig';
import useNotificationList, {
    getUnreadNotificationCount,
    markNotificationsRead,
} from '../hooks/useNotificationList';
import {useQueryClient} from 'react-query';
import {showMessage} from 'react-native-flash-message';

const SettingsTab = ({navigation}) => {
    const [isSecretary, setIsSecretary] = useState(false);

    useEffect(() => {
        AsyncStorage.getItem('userType').then(t =>
            setIsSecretary(Number(t) === 9),
        ).catch(error => {
            console.error('❌ SettingsTab userType Error:', error);
        });
    }, []);

    const logout = async () => {
        await AsyncStorage.multiRemove(['userType', 'userid', 'name']);
        navigation.reset({index: 0, routes: [{name: 'MainScreen'}]});
    };

    return (
        <ScrollView contentContainerStyle={styles.settingsContent}>
            <View style={styles.settingsCard}>
                <TextComponent style={styles.settingsTitle}>
                    Operations
                </TextComponent>
                <TextComponent style={styles.settingsText}>
                    Keep your branch tools and workflows aligned with a polished
                    desktop-like experience.
                </TextComponent>
                {isSecretary && (
                    <TouchableOpacity
                        style={styles.switchBtn}
                        onPress={() =>
                            navigation.reset({
                                index: 0,
                                routes: [{name: 'ProfilePage'}],
                            })
                        }>
                        <LinearGradient
                            colors={['#0f766e', '#14b8a6']}
                            style={styles.gradientButton}>
                            <TextComponent style={styles.switchText}>
                                Switch to Payroll
                            </TextComponent>
                        </LinearGradient>
                    </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
                    <TextComponent style={styles.logoutText}>
                        Logout
                    </TextComponent>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
};

export const getScreenConfig = (
    navigation,
    isCashier,
    isSecretary = false,
    refreshKey = 0,
    onStockChanged,
) => {
    const screens = [
        <POSSaleTab key="sale" />,
        <POSProductsTab key="products" refreshKey={refreshKey} />,
        <POSInventoryTab key="inventory" refreshKey={refreshKey} />,
        <POSSalesTab key="sales" />,
    ];

    if (isCashier) {
        screens.push(<POSCollectionsTab key="collections" />);
        screens.push(<POSQuotationTab key="quotations" />);
        screens.push(
            <NewOrderTab key="biometric-logs" navigation={navigation} />,
        );
        screens.push(
            <POSDamageTab key="damage" onStockChanged={onStockChanged} />,
        );
        screens.push(<POSOwnerRequisitionTab key="owner-requisition" />);
    } else if (isSecretary) {
        screens.push(<POSCollectionsTab key="collections" />);
        screens.push(<POSQuotationTab key="quotations" />);
        screens.push(
            <POSDamageTab key="damage" onStockChanged={onStockChanged} />,
        );
        screens.push(<POSOwnerRequisitionTab key="owner-requisition" />);
    }

    screens.push(<SettingsTab key="settings" navigation={navigation} />);
    return screens;
};

const TabContent = ({
    navigation,
    isCashier,
    isSecretary,
    refreshKey,
    onStockChanged,
}) => {
    const index = useTabIndex();
    const screens = getScreenConfig(
        navigation,
        isCashier,
        isSecretary,
        refreshKey,
        onStockChanged,
    );
    const safeIndex = Math.min(Math.max(index, 0), screens.length - 1);
    return <View style={styles.tabContent}>{screens[safeIndex]}</View>;
};

const BottomTabBar = ({isCashier, isSecretary}) => {
    const activeIndex = useTabIndex();
    const goTo = useTabNavigation();
    const tabs = getTabConfig(isCashier, isSecretary);
    return (
        <View style={styles.tabBarWrap}>
            <ScrollView
                horizontal={tabs.length > 5}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabBarContent}>
                <View style={styles.tabBar}>
                    {tabs.map((tab, idx) => {
                        const active = activeIndex === idx;
                        const iconName = tab.label === 'POS' ? 'cart-outline' : tab.icon;
                        return (
                            <TouchableOpacity
                                key={idx}
                                style={styles.tabItem}
                                activeOpacity={0.7}
                                onPress={() => goTo(idx)}>
                                <View
                                    style={
                                        active
                                            ? styles.activeTabIconPill
                                            : styles.inactiveTabIcon
                                    }>
                                    <MaterialCommunityIcons
                                        name={iconName}
                                        size={20}
                                        color={active ? '#0f766e' : '#64748b'}
                                    />
                                </View>
                                <TextComponent
                                    style={[
                                        styles.tabText,
                                        active && styles.tabTextActive,
                                    ]}>
                                    {tab.label}
                                </TextComponent>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </ScrollView>
        </View>
    );
};

const DashboardHeader = ({
    branch,
    initials,
    isCashier,
    isSecretary,
    notifications,
    newNotificationCount,
    setNotificationOpen,
    markVisibleNotificationsRead,
    setLastNotificationId,
}) => {
    const activeIndex = useTabIndex();
    const tabs = getTabConfig(isCashier, isSecretary);
    const currentTab = tabs[activeIndex] || tabs[0];

    return (
        <View style={styles.header}>
            <View style={styles.headerTopRow}>
                <View style={{flex: 1}}>
                    <TextComponent style={styles.headerTitle}>
                        {currentTab.label}
                    </TextComponent>
                    <View style={styles.branchRow}>
                        <MaterialCommunityIcons
                            name="storefront-outline"
                            size={16}
                            color="#0f172a"
                        />
                        <TextComponent style={styles.branchText}>
                            {branch || 'Main branch'}
                        </TextComponent>
                        <MaterialCommunityIcons
                            name="chevron-down"
                            size={18}
                            color="#64748b"
                        />
                    </View>
                </View>
                <View style={styles.headerActions}>
                    <TouchableOpacity
                        style={styles.notifButton}
                        onPress={() => {
                            if (notifications.length > 0) {
                                setLastNotificationId(notifications[0].id);
                            }
                            markVisibleNotificationsRead();
                            setNotificationOpen(true);
                        }}>
                        <MaterialCommunityIcons
                            name="bell-outline"
                            size={18}
                            color="#0f766e"
                        />
                        {newNotificationCount > 0 && (
                            <View style={styles.notifBadge}>
                                <TextComponent style={styles.notifBadgeText}>
                                    {newNotificationCount}
                                </TextComponent>
                            </View>
                        )}
                    </TouchableOpacity>
                    <View style={styles.avatarBadge}>
                        <TextComponent style={styles.avatarText}>
                            {initials}
                        </TextComponent>
                    </View>
                </View>
            </View>
        </View>
    );
};

interface Props {
    navigation: HomeScreenNavigationProp;
}

const POSDashboard = ({navigation}: Props) => {
    const queryClient = useQueryClient();
    const [name, setName] = useState('');
    const [branch, setBranch] = useState('');
    const [isCashier, setIsCashier] = useState(false);
    const [isSecretary, setIsSecretary] = useState(false);
    const [stockRefreshKey, setStockRefreshKey] = useState(0);
    const [notificationOpen, setNotificationOpen] = useState(false);
    const [lastNotificationId, setLastNotificationId] = useState<number | null>(null);
    const [initialLoadDone, setInitialLoadDone] = useState(false);
    const [newNotificationCount, setNewNotificationCount] = useState(0);
    const {data: notifications = [], isLoading: notificationsLoading} = useNotificationList();

    const markVisibleNotificationsRead = async () => {
        const unreadIds = notifications
            .filter(notification => Number(notification?.is_read) !== 1 && notification?.id)
            .map(notification => Number(notification.id));
        if (unreadIds.length === 0) {
            setNewNotificationCount(0);
            return;
        }

        setNewNotificationCount(0);
        queryClient.setQueryData(['notification-list'], current =>
            (current || []).map(notification =>
                unreadIds.includes(Number(notification.id))
                    ? {...notification, is_read: 1}
                    : notification,
            ),
        );
        try {
            await markNotificationsRead(unreadIds);
        } catch (error) {
            console.error('❌ markNotificationsRead Error:', error);
            queryClient.invalidateQueries(['notification-list']);
            showMessage({
                message: 'Could not save notification status',
                type: 'danger',
                duration: 3000,
            });
        }
    };

    useEffect(() => {
        if (!notifications || notifications.length === 0) {
            if (!initialLoadDone) {
                setInitialLoadDone(true);
            }
            return;
        }

        const latest = notifications[0];
        if (!initialLoadDone) {
            setLastNotificationId(latest.id);
            setInitialLoadDone(true);
            setNewNotificationCount(getUnreadNotificationCount(notifications));
            return;
        }

        if (latest.id !== lastNotificationId && Number(latest.is_read) !== 1) {
            showMessage({
                message: latest.title || 'New product notification',
                description: latest.message || 'A new product was added in main branch.',
                type: 'info',
                duration: 4500,
            });
            // play sound for cashier users only
            if (isCashier) {
                try {
                    playSound(notifSound);
                } catch (e) {
                    console.error('❌ Notification sound play error:', e);
                }
            }
            setLastNotificationId(latest.id);
        }
        setNewNotificationCount(getUnreadNotificationCount(notifications));
    }, [notifications, initialLoadDone, lastNotificationId, isCashier]);

    useEffect(() => {
        AsyncStorage.multiGet(['name', 'branch_name']).then(pairs => {
            const map = Object.fromEntries(pairs);
            setName(map.name || '');
            setBranch(map.branch_name || 'No branch');
        }).catch(error => {
            console.error('❌ POSDashboard multiGet Error:', error);
        });
        AsyncStorage.getItem('userType').then(t => {
            const userType = Number(t);
            setIsCashier(userType === 8);
            setIsSecretary(userType === 9);
        }).catch(error => {
            console.error('❌ POSDashboard userType Error:', error);
        });
    }, []);

    const initials =
        (name || 'U')
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map(part => part[0])
            .join('')
            .toUpperCase() || 'U';

    return (
        <View style={styles.root}>
            <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
            <TabsProvider defaultIndex={0}>
                <DashboardHeader
                    branch={branch}
                    initials={initials}
                    isCashier={isCashier}
                    isSecretary={isSecretary}
                    notifications={notifications}
                    newNotificationCount={newNotificationCount}
                    setNotificationOpen={setNotificationOpen}
                    markVisibleNotificationsRead={markVisibleNotificationsRead}
                    setLastNotificationId={setLastNotificationId}
                />
                <View style={styles.contentShell}>
                    <TabContent
                        navigation={navigation}
                        isCashier={isCashier}
                        isSecretary={isSecretary}
                        refreshKey={stockRefreshKey}
                        onStockChanged={() =>
                            setStockRefreshKey(previous => previous + 1)
                        }
                    />
                </View>
                <BottomTabBar
                    isCashier={isCashier}
                    isSecretary={isSecretary}
                />
            </TabsProvider>

            <Modal visible={notificationOpen} animationType="slide" transparent>
                <View style={styles.notificationModalBackdrop}>
                    <View style={styles.notificationModalBox}>
                        <View style={styles.notificationModalHeader}>
                            <TextComponent style={styles.notificationModalTitle}>
                                Notifications
                            </TextComponent>
                            <TouchableOpacity
                                onPress={() => {
                                    setNotificationOpen(false);
                                }}>
                                <MaterialCommunityIcons
                                    name="close"
                                    size={22}
                                    color="#0f172a"
                                />
                            </TouchableOpacity>
                        </View>
                        {notificationsLoading ? (
                            <View style={styles.notificationEmpty}>
                                <TextComponent style={styles.notificationEmptyText}>
                                    Loading notifications...
                                </TextComponent>
                            </View>
                        ) : notifications.length === 0 ? (
                            <View style={styles.notificationEmpty}>
                                <TextComponent style={styles.notificationEmptyText}>
                                    No notifications yet.
                                </TextComponent>
                            </View>
                        ) : (
                            <FlatList
                                data={notifications}
                                keyExtractor={(item, index) => item.id?.toString() || index.toString()}
                                renderItem={({item}) => (
                                    <View style={styles.notificationItem}>
                                        <TextComponent style={styles.notificationItemTitle}>
                                            {item.title || 'Notification'}
                                        </TextComponent>
                                        <TextComponent style={styles.notificationItemMessage}>
                                            {item.message || item.body || item.description || 'You have a new notification.'}
                                        </TextComponent>
                                        {item.created_at && (
                                            <TextComponent style={styles.notificationItemTime}>
                                                {new Date(item.created_at).toLocaleString()}
                                            </TextComponent>
                                        )}
                                    </View>
                                )}
                                contentContainerStyle={styles.notificationList}
                            />
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    root: {flex: 1, backgroundColor: '#ffffff'},
    header: {
        backgroundColor: '#ffffff',
        paddingTop: Platform.OS === 'ios' ? 48 : 14,
        paddingBottom: 10,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f5f9',
    },
    headerTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerTitle: {
        fontSize: 26,
        fontWeight: '800',
        color: '#0f172a',
        letterSpacing: -0.5,
    },
    branchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 3,
        gap: 4,
    },
    branchText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#0f172a',
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    notifButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#f8fafc',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#e2e8f0',
    },
    avatarBadge: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#ccfbf1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarText: {
        color: '#0f766e',
        fontWeight: '800',
        fontSize: 14,
    },
    notifBadge: {
        position: 'absolute',
        top: -6,
        right: -6,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: '#ef4444',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
    },
    notifBadgeText: {
        color: '#fff',
        fontSize: 10,
        fontWeight: '800',
    },
    contentShell: {flex: 1},
    tabContent: {flex: 1},
    tabBarWrap: {
        backgroundColor: '#ffffff',
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
        paddingBottom: Platform.OS === 'ios' ? 22 : 6,
        paddingTop: 6,
    },
    tabBarContent: {
        flexGrow: 1,
        paddingHorizontal: 4,
    },
    tabBar: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        minWidth: '100%',
        backgroundColor: '#ffffff',
    },
    tabItem: {
        width: 82,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 2,
    },
    activeTabIconPill: {
        backgroundColor: '#ccfbf1',
        paddingHorizontal: 16,
        paddingVertical: 4,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    inactiveTabIcon: {
        paddingHorizontal: 16,
        paddingVertical: 4,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tabText: {
        fontSize: 11,
        color: '#64748b',
        marginTop: 3,
        fontWeight: '500',
        textAlign: 'center',
    },
    tabTextActive: {
        color: '#0f766e',
        fontWeight: '700',
    },
    notificationModalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        justifyContent: 'flex-end',
    },
    notificationModalBox: {
        backgroundColor: '#ffffff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 18,
        maxHeight: '75%',
    },
    notificationModalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    notificationModalTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#0f172a',
    },
    notificationList: {
        paddingBottom: 16,
    },
    notificationItem: {
        marginBottom: 12,
        padding: 14,
        borderRadius: 18,
        backgroundColor: '#f8fafc',
    },
    notificationItemTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: '#0f172a',
    },
    notificationItemMessage: {
        fontSize: 13,
        color: '#475569',
        marginTop: 6,
        lineHeight: 18,
    },
    notificationItemTime: {
        fontSize: 11,
        color: '#94a3b8',
        marginTop: 8,
    },
    notificationEmpty: {
        paddingVertical: 40,
        alignItems: 'center',
    },
    notificationEmptyText: {
        color: '#64748b',
        fontSize: 14,
    },
    settingsContent: {flexGrow: 1, padding: 18},
    settingsCard: {
        borderRadius: 24,
        backgroundColor: '#ffffff',
        padding: 20,
        shadowColor: '#0f172a',
        shadowOpacity: 0.08,
        shadowRadius: 16,
        shadowOffset: {width: 0, height: 10},
        elevation: 2,
    },
    settingsTitle: {fontSize: 18, fontWeight: '800', color: '#0f172a'},
    settingsText: {
        fontSize: 13,
        color: '#64748b',
        marginTop: 8,
        lineHeight: 20,
    },
    switchBtn: {marginTop: 18},
    gradientButton: {
        borderRadius: 16,
        paddingVertical: 13,
        alignItems: 'center',
    },
    switchText: {color: '#ffffff', fontWeight: '700', fontSize: 14},
    logoutBtn: {
        marginTop: 12,
        backgroundColor: '#f8fafc',
        borderWidth: 1,
        borderColor: '#e2e8f0',
        borderRadius: 16,
        paddingVertical: 13,
        alignItems: 'center',
    },
    logoutText: {color: '#dc2626', fontWeight: '700', fontSize: 14},
});

export default POSDashboard;
