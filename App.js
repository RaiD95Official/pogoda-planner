import React from 'react';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import { ThemeProvider, useTheme } from './theme/ThemeContext';
import WeatherScreen from './screens/WeatherScreen';
import PlannerScreen from './screens/PlannerScreen';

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
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '700',
            marginBottom: Platform.OS === 'android' ? 6 : 0,
          },
          tabBarStyle: {
            position: 'absolute',
            left: 20,
            right: 20,
            bottom: 18,
            height: 62,
            borderRadius: 31,
            backgroundColor: isDark ? 'rgba(22, 30, 26, 0.94)' : 'rgba(255, 255, 255, 0.95)',
            borderTopWidth: 0,
            borderWidth: 1,
            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
            elevation: 8,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.2,
            shadowRadius: 12,
          },
          tabBarIcon: ({ focused, color, size }) => {
            const iconName =
              route.name === 'Pogoda'
                ? focused
                  ? 'partly-sunny'
                  : 'partly-sunny-outline'
                : focused
                  ? 'calendar'
                  : 'calendar-outline';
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
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Root />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}