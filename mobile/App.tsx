import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { useFonts } from 'expo-font';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { DMSans_300Light, DMSans_400Regular, DMSans_500Medium } from '@expo-google-fonts/dm-sans';

import { colors } from './src/theme';
import { useStore } from './src/store';
import { Toast, LoadingOverlay } from './src/ui';
import { LandingScreen } from './src/screens/LandingScreen';
import { WaitingScreen } from './src/screens/WaitingScreen';
import { SwipeScreen } from './src/screens/SwipeScreen';
import { DoneWaitScreen } from './src/screens/DoneWaitScreen';
import { MatchScreen } from './src/screens/MatchScreen';
import { RankScreen } from './src/screens/RankScreen';
import { RankWaitScreen } from './src/screens/RankWaitScreen';
import { WinnerScreen } from './src/screens/WinnerScreen';
import { HandoffScreen } from './src/screens/HandoffScreen';

function CurrentScreen() {
  const screen = useStore((s) => s.screen);
  switch (screen) {
    case 'waiting':
      return <WaitingScreen />;
    case 'swipe':
      return <SwipeScreen />;
    case 'doneWait':
      return <DoneWaitScreen />;
    case 'match':
      return <MatchScreen />;
    case 'rank':
      return <RankScreen />;
    case 'rankWait':
      return <RankWaitScreen />;
    case 'winner':
      return <WinnerScreen />;
    case 'handoff':
      return <HandoffScreen />;
    default:
      return <LandingScreen />;
  }
}

export default function App() {
  const [fontsLoaded] = useFonts({
    BebasNeue_400Regular,
    DMSans_300Light,
    DMSans_400Regular,
    DMSans_500Medium,
  });

  const initAuth = useStore((s) => s.initAuth);
  const applyRoomLink = useStore((s) => s.applyRoomLink);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Deep-link room invites: moviematch://...?room=CODE  or  https://.../?room=CODE
  useEffect(() => {
    const handle = (url: string | null) => {
      if (!url) return;
      try {
        const { queryParams } = Linking.parse(url);
        const room = queryParams?.room;
        if (typeof room === 'string') applyRoomLink(room);
      } catch {}
    };
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, [applyRoomLink]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {fontsLoaded ? (
            <>
              <CurrentScreen />
              <Toast />
              <LoadingOverlay />
            </>
          ) : null}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
