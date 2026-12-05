import type { SeaStatus } from "@web/types/operator";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, space } from "../theme";

export function Title({ children, subtitle }: { children: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text accessibilityRole="header" style={styles.title}>
        {children}
      </Text>
      {subtitle !== undefined && <Text style={styles.muted}>{subtitle}</Text>}
    </View>
  );
}

const seaLabel: Record<SeaStatus, { symbol: string; word: string; colour: string }> = {
  go: { symbol: "●", word: "Go", colour: colors.go },
  caution: { symbol: "▲", word: "Caution", colour: colors.caution },
  "no-go": { symbol: "✕", word: "No-go", colour: colors.noGo },
};

/** The sea status always shows a symbol and a word, never colour alone. */
export function SeaChip({ status, waveHeightM }: { status: SeaStatus; waveHeightM: number }) {
  const s = seaLabel[status];
  return (
    <View style={[styles.chip, { borderColor: s.colour }]}>
      <Text style={{ color: s.colour, fontSize: 12 }} accessibilityElementsHidden>
        {s.symbol}
      </Text>
      <Text style={styles.chipText}>
        {s.word} · {waveHeightM.toFixed(1)} m waves
      </Text>
    </View>
  );
}

export function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const share = total === 0 ? 0 : Math.min(1, done / total);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: done }}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${share * 100}%` }]} />
      </View>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.ink} accessibilityLabel="Loading" />
    </View>
  );
}

export function ErrorMessage({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Text accessibilityRole="alert" style={[styles.body, { color: colors.dangerFg }]}>
        {message}
      </Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.secondaryButton}>
        <Text style={styles.secondaryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

export const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 30, fontWeight: "700" },
  muted: { color: colors.muted, fontSize: 14 },
  small: { color: colors.muted, fontSize: 13 },
  body: { color: colors.fg, fontSize: 15, lineHeight: 21 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.lg,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: colors.canvas,
  },
  chipText: { color: colors.fg, fontSize: 13 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.ink },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, gap: 12 },
  primaryButton: {
    minHeight: 48,
    minWidth: 120,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.accentFg, fontSize: 16, fontWeight: "700" },
  doneButton: {
    minHeight: 48,
    minWidth: 120,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  doneText: { color: colors.onInk, fontSize: 16, fontWeight: "700" },
  secondaryButton: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.link, fontSize: 15, fontWeight: "600" },
});
