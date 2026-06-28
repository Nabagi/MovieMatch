import React from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

export function ScreenScroll({
  children,
  center = true,
  contentStyle,
}: {
  children: React.ReactNode;
  center?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[
        {
          flexGrow: 1,
          paddingTop: insets.top + 36,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 24,
          alignItems: 'center',
          justifyContent: center ? 'center' : 'flex-start',
        },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={[{ width: '100%', maxWidth: 400 }, contentStyle]}>{children}</View>
    </ScrollView>
  );
}
