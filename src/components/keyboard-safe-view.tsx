import React, { useState } from 'react';
import { Dimensions, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';

interface KeyboardSafeViewProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reliable keyboard-avoiding container for full-screen forms on Android 7–17 (including
 * Android 15/16 edge-to-edge where `KeyboardAvoidingView` is often ignored) and iOS.
 */
export function KeyboardSafeView({ children, style }: KeyboardSafeViewProps) {
  const { keyboardHeight } = useKeyboardHeight();
  const screenHeight = Dimensions.get('screen').height;
  const [containerHeight, setContainerHeight] = useState(screenHeight);

  const osAlreadyResized =
    Platform.OS === 'android' &&
    keyboardHeight > 0 &&
    screenHeight - containerHeight >= keyboardHeight * 0.65;

  const extraPad = keyboardHeight > 0 && !osAlreadyResized ? keyboardHeight : 0;

  return (
    <View
      style={[{ flex: 1, paddingBottom: extraPad }, style]}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (h > 0) setContainerHeight(h);
      }}
    >
      {children}
    </View>
  );
}
