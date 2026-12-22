import type { ComponentProps } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Button as PaperButton } from 'react-native-paper';
import { useColors } from '../theme/useColors.ts';

type Variant = 'primary' | 'secondary' | 'text' | 'destructive' | 'destructiveText';

const MODE = { primary: 'contained', secondary: 'outlined', text: 'text', destructive: 'outlined', destructiveText: 'text' } as const;

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  /** A MaterialIcons glyph from the app's `ui/icons.ts`, drawn before the title. */
  icon?: ComponentProps<typeof MaterialIcons>['name'];
  compact?: boolean;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Shared button. MD3 has no destructive mode, so those variants are an outlined or text button retinted. */
export function Button({ title, onPress, variant = 'primary', icon, compact, disabled, loading, style, contentStyle, accessibilityLabel }: Props) {
  const c = useColors();
  const destructive = variant === 'destructive' || variant === 'destructiveText';
  return (
    <PaperButton
      mode={MODE[variant]}
      onPress={onPress}
      icon={icon}
      compact={compact}
      disabled={disabled || loading}
      loading={loading}
      textColor={destructive ? c.danger : undefined}
      accessibilityLabel={accessibilityLabel ?? title}
      style={[variant === 'destructive' && { borderColor: c.danger }, style]}
      contentStyle={contentStyle}
    >
      {title}
    </PaperButton>
  );
}
