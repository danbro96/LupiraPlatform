import { StyleSheet, View } from 'react-native';
import { Button as PaperButton, IconButton } from 'react-native-paper';
import { ICONS } from '../icons.ts';
import { useColors } from '../theme/useColors.ts';

/** The value button behind date and time fields: muted until a value is set, plus a clear affordance when `onClear` is given. */
export function PickerButton({ text, isSet, onPress, onClear }: {
  text: string; isSet: boolean; onPress: () => void; onClear?: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.pickerRow}>
      <PaperButton mode="outlined" style={styles.picker} textColor={isSet ? undefined : c.textMuted} onPress={onPress}>
        {text}
      </PaperButton>
      {isSet && onClear && <IconButton icon={ICONS.close} size={16} onPress={onClear} accessibilityLabel="Clear" />}
    </View>
  );
}

const styles = StyleSheet.create({
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  picker: { flexGrow: 1 },
});
