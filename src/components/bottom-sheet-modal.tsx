import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { radius, spacing, type AppThemeColors } from '@/theme';
import { useAppTheme } from '@/theme-context';

interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Disable inner ScrollView if children manage their own scrollable area */
  scrollable?: boolean;
}

/**
 * Keyboard-safe, edge-to-edge-safe V3.3 bottom sheet modal.
 * Auto-detects whether Android resized the Modal window or kept it full-screen
 * (Android 15/16 edge-to-edge), lifting the sheet cleanly above the soft keyboard
 * without double padding or overlap on any Android/iOS device.
 */
export function BottomSheetModal({
  visible,
  onClose,
  children,
  scrollable = true,
}: BottomSheetModalProps) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { keyboardHeight } = useKeyboardHeight();
  const screenHeight = Dimensions.get('screen').height;
  const [containerHeight, setContainerHeight] = useState(screenHeight);

  // If the OS already shrunk the Modal container by roughly the keyboard height, don't double-pad
  const osAlreadyResized =
    Platform.OS === 'android' &&
    keyboardHeight > 0 &&
    screenHeight - containerHeight >= keyboardHeight * 0.65;

  const extraKeyboardPad =
    keyboardHeight > 0 && !osAlreadyResized ? keyboardHeight : 0;

  const sheetBottomPadding =
    keyboardHeight > 0 ? spacing.lg : Math.max(insets.bottom, spacing.md) + spacing.sm;

  const usableHeight = Math.max(
    220,
    containerHeight - insets.top - extraKeyboardPad - 44
  );

  const handleBackdropPress = () => {
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={handleBackdropPress}
    >
      <View
        style={[styles.root, { paddingBottom: extraKeyboardPad }]}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0) setContainerHeight(h);
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup panel"
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropPress}
        />

        <View
          style={[
            styles.sheet,
            {
              maxHeight: usableHeight,
              paddingBottom: sheetBottomPadding,
            },
          ]}
        >
          <View style={styles.handle} />
          {scrollable ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              bounces={false}
              contentContainerStyle={styles.scrollBody}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={styles.scrollBody}>{children}</View>
          )}
        </View>
      </View>
    </Modal>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.warmAlabaster,
      borderTopLeftRadius: radius.xxl,
      borderTopRightRadius: radius.xxl,
      paddingTop: spacing.md,
      paddingHorizontal: spacing.xl,
      overflow: 'hidden',
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: radius.full,
      backgroundColor: colors.divider,
      alignSelf: 'center',
      marginBottom: spacing.md,
    },
    scrollBody: {
      gap: spacing.md,
      paddingBottom: spacing.xs,
    },
  });
}
