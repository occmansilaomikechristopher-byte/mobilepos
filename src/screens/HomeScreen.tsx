import React from 'react';
import {View, Text} from 'react-native';
import {useTheme} from 'react-native-paper';
import {HomeScreenNavigationProp} from '../AppNavigator';
import {getTextColor} from '../utils/utilityFunctions';

interface HomeScreenProps {
    navigation: HomeScreenNavigationProp;
}

const HomeScreen: React.FC<HomeScreenProps> = ({navigation}) => {
    const theme = useTheme();
    const textColor = getTextColor(theme.dark);

    const handleNavigateToDetails = () => {
        navigation.navigate('Details', {itemId: 123});
    };

    return (
        <View
            style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: theme.colors.background,
                width: '100%',
            }}
        >
            <Text style={{color: textColor, fontSize: 24, fontWeight: '600'}}>
                Home
            </Text>
            <Text style={{color: textColor, marginTop: 8}} onPress={handleNavigateToDetails}>
                View details
            </Text>
        </View>
    );
};

export default HomeScreen;
