import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { StyleSheet } from 'react-native';

// Screens
import { HomeScreen } from '../screens/HomeScreen';
import { EquipmentSelectionScreen } from '../screens/EquipmentSelectionScreen';
import { CaptureScreen } from '../screens/CaptureScreen';
import { PhotoReviewScreen } from '../screens/PhotoReviewScreen';
import { FormScreen } from '../screens/FormScreen';
import { DraftsScreen } from '../screens/DraftsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { SyncScreen } from '../screens/SyncScreen';

export type RootStackParamList = {
  MainTabs: undefined;
  EquipmentSelection: undefined;
  Capture: {
    equipmentId: string;
    equipmentCategory: string;
    purposeCode: string;
    guidanceUrl?: string;
  };
  PhotoReview: {
    sessionId: string;
    photoUri: string;
    purposeCode: string;
  };
  Form: {
    sessionId: string;
    equipmentCategory: string;
  };
};

export type TabParamList = {
  Home: undefined;
  Drafts: undefined;
  Sync: undefined;
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: string;

          switch (route.name) {
            case 'Home':
              iconName = 'home';
              break;
            case 'Drafts':
              iconName = 'drafts';
              break;
            case 'Sync':
              iconName = 'sync';
              break;
            case 'Settings':
              iconName = 'settings';
              break;
            default:
              iconName = 'help';
          }

          return <Icon name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: '#6b7280',
        tabBarStyle: styles.tabBar,
        headerStyle: styles.header,
        headerTitleStyle: styles.headerTitle,
        headerTintColor: '#1f2937',
      })}
    >
      <Tab.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'Equipment Capture' }}
      />
      <Tab.Screen 
        name="Drafts" 
        component={DraftsScreen}
        options={{ title: 'Drafts' }}
      />
      <Tab.Screen 
        name="Sync" 
        component={SyncScreen}
        options={{ title: 'Sync' }}
      />
      <Tab.Screen 
        name="Settings" 
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: styles.header,
        headerTitleStyle: styles.headerTitle,
        headerTintColor: '#1f2937',
        headerBackTitleVisible: false,
      }}
    >
      <Stack.Screen
        name="MainTabs"
        component={TabNavigator}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EquipmentSelection"
        component={EquipmentSelectionScreen}
        options={{ title: 'Select Equipment Type' }}
      />
      <Stack.Screen
        name="Capture"
        component={CaptureScreen}
        options={{ title: 'Capture Photo' }}
      />
      <Stack.Screen
        name="PhotoReview"
        component={PhotoReviewScreen}
        options={{ title: 'Review Photo' }}
      />
      <Stack.Screen
        name="Form"
        component={FormScreen}
        options={{ title: 'Equipment Details' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#ffffff',
    borderTopColor: '#e5e7eb',
    borderTopWidth: 1,
    paddingBottom: 5,
    paddingTop: 5,
    height: 60,
  },
  header: {
    backgroundColor: '#ffffff',
    borderBottomColor: '#e5e7eb',
    borderBottomWidth: 1,
    shadowColor: 'transparent',
    elevation: 0,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1f2937',
  },
});