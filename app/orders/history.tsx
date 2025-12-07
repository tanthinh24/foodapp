// app/orders/history.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { onValue, ref } from "firebase/database";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { Order } from "../../models/Order";
import { auth, db } from "../../services/firebase";

export default function OrderHistoryScreen() {
  const router = useRouter();
  const user = auth.currentUser;
  const userId = user?.uid ?? "";

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!userId) {
      Alert.alert("Error", "You are not logged in");
      setLoading(false);
      return;
    }

    const historyRef = ref(db, `users/${userId}/histories`);
    const unsub = onValue(
      historyRef,
      (snap) => {
        const list: Order[] = [];

        snap.forEach((child) => {
          const data = child.val();
          if (!data) return;

          const order: Order = {
            id: child.key || "",
            items: data.items || [],
            total: data.total ?? 0,
            tax: data.tax ?? 0,
            deliveryFee: data.deliveryFee ?? 0,
            status: data.status ?? "Wait Confirmed",
            userId: data.userId ?? userId,
            userName: data.userName ?? null,
            address: data.address ?? "",
            paymentMethod: data.paymentMethod ?? "Cash on Delivery",
            bankPaymentInfo: data.bankPaymentInfo ?? null,
            timestamp: data.timestamp ?? Date.now(), // BẮT BUỘC: thêm timestamp
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };

          list.push(order);
        });

        // Sắp xếp theo thời gian: mới nhất lên đầu
        list.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));

        setOrders(list);
        setLoading(false);
      },
      (error) => {
        console.error("Firebase error:", error);
        Alert.alert("Error", "Failed to load order history");
        setLoading(false);
      }
    );

    return () => unsub();
  }, [userId]);

  // Format timestamp thành ngày giờ đẹp
  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString("vi-VN") + " " + date.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order History</Text>
        <View style={{ width: 28 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#ff6b6b" />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No orders in history yet.</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 20 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => setSelectedOrder(item)}
              activeOpacity={0.8}
            >
              <View style={styles.cardRow}>
                {item.items[0]?.imagePath ? (
                  <Image
                    source={{ uri: item.items[0].imagePath }}
                    style={styles.cardImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.cardImage, styles.placeholderImage]} />
                )}

                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>
                    {item.items.length} item{item.items.length > 1 ? "s" : ""} • #{item.id.slice(-6)}
                  </Text>
                  <Text style={styles.cardDate}>
                    Ordered on: {formatDate(item.timestamp)}
                  </Text>
                  <Text style={styles.cardStatus}>Status: {item.status}</Text>
                  <Text style={styles.cardTotal}>
                    Total: ${(item.total + item.tax + item.deliveryFee).toFixed(2)}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      <HistoryDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        formatDate={formatDate}
      />
    </View>
  );
}

// Modal chi tiết đơn hàng
function HistoryDetailModal({
  order,
  onClose,
  formatDate,
}: {
  order: Order | null;
  onClose: () => void;
  formatDate: (ts: number) => string;
}) {
  if (!order) return null;

  const total = order.total + order.tax + order.deliveryFee;

  return (
    <Modal visible={!!order} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Order #{order.id.slice(-6)}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={26} color="#333" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionTitle}>Order Information</Text>
            <Text style={styles.infoText}>Date: {formatDate(order.timestamp)}</Text>
            <Text style={styles.infoText}>Address: {order.address}</Text>
            <Text style={styles.infoText}>Payment Method: {order.paymentMethod}</Text>
            <Text style={styles.infoText}>Payment Status: Paid</Text>

            <View style={styles.priceRow}>
              <Text>Subtotal</Text>
              <Text>${order.total.toFixed(2)}</Text>
            </View>
            <View style={styles.priceRow}>
              <Text>Tax</Text>
              <Text>${order.tax.toFixed(2)}</Text>
            </View>
            <View style={styles.priceRow}>
              <Text>Delivery Fee</Text>
              <Text>${order.deliveryFee.toFixed(2)}</Text>
            </View>
            <View style={[styles.priceRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalAmount}>${total.toFixed(2)}</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.sectionTitle}>Products Ordered</Text>
            {order.items.map((item, idx) => (
              <View key={idx} style={styles.productItem}>
                <Text style={styles.productName}>{item.title}</Text>
                <Text style={styles.productDetail}>
                  Quantity: {item.numberInCart} × ${item.price.toFixed(2)}
                </Text>
                <Text style={styles.productTotal}>
                  ${(item.price * item.numberInCart).toFixed(2)}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// Styles được cải thiện
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f8f9fa" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 8,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#333" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { fontSize: 16, color: "#888" },

  card: {
    marginHorizontal: 16,
    marginVertical: 8,
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  cardRow: { flexDirection: "row" },
  cardImage: {
    width: 130,
    height: 130,
    backgroundColor: "#f0f0f0",
  },
  placeholderImage: { backgroundColor: "#ddd" },
  cardInfo: { flex: 1, padding: 16, justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "bold", color: "#333" },
  cardDate: { fontSize: 13, color: "#666", marginTop: 4 },
  cardStatus: { fontSize: 14, color: "#ff6b6b", fontWeight: "600", marginTop: 6 },
  cardTotal: { fontSize: 16, fontWeight: "bold", color: "#333", marginTop: 8 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "92%",
    maxHeight: "90%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    elevation: 10,
  },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: "bold" },
  sectionTitle: { fontSize: 17, fontWeight: "bold", marginVertical: 12, color: "#333" },
  infoText: { fontSize: 15, color: "#444", marginBottom: 6 },
  priceRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  totalRow: { borderTopWidth: 1, borderColor: "#eee", marginTop: 8, paddingTop: 8 },
  totalLabel: { fontSize: 17, fontWeight: "bold" },
  totalAmount: { fontSize: 18, fontWeight: "bold", color: "#ff6b6b" },
  divider: { height: 1, backgroundColor: "#eee", marginVertical: 16 },
  productItem: { marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderColor: "#f0f0f0" },
  productName: { fontSize: 16, fontWeight: "600", color: "#333" },
  productDetail: { fontSize: 14, color: "#666", marginTop: 2 },
  productTotal: { fontSize: 15, fontWeight: "bold", color: "#333", marginTop: 4 },
});
