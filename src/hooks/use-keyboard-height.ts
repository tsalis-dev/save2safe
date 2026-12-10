import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export interface KeyboardMetrics {
  keyboardHeight: number;
  isKeyboardVisible: boolean;
}

/**
 * Reliable cross-platform keyboard height tracker.
 * Works inside both regular screens AND transparent React Native <Modal> dialogs
 * on Android 15/16 edge-to-edge where KeyboardAvoidingView often fails.
 */
export function useKeyboardHeight(): KeyboardMetrics {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates?.height ?? 0;
      setKeyboardHeight(Math.max(0, h));
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    // Also handle frame changes on iOS/Android split keyboards
    const changeSub =
      Platform.OS === 'ios'
        ? Keyboard.addListener('keyboardWillChangeFrame', (e) => {
            const h = e.endCoordinates?.height ?? 0;
            if (h > 0) setKeyboardHeight(h);
          })
        : null;

    return () => {
      showSub.remove();
      hideSub.remove();
      changeSub?.remove();
    };
  }, []);

  return {
    keyboardHeight,
    isKeyboardVisible: keyboardHeight > 0,
  };
}
