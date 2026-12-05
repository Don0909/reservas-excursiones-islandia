import { useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Screen } from "../components/Screen";
import { SyncBanner } from "../components/SyncBanner";
import { ErrorMessage, Loading, Progress, SeaChip, styles } from "../components/ui";
import { fetchDeparture, isNetworkError } from "../data/client";
import { useWebTitle } from "../lib/useWebTitle";
import { useCheckIns } from "../sync/CheckInProvider";
import { onBoard, withPending } from "../sync/queue";
import { colors, radius, space } from "../theme";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function DepartureScreen() {
  const { slug = "", date = "" } = useLocalSearchParams<{ slug?: string; date?: string }>();
  const detail = useQuery({
    queryKey: ["guide", "departure", slug, date],
    queryFn: () => fetchDeparture(slug, date),
    enabled: slug !== "" && date !== "",
  });
  const { pending, toggle } = useCheckIns();
  const [search, setSearch] = useState("");
  useWebTitle(`${detail.data?.departure.title ?? "Departure"} | Excursions Guide`);

  const bookings = useMemo(
    () => (detail.data ? withPending(detail.data.bookings, pending) : []),
    [detail.data, pending],
  );
  const needle = search.trim().toLowerCase();
  const shown = needle
    ? bookings.filter(
        (b) =>
          b.customerName.toLowerCase().includes(needle) ||
          b.referenceCode.toLowerCase().includes(needle),
      )
    : bookings;

  if (detail.isPending) return <Loading />;
  // A failed refresh keeps the list it already had: the guide goes on checking people in.
  if (!detail.data) {
    const message = isNetworkError(detail.error)
      ? "No signal, and this list has not been loaded yet. Open it once with signal and it stays on the phone."
      : (detail.error?.message ?? "Something went wrong.");
    return <ErrorMessage message={message} onRetry={() => void detail.refetch()} />;
  }

  const { departure, sea } = detail.data;
  const board = onBoard(bookings);
  const progress = `${board.guests} of ${departure.guests} on board`;

  return (
    <Screen edges={["bottom"]}>
      <Stack.Screen options={{ title: departure.title }} />
      <SyncBanner />

      <View style={[styles.card, { gap: space.sm, marginBottom: space.md }]}>
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={{ color: colors.ink, fontSize: 26, fontWeight: "700" }}
        >
          {progress}
        </Text>
        <Progress done={board.guests} total={departure.guests} label={progress} />
        <Text style={styles.small}>
          {plural(board.bookings, "booking")} of {departure.bookings} checked in
        </Text>
        {departure.seaStatus && (
          <SeaChip status={departure.seaStatus} waveHeightM={sea.waveHeightM} />
        )}
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Find a guest or code"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Find a guest or code"
        autoCapitalize="none"
        autoCorrect={false}
        style={{
          minHeight: 48,
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: radius.sm,
          paddingHorizontal: space.md,
          color: colors.ink,
          fontSize: 16,
          marginBottom: space.md,
        }}
      />

      {shown.length === 0 && <Text style={styles.body}>No guest matches “{search.trim()}”.</Text>}
      <View style={{ gap: space.sm }}>
        {shown.map((b) => {
          const done = b.checkedInAt !== null;
          return (
            <View
              key={b.referenceCode}
              style={[styles.card, { flexDirection: "row", alignItems: "center", gap: space.md }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>
                  {b.customerName}
                </Text>
                <Text style={styles.small}>
                  {b.referenceCode} · {plural(b.guests, "guest")}
                  {pending[b.referenceCode] ? " · not synced yet" : ""}
                </Text>
              </View>
              {done ? (
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <View
                    style={styles.doneButton}
                    accessible
                    accessibilityLabel={`${b.customerName} is on board`}
                  >
                    <Text style={styles.doneText}>✓ On board</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Undo the check-in of ${b.customerName}`}
                    onPress={() => toggle(b.referenceCode, false)}
                    hitSlop={10}
                  >
                    <Text style={[styles.small, { color: colors.link, fontWeight: "600" }]}>
                      Undo
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Check in ${b.customerName}, ${plural(b.guests, "guest")}`}
                  onPress={() => toggle(b.referenceCode, true)}
                  style={styles.primaryButton}
                >
                  <Text style={styles.primaryText}>Check in</Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
