import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text, TouchableOpacity, View} from 'react-native';
import {describe, expect, it, jest} from '@jest/globals';
import {useTabNavigation} from 'react-native-paper-tabs';
import {BottomTabBar} from '../src/screens/DashboardScreen';

jest.mock('react-native-paper-tabs', () => ({
    useTabIndex: jest.fn(() => 0),
    useTabNavigation: jest.fn(),
    TabsProvider: ({children}: {children: React.ReactNode}) => children,
}));

jest.mock('react-native-vector-icons/MaterialIcons', () =>
    require('react-native').Text,
);
jest.mock('../src/components/', () => ({
    TextComponent: require('react-native').Text,
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
    getItem: jest.fn(),
}));
jest.mock('../src/store/globalState', () => jest.fn());
jest.mock('../src/utils/databaseService', () => ({
    fetchMyEmployeeData: jest.fn(),
}));
jest.mock('../src/utils/helper', () => ({playSound: jest.fn()}));
jest.mock('../src/assets/audio/success.mp3', () => 'successSound');
jest.mock('../src/utils/permissionsHelper', () => ({
    requestCameraPermission: jest.fn(),
}));
jest.mock('../src/screens/HomeTabContent', () => () => null);
jest.mock('../src/screens/NewOrderTab', () => () => null);
jest.mock('../src/screens/MyEmployeeTab', () => () => null);
jest.mock('../src/screens/DRTTab', () => () => null);
jest.mock('../src/screens/SettingsTab', () => () => null);

describe('Timekeeper dashboard bottom tabs', () => {
    it('keeps all five equal-width tabs in a compact bar', () => {
        const screen = renderer.create(<BottomTabBar />);
        const bar = screen.root.findByType(View);
        const tabs = screen.root.findAllByType(TouchableOpacity);
        const labels = screen.root
            .findAllByType(Text)
            .map(node => node.props.children)
            .filter(label => typeof label === 'string');

        expect(bar.props.style).toMatchObject({
            height: 64,
            flexGrow: 0,
            flexShrink: 0,
        });
        expect(tabs).toHaveLength(5);
        expect(tabs.every(tab => tab.props.style.flex === 1)).toBe(true);
        expect(labels).toEqual(['Home', 'DTR', 'Create', 'Team', 'Settings']);
    });

    it('navigates when a tab is pressed', () => {
        const goToTab = jest.fn();
        (useTabNavigation as jest.Mock).mockReturnValue(goToTab);
        const screen = renderer.create(<BottomTabBar />);
        const dtrTab = screen.root.findAllByType(TouchableOpacity)[1];

        act(() => dtrTab.props.onPress());

        expect(goToTab).toHaveBeenCalledWith(1);
    });
});
