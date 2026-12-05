import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CheckInProvider } from "../sync/CheckInProvider";
import { colors } from "../theme";

export default function RootLayout() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Lists stay in memory for the whole working day, so they open again without signal.
          queries: { retry: 1, networkMode: "always", staleTime: 30_000, gcTime: 12 * 60 * 60_000 },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <CheckInProvider>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.canvas },
              headerTintColor: colors.link,
              headerTitleStyle: { color: colors.ink },
              contentStyle: { backgroundColor: colors.canvas },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="departure" options={{ title: "Departure" }} />
          </Stack>
        </SafeAreaProvider>
      </CheckInProvider>
    </QueryClientProvider>
  );
}
