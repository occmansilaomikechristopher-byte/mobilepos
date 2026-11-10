import React, {useState, useEffect} from 'react';
import {ProgressBar} from 'react-native-paper';
import LinearGradient from 'react-native-linear-gradient';
import {
    Image,
    ImageBackground,
    View,
    StyleSheet,
    StatusBar,
    Platform,
    Alert,
    TouchableOpacity,
    ScrollView,
    Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {initDatabase} from '../utils/databaseService';
import {HomeScreenNavigationProp} from '../AppNavigator';
import {TextComponent} from '../components';
import {VERSIONS} from '../utils/constant';
import {check, PERMISSIONS, RESULTS} from 'react-native-permissions';
import {useFocusEffect} from '@react-navigation/native';

interface HomeScreenProps {
    navigation: HomeScreenNavigationProp;
}

const {height: screenHeight} = Dimensions.get('window');

// Role-based landing: 8 = Cashier → POS, 9 = Secretary → portal chooser, 10 = Owner → Owner Dashboard, else → Dashboard
const landingForRole = (userType: string | number) => {
    const r = Number(userType);
    if (r === 8) {
        return 'POSDashboard';
    }
    if (r === 9) {
        return 'PortalScreen';
    }
    if (r === 10) {
        return 'OwnerDashboard';
    }
    return 'Dashboard';
};

const MainScreen: React.FC<HomeScreenProps> = ({navigation}) => {
    const [progress, setProgress] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(true);
    const [permissionCheckComplete, setPermissionCheckComplete] =
        useState<boolean>(false);

    const isAndroid13OrHigher =
        Platform.OS === 'android' && Platform.Version >= 33;

    useFocusEffect(
        React.useCallback(() => {
            checkPermissions();
        }, []),
    );

    useEffect(() => {
        const initializeApp = async () => {
            try {
                await initDatabase();
            } catch (error) {
                console.error('Error during initialization:', error);
            }
        };

        initializeApp();

        const interval: any = setInterval(() => {
            setProgress(prev => {
                const nextProgress = prev + 0.01;
                if (nextProgress >= 1) {
                    clearInterval(interval);
                }
                return nextProgress > 1 ? 1 : nextProgress;
            });
        }, 30);

        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (progress >= 1 && permissionCheckComplete) {
            onProgressComplete();
        }
    }, [progress, permissionCheckComplete]);

    const checkPermissions = async () => {
        try {
            // Check audio permission
            const audioResult = await check(PERMISSIONS.ANDROID.RECORD_AUDIO);

            // Check storage permissions based on Android version
            let readStorageResult, writeStorageResult;
            let readImagesResult, readVideoResult, readAudioResult;

            if (isAndroid13OrHigher) {
                // Android 13+ permissions
                readImagesResult = await check(
                    PERMISSIONS.ANDROID.READ_MEDIA_IMAGES,
                );
                readVideoResult = await check(
                    PERMISSIONS.ANDROID.READ_MEDIA_VIDEO,
                );
                readAudioResult = await check(
                    PERMISSIONS.ANDROID.READ_MEDIA_AUDIO,
                );
                // Legacy storage permissions are not used in Android 13+
                readStorageResult = RESULTS.UNAVAILABLE;
                writeStorageResult = RESULTS.UNAVAILABLE;
            } else {
                // Android 12 and below
                readStorageResult = await check(
                    PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE,
                );
                writeStorageResult = await check(
                    PERMISSIONS.ANDROID.WRITE_EXTERNAL_STORAGE,
                );
                readImagesResult = RESULTS.UNAVAILABLE;
                readVideoResult = RESULTS.UNAVAILABLE;
                readAudioResult = RESULTS.UNAVAILABLE;
            }

            // Get user type
            const userType = String(
                (await AsyncStorage.getItem('userType')) || '',
            );

            // Check if all required permissions are granted based on Android version
            let allPermissionsGranted = audioResult === RESULTS.GRANTED;

            if (isAndroid13OrHigher) {
                allPermissionsGranted =
                    allPermissionsGranted &&
                    readImagesResult === RESULTS.GRANTED &&
                    readVideoResult === RESULTS.GRANTED &&
                    readAudioResult === RESULTS.GRANTED;
            } else {
                allPermissionsGranted =
                    allPermissionsGranted &&
                    readStorageResult === RESULTS.GRANTED &&
                    writeStorageResult === RESULTS.GRANTED;
            }

            setPermissionCheckComplete(true);

            if (!allPermissionsGranted) {
                const missingPermissions = [];

                if (audioResult !== RESULTS.GRANTED) {
                    missingPermissions.push('Microphone');
                }

                if (isAndroid13OrHigher) {
                    if (readImagesResult !== RESULTS.GRANTED) {
                        missingPermissions.push('Read Images');
                    }
                    if (readVideoResult !== RESULTS.GRANTED) {
                        missingPermissions.push('Read Videos');
                    }
                    if (readAudioResult !== RESULTS.GRANTED) {
                        missingPermissions.push('Read Audio');
                    }
                } else {
                    if (readStorageResult !== RESULTS.GRANTED) {
                        missingPermissions.push('Read Storage');
                    }
                    if (writeStorageResult !== RESULTS.GRANTED) {
                        missingPermissions.push('Write Storage');
                    }
                }

                Alert.alert(
                    'Permissions Required',
                    `The following permissions are required:\n\n${missingPermissions
                        .map(p => `• ${p}`)
                        .join(
                            '\n',
                        )}\n\nPlease grant these permissions to continue.`,
                    [
                        {
                            text: 'OK',
                            onPress: () =>
                                navigation.navigate('PermissionPage'),
                        },
                    ],
                );
                return;
            }

            // All permissions granted, check user login status
            if (userType && userType !== 'null' && userType !== '') {
                navigation.navigate(landingForRole(userType));
            } else {
                setLoading(false);
            }
        } catch (error) {
            console.error('Error checking permissions:', error);
            setPermissionCheckComplete(true);
            setLoading(false);
        }
    };

    const onProgressComplete = async () => {
        try {
            const userType = String(await AsyncStorage.getItem('userType'));

            if (userType && userType !== 'null') {
                navigation.navigate(landingForRole(userType));
            } else {
                setLoading(false);
                setProgress(0);
            }
        } catch (error) {
            console.error('Error in onProgressComplete:', error);
            setLoading(false);
        }
    };

    const handleLoginPress = () => {
        navigation.navigate('Login');
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <StatusBar
                    barStyle="light-content"
                    backgroundColor="#005953"
                />
                <LinearGradient
                    colors={['#005953', '#0f766e', '#14b8a6']}
                    start={{x: 0, y: 0}}
                    end={{x: 0, y: 1}}
                    style={styles.loadingHeader}>
                    <View style={styles.loadingLogoWrapper}>
                        <Image
                            style={styles.loadingLogo}
                            source={require('../assets/images/logo.jpg')}
                        />
                    </View>
                    <TextComponent style={styles.loadingBrand}>
                        GV Glass App
                    </TextComponent>
                    <TextComponent style={styles.loadingText}>
                        Progress: {Math.round(progress * 100)}%
                    </TextComponent>
                    <ProgressBar
                        progress={progress}
                        color={'#34d399'}
                        style={styles.progressBar}
                    />
                </LinearGradient>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <StatusBar
                barStyle="dark-content"
                backgroundColor="transparent"
                translucent={true}
            />
            <ImageBackground
                source={require('../assets/images/welcome_bg_clean.png')}
                style={styles.bgImage}
                resizeMode="cover">
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    bounces={false}>
                    {/* Header spacer to leave room for the top luxury villa + logo artwork */}
                    <View style={styles.headerSpacer} />

                    {/* Content Section */}
                    <View style={styles.contentSection}>
                        <TextComponent style={styles.welcomeText}>
                            Welcome to
                        </TextComponent>
                        <TextComponent style={styles.brandTitle}>
                            GV Glass App
                        </TextComponent>
                        <View style={styles.goldLine} />

                        <TextComponent style={styles.subText}>
                            Your trusted partner for premium aluminum and glass solutions.
                        </TextComponent>

                        {/* Feature Cards Row */}
                        <View style={styles.cardsRow}>
                            <View style={styles.card}>
                                <Image
                                    source={require('../assets/images/icon_aluminum.png')}
                                    style={styles.cardIcon}
                                    resizeMode="contain"
                                />
                                <TextComponent style={styles.cardTitle}>
                                    Aluminum Works
                                </TextComponent>
                                <TextComponent style={styles.cardSub}>
                                    Custom fabrication
                                </TextComponent>
                            </View>

                            <View style={styles.card}>
                                <Image
                                    source={require('../assets/images/icon_glass.png')}
                                    style={styles.cardIcon}
                                    resizeMode="contain"
                                />
                                <TextComponent style={styles.cardTitle}>
                                    Glass Works
                                </TextComponent>
                                <TextComponent style={styles.cardSub}>
                                    Premium glass solutions
                                </TextComponent>
                            </View>
                        </View>

                        {/* Trust / Get Started Strip */}
                        <View style={styles.trustStrip}>
                            <View style={styles.shieldWrap}>
                                <MaterialCommunityIcons
                                    name="shield-check"
                                    size={24}
                                    color="#0f766e"
                                />
                            </View>
                            <View style={styles.trustDivider} />
                            <View style={{flex: 1}}>
                                <TextComponent style={styles.trustTitle}>
                                    Get started with us
                                </TextComponent>
                                <TextComponent style={styles.trustSub}>
                                    Access your account to manage your business transactions.
                                </TextComponent>
                            </View>
                        </View>

                        {/* Action Button: Login to Continue */}
                        <TouchableOpacity
                            style={styles.loginBtn}
                            onPress={handleLoginPress}
                            activeOpacity={0.85}>
                            <TextComponent style={styles.loginBtnText}>
                                Login to Continue
                            </TextComponent>
                            <MaterialCommunityIcons
                                name="arrow-right"
                                size={20}
                                color="#ffffff"
                                style={styles.arrowIcon}
                            />
                        </TouchableOpacity>

                        {/* Version */}
                        <View style={styles.versionWrap}>
                            <View style={styles.versionLine} />
                            <TextComponent style={styles.versionText}>
                                {VERSIONS}
                            </TextComponent>
                            <View style={styles.versionLine} />
                        </View>

                        {/* Bottom clearance for wave artwork & Android navigation */}
                        <View style={styles.bottomSpacer} />
                    </View>
                </ScrollView>
            </ImageBackground>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f6f7f9',
    },
    bgImage: {
        flex: 1,
        width: '100%',
        height: '100%',
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'space-between',
    },
    headerSpacer: {
        height: Math.max(250, screenHeight * 0.33),
    },
    contentSection: {
        paddingHorizontal: 22,
        paddingTop: 4,
    },
    welcomeText: {
        fontSize: 24,
        fontWeight: '800',
        color: '#0f172a',
        letterSpacing: 0.2,
    },
    brandTitle: {
        fontSize: 28,
        fontWeight: '900',
        color: '#0f766e',
        marginTop: 2,
        letterSpacing: 0.3,
    },
    goldLine: {
        width: 44,
        height: 3.5,
        backgroundColor: '#d97706',
        borderRadius: 2,
        marginTop: 6,
        marginBottom: 8,
    },
    subText: {
        fontSize: 13.5,
        color: '#475569',
        lineHeight: 19,
        fontWeight: '500',
    },
    cardsRow: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 14,
    },
    card: {
        flex: 1,
        backgroundColor: '#ffffff',
        borderRadius: 18,
        paddingVertical: 12,
        paddingHorizontal: 8,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#d1fae5',
        shadowColor: '#0f172a',
        shadowOpacity: 0.05,
        shadowRadius: 8,
        shadowOffset: {width: 0, height: 3},
        elevation: 2,
    },
    cardIcon: {
        width: 50,
        height: 42,
        marginBottom: 6,
    },
    cardTitle: {
        fontSize: 13,
        fontWeight: '800',
        color: '#0f172a',
        textAlign: 'center',
    },
    cardSub: {
        fontSize: 11,
        fontWeight: '600',
        color: '#0f766e',
        textAlign: 'center',
        marginTop: 2,
    },
    trustStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 14,
        paddingHorizontal: 2,
    },
    shieldWrap: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#f0fdfa',
        borderWidth: 1.5,
        borderColor: '#0f766e',
        alignItems: 'center',
        justifyContent: 'center',
    },
    trustDivider: {
        width: 1.5,
        height: 28,
        backgroundColor: '#0f766e',
        opacity: 0.45,
        marginHorizontal: 12,
    },
    trustTitle: {
        fontSize: 13.5,
        fontWeight: '800',
        color: '#0f172a',
    },
    trustSub: {
        fontSize: 11.5,
        color: '#475569',
        lineHeight: 15,
        marginTop: 1,
    },
    loginBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#005953',
        height: 52,
        borderRadius: 26,
        marginTop: 18,
        shadowColor: '#005953',
        shadowOpacity: 0.3,
        shadowRadius: 10,
        shadowOffset: {width: 0, height: 5},
        elevation: 4,
    },
    loginBtnText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: 0.3,
    },
    arrowIcon: {
        marginLeft: 8,
    },
    versionWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 12,
        marginBottom: 6,
    },
    versionLine: {
        width: 32,
        height: 1,
        backgroundColor: '#cbd5e1',
    },
    versionText: {
        fontSize: 11.5,
        color: '#64748b',
        fontWeight: '600',
        marginHorizontal: 8,
    },
    bottomSpacer: {
        height: 38,
    },

    // Loading State Styles
    loadingContainer: {
        flex: 1,
    },
    loadingHeader: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingLogoWrapper: {
        backgroundColor: '#ffffff',
        height: 140,
        width: 140,
        borderRadius: 70,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000000',
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 6,
    },
    loadingLogo: {
        width: 80,
        height: 80,
    },
    loadingBrand: {
        fontSize: 20,
        fontWeight: '800',
        color: '#ffffff',
        marginTop: 16,
        letterSpacing: 0.5,
    },
    loadingText: {
        fontSize: 12,
        marginTop: 10,
        marginBottom: 10,
        color: '#e2e8f0',
        fontWeight: '600',
    },
    progressBar: {
        width: 200,
        height: 6,
        borderRadius: 3,
        zIndex: 999,
    },
});

export default MainScreen;
