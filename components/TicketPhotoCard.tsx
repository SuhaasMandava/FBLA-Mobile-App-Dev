import { useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { Button } from './Button';
import { InlineBanner } from './InlineBanner';

interface TicketPhotoCardProps {
  /** Spoken name of the picture, e.g. the ticket's title. */
  title: string;
  uri: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * A ticket's photo. Tapping it fills the screen on white, which is what a scanner at a
 * gate reads best, in light and dark mode alike.
 */
export function TicketPhotoCard({ title, uri, loading, error, onRetry }: TicketPhotoCardProps) {
  const { colors, spacing, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const [full, setFull] = useState(false);
  // The file arrived but couldn't be drawn (damaged, or a dead link).
  const [broken, setBroken] = useState<string | null>(null);

  if (loading) return <ActivityIndicator color={colors.accent} accessibilityLabel="Getting the ticket photo" />;
  if (!uri || broken === uri) {
    return (
      <InlineBanner
        tone="error"
        message={error ?? "Couldn't show this photo."}
        action={{
          label: 'Try Again',
          onPress: () => {
            setBroken(null);
            onRetry();
          },
        }}
      />
    );
  }

  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={`Photo of ${title}`}
        accessibilityHint="Shows it full screen"
        onPress={() => setFull(true)}
        style={[styles.frame, { backgroundColor: colors.photoBackdrop, borderRadius: radii.lg, padding: spacing.xs }]}
      >
        <Image source={{ uri }} resizeMode="contain" style={styles.thumbnail} onError={() => setBroken(uri)} />
      </Pressable>
      <Button label="Show Full Screen" icon="expand-outline" variant="tinted" onPress={() => setFull(true)} />
      <Modal visible={full} animationType="fade" onRequestClose={() => setFull(false)}>
        <View
          style={[
            styles.full,
            {
              backgroundColor: colors.photoBackdrop,
              paddingTop: insets.top + spacing.sm,
              paddingBottom: insets.bottom + spacing.sm,
              paddingHorizontal: spacing.sm,
              gap: spacing.sm,
            },
          ]}
        >
          <Image source={{ uri }} resizeMode="contain" accessibilityLabel={`Photo of ${title}`} style={styles.fullImage} />
          <Button label="Close" onPress={() => setFull(false)} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  thumbnail: { width: '100%', height: 240 },
  full: { flex: 1 },
  fullImage: { flex: 1, width: '100%' },
});
