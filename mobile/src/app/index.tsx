import { toIsoDate } from "@web/lib/dates";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Screen } from "../components/Screen";
import { SyncBanner } from "../components/SyncBanner";
import { ErrorMessage, Loading, Progress, SeaChip, Title, styles } from "../components/ui";
import {
  fetchDay,
  fetchDeparture,
  isSimulatedNoSignal,
  setSimulatedNoSignal,
} from "../data/client";
import { useWebTitle } from "../lib/useWebTitle";
import { useCheckIns } from "../sync/CheckInProvider";
import { colors, space } from "../theme";

// Iceland keeps UTC all year, so the UTC date is the guide's date.
const dayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export default function TodayScreen() {
  useWebTitle("Today | Excursions Guide");
  const [date] = useState(() => toIsoDate(new Date()));
  const day = useQuery({ queryKey: ["guide", "day", date], queryFn: () => fetchDay(date) });

  // Load every guest list of the day while there is signal, so each one still opens on the
  // pier without it.
  const queryClient = useQueryClient();
  const departures = day.data?.departures;
  useEffect(() => {
    for (const d of departures ?? []) {
      void queryClient.prefetchQuery({
        queryKey: ["guide", "departure", d.slug, date],
        queryFn: () => fetchDeparture(d.slug, date),
      });
    }
  }, [departures, date, queryClient]);

  return (
    <Screen>
      <SyncBanner />
      <Title subtitle={`${dayFormat.format(new Date(`${date}T00:00:00Z`))} · Iceland Excursions`}>
        Today
      </Title>

      {day.isPending ? (
        <Loading />
      ) : !day.data ? (
        <ErrorMessage
          message={day.error?.message ?? "Something went wrong."}
          onRetry={() => void day.refetch()}
        />
      ) : day.data.departures.length === 0 ? (
        <Text style={styles.body}>No tours have bookings today.</Text>
      ) : (
        <View style={{ gap: space.md }}>
          {day.data.departures.map((d) => {
            const progress = `${d.checkedInGuests} of ${d.guests} on board`;
            return (
              <Pressable
                key={d.slug}
                accessibilityRole="button"
                accessibilityLabel={`${d.title}, ${d.guests} guests in ${d.bookings} bookings, ${progress}${d.seaStatus ? `, sea ${d.seaStatus}` : ""}. Open the guest list`}
                onPress={() =>
                  router.push({ pathname: "/departure", params: { slug: d.slug, date } })
                }
                style={[styles.card, { gap: space.sm }]}
              >
                <View
                  style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm }}
                >
                  <Text style={{ color: colors.ink, fontSize: 17, fontWeight: "700", flex: 1 }}>
                    {d.title}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 18 }} accessibilityElementsHidden>
                    ›
                  </Text>
                </View>
                <Text style={styles.small}>
                  {d.guests} guests · {d.bookings} bookings
                </Text>
                {d.seaStatus && (
                  <SeaChip status={d.seaStatus} waveHeightM={day.data.sea.waveHeightM} />
                )}
                <Text style={{ color: colors.fg, fontSize: 14, fontWeight: "600" }}>
                  {progress}
                </Text>
                <Progress done={d.checkedInGuests} total={d.guests} label={progress} />
              </Pressable>
            );
          })}
        </View>
      )}

      <NoSignalSwitch />
    </Screen>
  );
}

/** The demo has no real dead zone, so this switch makes one, to show check-ins kept offline. */
function NoSignalSwitch() {
  const [on, setOn] = useState(isSimulatedNoSignal);
  const { syncNow } = useCheckIns();
  return (
    <View
      style={{
        marginTop: space.xl,
        paddingTop: space.lg,
        borderTopWidth: 1,
        borderTopColor: colors.line,
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontWeight: "600" }}>Demo: simulate no signal</Text>
        <Text style={styles.small}>
          Check-ins stay on the phone and sync when you switch the signal back on.
        </Text>
      </View>
      <Switch
        accessibilityLabel="Simulate no signal"
        value={on}
        onValueChange={(value) => {
          setSimulatedNoSignal(value);
          setOn(value);
          if (!value) syncNow();
        }}
        trackColor={{ true: colors.ink, false: colors.line }}
      />
    </View>
  );
}
