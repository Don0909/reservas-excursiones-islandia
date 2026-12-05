import { Pressable, Text, View } from "react-native";
import { useCheckIns } from "../sync/CheckInProvider";
import { colors, radius, space } from "../theme";
import { styles } from "./ui";

const plural = (n: number) => `${n} check-in${n === 1 ? "" : "s"}`;

/** Says what has not reached the server yet, and what the server refused. */
export function SyncBanner() {
  const { pending, offline, syncing, rejected, syncNow, dismissRejected } = useCheckIns();
  const waiting = Object.keys(pending).length;

  return (
    <View
      style={{ gap: space.sm, marginBottom: waiting > 0 || rejected.length > 0 ? space.md : 0 }}
    >
      {waiting > 0 && (
        <View
          accessibilityRole="alert"
          style={{
            backgroundColor: colors.warnBg,
            borderColor: colors.warnLine,
            borderWidth: 1,
            borderRadius: radius.sm,
            padding: space.md,
            flexDirection: "row",
            alignItems: "center",
            gap: space.sm,
          }}
        >
          <Text style={{ color: colors.warnFg, flex: 1, fontSize: 14 }}>
            {offline
              ? `Offline · ${plural(waiting)} will sync when the signal is back`
              : syncing
                ? `Syncing ${plural(waiting)}…`
                : `${plural(waiting)} waiting to sync`}
          </Text>
          {offline && (
            <Pressable accessibilityRole="button" onPress={syncNow} hitSlop={8}>
              <Text style={{ color: colors.warnFg, fontWeight: "700" }}>Retry</Text>
            </Pressable>
          )}
        </View>
      )}
      {rejected.length > 0 && (
        <View
          accessibilityRole="alert"
          style={{
            backgroundColor: colors.dangerBg,
            borderColor: colors.dangerLine,
            borderWidth: 1,
            borderRadius: radius.sm,
            padding: space.md,
            gap: space.xs,
          }}
        >
          {rejected.map((r) => (
            <Text key={r.referenceCode} style={{ color: colors.dangerFg, fontSize: 14 }}>
              {r.referenceCode}: {r.message}
            </Text>
          ))}
          <Pressable accessibilityRole="button" onPress={dismissRejected} hitSlop={8}>
            <Text style={[styles.small, { color: colors.dangerFg, fontWeight: "700" }]}>
              Dismiss
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
