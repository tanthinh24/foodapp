// app/admin/index.tsx
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { signOut } from "firebase/auth";
import { auth } from "../../services/firebase";

type ActionCardProps = {
  title: string;
  onPress: () => void;
};

function ActionCard({ title, onPress }: ActionCardProps) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <Text style={styles.cardTitle}>{title}</Text>
    </TouchableOpacity>
  );
}

// ---- FIX ALERT FOR WEB ----
function confirm(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (Platform.OS === "web") {
      resolve(window.confirm(message)); // native JS confirm
    } else {
      Alert.alert("Confirm", message, [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: "OK", onPress: () => resolve(true) },
      ]);
    }
  });
}

export default function AdminScreen() {
  const router = useRouter();
  const [logoutLoading, setLogoutLoading] = useState(false);

  async function handleLogout() {
    const result = await confirm("Do you want to log out?");
    if (!result) return;

    try {
      setLogoutLoading(true);
      await signOut(auth);

      // Router for both platforms
      router.push("/(auth)/login");
    } catch (e) {
      console.log("Logout error:", e);
    } finally {
      setLogoutLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={styles.headerRow}>
        <Text style={styles.appTitle}>Kebab Ngon</Text>

        <TouchableOpacity onPress={handleLogout} disabled={logoutLoading}>
          <Text style={styles.logoutText}>{logoutLoading ? "..." : "Logout"}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.subtitle}>Fast Order - Big Flavor - Kebab Ngon NOW!</Text>

      <View style={styles.grid}>
        <ActionCard title="Category" onPress={() => router.push("/admin/categories")} />
        <ActionCard title="Order" onPress={() => router.push("/admin/orders")} />
        <ActionCard title="Revenue" onPress={() => router.push("/admin/revenue")} />
        <ActionCard title="Account" onPress={() => router.push("/admin/users")} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "white" },

  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },

  appTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "black",
  },

  logoutText: {
    fontSize: 16,
    color: "#FF3B30",
    fontWeight: "600",
  },

  subtitle: {
    fontSize: 14,
    color: "gray",
    marginBottom: 16,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    columnGap: 12,
  },

  card: {
    width: "48%",
    height: 100,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "black",
  },
});
