import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../hooks/useTheme';
import { Button } from './Button';
import { FieldMessage } from './FieldMessage';
import { SectionHeader } from './SectionHeader';

interface TicketPhotoFieldProps {
  /** The picture to preview; null while there's none, or while it can't be shown. */
  uri: string | null;
  /** Will the saved ticket have a photo? */
  hasPhoto: boolean;
  loading: boolean;
  error: string | null;
  onChoose: () => void;
  /** Left out where there's no camera (the web). */
  onTake?: () => void;
  onRemove: () => void;
}

/** The form's photo box: preview, then choose, take, or remove. Changes apply when the ticket is saved. */
export function TicketPhotoField({ uri, hasPhoto, loading, error, onChoose, onTake, onRemove }: TicketPhotoFieldProps) {
  const { colors, spacing, radii } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <SectionHeader title="Photo (optional)" />
      {loading ? (
        <ActivityIndicator color={colors.accent} accessibilityLabel="Getting the photo" />
      ) : uri ? (
        <Image
          source={{ uri }}
          resizeMode="contain"
          accessibilityLabel="Preview of the ticket photo"
          style={[styles.preview, { backgroundColor: colors.photoBackdrop, borderRadius: radii.lg }]}
        />
      ) : null}
      <Button
        label={hasPhoto ? 'Choose a Different Photo' : 'Choose Photo'}
        icon="images-outline"
        variant="tinted"
        onPress={onChoose}
        disabled={loading}
      />
      {onTake ? (
        <Button label="Take Photo" icon="camera-outline" variant="tinted" onPress={onTake} disabled={loading} />
      ) : null}
      {hasPhoto ? <Button label="Remove Photo" variant="destructive" onPress={onRemove} disabled={loading} /> : null}
      <FieldMessage error={error} helper="A boarding pass or QR code. Everyone on the trip can see it." />
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', height: 200 },
});
