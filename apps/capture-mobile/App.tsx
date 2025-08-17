import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar, StyleSheet } from 'react-native';
import { AppNavigator } from './src/navigation/AppNavigator';
import { useAppStore } from './src/stores/appStore';
import { DatabaseService } from './src/services/DatabaseService';
import { NetworkService } from './src/services/NetworkService';

function App(): React.JSX.Element {
  const { initializeApp, isInitialized } = useAppStore();

  useEffect(() => {
    const initialize = async () => {
      try {
        // Initialize database
        await DatabaseService.initialize();
        
        // Initialize network monitoring
        NetworkService.initialize();
        
        // Mark app as initialized
        initializeApp();
      } catch (error) {
        console.error('App initialization failed:', error);
      }
    };

    initialize();
  }, [initializeApp]);

  if (!isInitialized) {
    // Could show a splash screen here
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <StatusBar
          barStyle="dark-content"
          backgroundColor="#ffffff"
          translucent={false}
        />
        <NavigationContainer>
          <AppNavigator />
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default App;