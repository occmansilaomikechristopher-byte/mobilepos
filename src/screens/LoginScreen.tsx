// @ts-nocheck
import React, {useState, useRef, useEffect} from 'react';
import {
    View,
    StyleSheet,
    Image,
    StatusBar,
    TextInput,
    TouchableOpacity,
    Text,
    ScrollView,
} from 'react-native';
import useGlobalStore from '../store/globalState';
import {HomeScreenNavigationProp} from '../AppNavigator';
import {playSound} from '../utils/helper';
import errorSound from '../assets/audio/error.wav';
import successSound from '../assets/audio/success.mp3';
import {loginValidationSchema} from '../utils/validationHelper';
import {Formik, FormikProps} from 'formik';
import {VERSIONS, PRIMARY_COLOR} from '../utils/constant';

interface FormValues {
    location: string;
}

interface HomeScreenProps {
    navigation: HomeScreenNavigationProp;
}

const LoginScreen: React.FC<HomeScreenProps> = ({navigation}) => {
    const formRef = useRef<FormikProps<FormValues>>(null);
    const {checkLogin, success, setSuccess, role, error} = useGlobalStore();

    const [showPassword, setShowPassword] = useState(false);

    useEffect(() => {
        if (error?.visible) {
            playSound(errorSound);
        }
    }, [error]);

    useEffect(() => {
        if (success?.visible && success.type === 'login-success') {
            playSound(successSound);
            setSuccess(false);
            if (formRef.current) {
                formRef.current.resetForm();
                // Role-based landing:
                //  8 = Cashier   -> POS portal directly
                //  9 = Secretary -> portal chooser (Timekeeper + POS)
                // 10 = Owner     -> Owner report dashboard
                //  others        -> ProfilePage (site selection)
                const r = Number(role);
                const target =
                    r === 8
                        ? 'POSDashboard'
                        : r === 9
                        ? 'PortalScreen'
                        : r === 10
                        ? 'OwnerDashboard'
                        : 'ProfilePage';
                navigation.reset({
                    index: 0,
                    routes: [{name: target}],
                });
            }
            setSuccess({visible: false, type: ''});
        }
    }, [success]);

    const submitForm = (form_values: any) => {
        checkLogin(form_values);
    };

    return (
        <View style={styles.container}>
            <StatusBar
                barStyle="light-content"
                backgroundColor={PRIMARY_COLOR}
            />

            {/* back button */}
            <TouchableOpacity
                onPress={() => navigation.pop()}
                style={styles.backBtn}>
                <Text style={styles.backText}>{'< Back'}</Text>
            </TouchableOpacity>

            {/* logo */}
            <View style={styles.header}>
                <View style={styles.logoWrapper}>
                    <Image
                        style={styles.logo}
                        source={require('../assets/images/logo.jpg')}
                    />
                </View>
            </View>

            {/* login box */}
            <View style={styles.box}>
                <Text style={styles.title}>Login To Continue</Text>

                <ScrollView keyboardShouldPersistTaps={'always'}>
                    <Formik
                        innerRef={formRef}
                        enableReinitialize={true}
                        validationSchema={loginValidationSchema}
                        initialValues={{username: '', password: ''}}
                        onSubmit={submitForm}>
                        {({
                            handleChange,
                            handleBlur,
                            handleSubmit,
                            values,
                            errors,
                        }) => (
                            <View>
                                {/* username */}
                                <Text style={styles.label}>Username</Text>
                                <TextInput
                                    placeholder="Username"
                                    placeholderTextColor="#999999"
                                    value={values.username}
                                    onChangeText={handleChange('username')}
                                    onBlur={handleBlur('username')}
                                    style={styles.input}
                                />
                                {errors.username ? (
                                    <Text style={styles.errorText}>
                                        {errors.username}
                                    </Text>
                                ) : null}

                                {/* password */}
                                <Text style={styles.label}>Password</Text>
                                <View style={styles.passwordRow}>
                                    <TextInput
                                        placeholder="Password"
                                        placeholderTextColor="#999999"
                                        value={values.password}
                                        onChangeText={handleChange('password')}
                                        onBlur={handleBlur('password')}
                                        secureTextEntry={!showPassword}
                                        style={styles.passwordInput}
                                    />
                                    <TouchableOpacity
                                        onPress={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        style={styles.showBtn}>
                                        <Text style={styles.showText}>
                                            {showPassword ? 'Hide' : 'Show'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                                {errors.password ? (
                                    <Text style={styles.errorText}>
                                        {errors.password}
                                    </Text>
                                ) : null}

                                {/* submit */}
                                <TouchableOpacity
                                    style={styles.submitBtn}
                                    onPress={() => handleSubmit()}>
                                    <Text style={styles.submitText}>
                                        Submit
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </Formik>
                </ScrollView>

                <Text style={styles.version}>{VERSIONS}</Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: '#005953',
    },
    backBtn: {
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
    },
    backText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700',
    },
    header: {
        alignItems: 'center',
        marginTop: 10,
    },
    logoWrapper: {
        backgroundColor: '#ffffff',
        height: 110,
        width: 110,
        borderRadius: 55,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000000',
        shadowOpacity: 0.2,
        shadowRadius: 10,
        elevation: 5,
    },
    logo: {
        width: 68,
        height: 68,
    },
    box: {
        borderRadius: 22,
        backgroundColor: '#ffffff',
        padding: 22,
        marginTop: 24,
        shadowColor: '#000000',
        shadowOpacity: 0.1,
        shadowRadius: 14,
        elevation: 4,
    },
    title: {
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 16,
        color: '#0f172a',
    },
    label: {
        fontSize: 13,
        fontWeight: '700',
        color: '#475569',
        marginBottom: 6,
        marginTop: 12,
    },
    input: {
        borderWidth: 1.5,
        borderColor: '#e2e8f0',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 11,
        backgroundColor: '#f8fafc',
        color: '#0f172a',
        fontSize: 15,
    },
    passwordRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#e2e8f0',
        borderRadius: 14,
        backgroundColor: '#f8fafc',
    },
    passwordInput: {
        flex: 1,
        paddingHorizontal: 14,
        paddingVertical: 11,
        color: '#0f172a',
        fontSize: 15,
    },
    showBtn: {
        paddingHorizontal: 14,
    },
    showText: {
        color: '#0f766e',
        fontWeight: '700',
        fontSize: 13,
    },
    errorText: {
        color: '#dc2626',
        fontSize: 12,
        marginTop: 4,
        fontWeight: '500',
    },
    submitBtn: {
        backgroundColor: '#005953',
        borderRadius: 24,
        paddingVertical: 14,
        alignItems: 'center',
        marginTop: 24,
        shadowColor: '#005953',
        shadowOpacity: 0.3,
        shadowRadius: 8,
        shadowOffset: {width: 0, height: 4},
        elevation: 4,
    },
    submitText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: 0.3,
    },
    version: {
        textAlign: 'center',
        marginTop: 18,
        color: '#94a3b8',
        fontSize: 12,
        fontWeight: '600',
    },
});

export default LoginScreen;
