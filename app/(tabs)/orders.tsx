// app/(tabs)/orders.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { onValue, ref, remove, set } from "firebase/database";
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

export default function OrdersScreen() {
  const router = useRouter();
  const user = auth.currentUser;
  const userId = user?.uid ?? "";

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!userId) {
      setShowLoginDialog(true);
      setLoading(false);
      return;
    }

    const ordersRef = ref(db, `users/${userId}/orders`);
    const unsub = onValue(
      ordersRef,
      (snapshot) => {
        const list: Order[] = [];

        snapshot.forEach((child) => {
          const data = child.val();
          if (!data) return;

          // Chuyển createdAt → milliseconds để sort
          let orderTimeMs = Date.now();
          if (data.createdAt) {
            if (typeof data.createdAt === "string") {
              orderTimeMs = new Date(data.createdAt).getTime();
            } else if (data.createdAt?.toMillis) {
              orderTimeMs = data.createdAt.toMillis();
            } else if (typeof data.createdAt === "number") {
              orderTimeMs = data.createdAt;
            }
          }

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
            paymentMethod: data.paymentMethod ?? "",
            bankPaymentInfo: data.bankPaymentInfo ?? null,
            createdAt: data.createdAt,
          };

          // Gắn thời gian để sort (không dùng timestamp)
          (order as any).__sortTime = orderTimeMs;

          list.push(order);
        });

        // Sắp xếp: mới nhất lên đầu
        list.sort((a, b) => ((b as any).__sortTime || 0) - ((a as any).__sortTime || 0));

        setOrders(list);
        setLoading(false);
      },
      () => {
        Alert.alert("Lỗi", "Không thể tải đơn hàng");
        setLoading(false);
      }
    );

    return () => unsub();
  }, [userId]);

  // Format thời gian đẹp kiểu Việt Nam
  const formatOrderTime = (createdAt: any): string => {
    if (!createdAt) return "Không xác định";

    let time: number;
    if (typeof createdAt === "string") time = new Date(createdAt).getTime();
    else if (createdAt?.toMillis) time = createdAt.toMillis();
    else if (typeof createdAt === "number") time = createdAt;
    else return "Lỗi thời gian";

    if (isNaN(time)) return "Không hợp lệ";

    return new Date(time).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  function handleMoveToHistory(order: Order) {
    if (!userId) return;

    if (order.status !== "Received") {
      Alert.alert("Thông báo", "Chỉ có thể chuyển khi trạng thái là 'Received'");
      return;
    }

    const orderRef = ref(db, `users/${userId}/orders/${order.id}`);
    const historyRef = ref(db, `users/${userId}/histories/${order.id}`);

    set(historyRef, { ...order, movedAt: new Date().toISOString() })
      .then(() => remove(orderRef))
      .then(() => {
        Alert.alert("Thành công", "Đơn hàng đã được chuyển vào lịch sử!");
      })
      .catch(() => {
        Alert.alert("Lỗi", "Không thể chuyển đơn hàng");
      });
  }

  if (showLoginDialog) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 18, marginBottom: 16, textAlign: "center" }}>
          Vui lòng đăng nhập để xem đơn hàng của bạn
        </Text>
        <TouchableOpacity
          style={styles.loginButton}
          onPress={() => router.replace("/(auth)/login")}
        >
          <Text style={styles.loginButtonText}>Đăng nhập</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ marginTop: 12 }} onPress={() => router.back()}>
          <Text style={{ color: "#666" }}>Hủy</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Đơn hàng của tôi</Text>
        <TouchableOpacity onPress={() => router.push("/orders/history")}>
          <Text style={styles.historyText}>Lịch sử</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4B0082" />
          <Text style={{ marginTop: 12, color: "#666" }}>Đang tải đơn hàng...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 17, color: "#999" }}>Chưa có đơn hàng nào</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 20 }}
          renderItem={({ item }) => (
            <OrderCard
              order={item}
              onPress={() => setSelectedOrder(item)}
              onStatusPress={() => handleMoveToHistory(item)}
              formatTime={formatOrderTime}
            />
          )}
        />
      )}

      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        formatTime={formatOrderTime}
      />
    </View>
  );
}

// Card đơn hàng
type CardProps = {
  order: Order;
  onPress: () => void;
  onStatusPress: () => void;
  formatTime: (createdAt: any) => string;
};

function OrderCard({ order, onPress, onStatusPress, formatTime }: CardProps) {
  const firstItem = order.items[0];

  const statusColor =
    order.status === "Shipping" ? "#FF9800" :
    order.status === "Received" ? "#F44336" :
    order.status === "Wait Confirmed" ? "#2196F3" : "#9E9E9E";

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
      <View style={styles.cardRow}>
        {firstItem?.imagePath ? (
          <Image source={{ uri: firstItem.imagePath }} style={styles.cardImage} resizeMode="cover" />
        ) : (
          <View style={[styles.cardImage, styles.placeholderImage]} />
        )}

        <View style={styles.cardInfo}>
          <Text style={styles.cardTitle}>
            #{order.id.slice(-6)} • {order.items.length} món
          </Text>
          <Text style={styles.cardDate}>
            Đặt lúc: {formatTime(order.createdAt)}
          </Text>
          <Text style={styles.cardText}>Trạng thái: {order.status}</Text>
          <Text style={styles.cardText}>
            Tổng: ${(order.total + order.tax + order.deliveryFee).toFixed(2)}
          </Text>
        </View>
      </View>

      {order.status === "Received" && (
        <TouchableOpacity style={[styles.statusButton, { backgroundColor: statusColor }]} onPress={onStatusPress}>
          <Text style={styles.statusButtonText}>Đã nhận hàng → Lịch sử</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

// Modal chi tiết
function OrderDetailModal({
  order,
  onClose,
  formatTime,
}: {
  order: Order | null;
  onClose: () => void;
  formatTime: (createdAt: any) => string;
}) {
  if (!order) return null;

  const total = order.total + order.tax + order.deliveryFee;

  return (
    <Modal visible={!!order} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Chi tiết đơn hàng #{order.id.slice(-6)}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={28} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionTitle}>Thông tin đơn hàng</Text>
            <Text style={styles.infoText}>Ngày đặt: {formatTime(order.createdAt)}</Text>
            <Text style={styles.infoText}>Địa chỉ: {order.address}</Text>
            <Text style={styles.infoText}>Phương thức: {order.paymentMethod}</Text>
            <Text style={styles.infoText}>Trạng thái: {order.status}</Text>

            <View style={styles.priceBox}>
              <Text style={styles.priceLine}>Tiền món: ${order.total.toFixed(2)}</Text>
              <Text style={styles.priceLine}>Thuế: ${order.tax.toFixed(2)}</Text>
              <Text style={styles.priceLine}>Phí giao: ${order.deliveryFee.toFixed(2)}</Text>
              <Text style={styles.totalPrice}>Tổng cộng: ${total.toFixed(2)}</Text>
            </View>

            <Text style={styles.sectionTitle}>Sản phẩm</Text>
            {order.items.map((item: any, i: number) => (
              <View key={i} style={styles.productItem}>
                <Text style={styles.productName}>• {item.title || item.Title}</Text>
                <Text style={styles.productDetail}>
                  {item.numberInCart || 1} × ${Number(item.price || item.Price || 0).toFixed(2)} = $
                  {(Number(item.price || item.Price || 0) * (item.numberInCart || 1)).toFixed(2)}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f8f9fa", paddingTop: 10 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  loginButton: { backgroundColor: "#4B0082", paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
  loginButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },

  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  headerTitle: { fontSize: 22, fontWeight: "bold", color: "#2c3e50" },
  historyText: { fontSize: 16, color: "#4B0082", fontWeight: "600" },

  card: { backgroundColor: "#fff", borderRadius: 18, marginHorizontal: 16, marginVertical: 8, elevation: 8, overflow: "hidden" },
  cardRow: { flexDirection: "row" },
  cardImage: { width: 110, height: 110, backgroundColor: "#f0f0f0" },
  placeholderImage: { backgroundColor: "#ddd" },
  cardInfo: { flex: 1, padding: 16, justifyContent: "center" },
  cardTitle: { fontSize: 17, fontWeight: "bold", color: "#2c3e50" },
  cardDate: { fontSize: 13.5, color: "#27ae60", marginTop: 4, fontWeight: "600" },
  cardText: { fontSize: 14.5, color: "#555", marginTop: 6 },

  statusButton: { margin: 12, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  statusButtonText: { color: "white", fontWeight: "bold", fontSize: 15 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", justifyContent: "center", alignItems: "center" },
  modalBox: { width: "94%", maxHeight: "90%", backgroundColor: "#fff", borderRadius: 24, padding: 20, elevation: 20 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  modalTitle: { fontSize: 22, fontWeight: "bold", color: "#2c3e50" },

  sectionTitle: { fontSize: 18, fontWeight: "bold", marginTop: 24, marginBottom: 12, color: "#2c3e50" },
  infoText: { fontSize: 16, color: "#444", marginBottom: 8 },
  priceBox: { backgroundColor: "#f8f9fa", padding: 18, borderRadius: 18, marginVertical: 16 },
  priceLine: { fontSize: 16, color: "#555", marginBottom: 8 },
  totalPrice: { fontSize: 21, fontWeight: "bold", color: "#e74c3c", marginTop: 12 },

  productItem: { paddingVertical: 12, borderBottomWidth: 1, borderColor: "#eee" },
  productName: { fontSize: 16, fontWeight: "600", color: "#2c3e50" },
  productDetail: { fontSize: 14.5, color: "#666", marginTop: 4 },
});