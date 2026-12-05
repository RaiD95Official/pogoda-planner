import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import { ThemeProvider, useTheme } from './theme/ThemeContext';
import { AdminProvider } from './context/AdminContext';
import WeatherScreen from './screens/WeatherScreen';
import PlannerScreen from './screens/PlannerScreen';
import AdminScreen from './screens/AdminScreen';

const Tab = createBottomTabNavigator();

function Root() {
  const { isDark, colors } = useTheme();

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      primary: colors.primary,
      background: colors.bg,
      card: colors.card,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style="light" translucent />
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
          },
          tabBarIcon: ({ color, size }) => {
            let iconName = 'partly-sunny-outline';
            if (route.name === 'Planner') iconName = 'checkbox-outline';
            if (route.name === 'Admin') iconName = 'shield-checkmark-outline';
            return <Ionicons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen
          name="Pogoda"
          component={WeatherScreen}
          options={{ title: 'Pogoda', headerShown: false }}
        />
        <Tab.Screen
          name="Planner"
          component={PlannerScreen}
          options={{ title: 'Planner' }}
        />
        <Tab.Screen
          name="Admin"
          component={AdminScreen}
          options={{ title: 'Panel Admina' }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AdminProvider>
          <Root />
        </AdminProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}