// app/admin/order-history.tsx
import { onValue, ref } from "firebase/database";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { Food } from "../../models/Food";
import type { Order } from "../../models/Order";
import { db } from "../../services/firebase";

export default function AdminOrderHistoryScreen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    const usersRef = ref(db, "users");

    const unsub = onValue(
      usersRef,
      (snapshot) => {
        const list: Order[] = [];

        snapshot.forEach((userSnap) => {
          const fullName = (userSnap.child("fullName").val() as string) || "Khách vãng lai";
          const userId = userSnap.key!;
          const historiesSnap = userSnap.child("histories");

          if (!historiesSnap.exists()) return;

          historiesSnap.forEach((orderSnap) => {
            const data = orderSnap.val();
            if (!data) return;

            const rawItems = data.items || [];

            // Chuyển createdAt → milliseconds để sort
            let sortTime = Date.now();
            if (data.createdAt) {
              if (typeof data.createdAt === "string") {
                sortTime = new Date(data.createdAt).getTime();
              } else if (data.createdAt?.toMillis) {
                sortTime = data.createdAt.toMillis();
              } else if (typeof data.createdAt === "number") {
                sortTime = data.createdAt;
              }
            }

            const order: Order = {
              id: orderSnap.key!,
              userId,
              userName: fullName,
              status: data.status || "Wait Confirmed",
              total: Number(data.total ?? 0),
              tax: Number(data.tax ?? 0),
              deliveryFee: Number(data.deliveryFee ?? 0),
              address: data.address || "Chưa có địa chỉ",
              paymentMethod: data.paymentMethod || "Cash on Delivery",
              bankPaymentInfo: data.bankPaymentInfo || null,
              createdAt: data.createdAt,

              // Chỉ lấy những field có trong model Food.ts (tránh lỗi TypeScript)
              items: rawItems.map((it: any): Food => ({
                id: it.id || it.Id || Date.now(),
                title: it.Title || it.title || "Món ăn",
                price: Number(it.Price || it.price || 0),
                imagePath: it.ImagePath || it.imagePath || "",
                numberInCart: Number(it.numberInCart || 1),
                description: it.description || it.Description || "",
                categoryId: it.categoryId || it.CategoryId || "",
                bestFood: !!it.bestFood || !!it.BestFood || false,
                locationId: Number(it.locationId || it.LocationId || 0),
                priceId: Number(it.priceId || it.PriceId || 0),
                timeId: Number(it.timeId || it.TimeId || 0),
                calorie: Number(it.calorie || it.Calorie || 0),
                star: Number(it.star || it.Star || 0),
                timeValue: Number(it.timeValue || it.TimeValue || 0),
              })),
            };

            // Gắn thời gian để sort
            (order as any).__sortTime = sortTime;
            list.push(order);
          });
        });

        // Sắp xếp: mới nhất lên đầu
        list.sort((a, b) => ((b as any).__sortTime || 0) - ((a as any).__sortTime || 0));

        setOrders(list);
        setLoading(false);
      },
      (error) => {
        console.error("Lỗi tải lịch sử đơn hàng:", error);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  // Format thời gian đẹp kiểu Việt Nam
  const formatTime = (createdAt: any): string => {
    if (!createdAt) return "Không xác định";

    let time: number;
    try {
      if (typeof createdAt === "string") time = new Date(createdAt).getTime();
      else if (createdAt?.toMillis) time = createdAt.toMillis();
      else if (typeof createdAt === "number") time = createdAt;
      else return "Lỗi định dạng";

      if (isNaN(time)) return "Thời gian lỗi";

      return new Date(time).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Lỗi thời gian";
    }
  };

  const totalAmount = (o: Order) => o.total + o.tax + o.deliveryFee;

  const renderOrderCard = ({ item }: { item: Order }) => {
    const firstItem = item.items[0];

    return (
      <TouchableOpacity style={styles.card} onPress={() => setSelectedOrder(item)}>
        <View style={styles.cardRow}>
          {firstItem?.imagePath ? (
            <Image source={{ uri: firstItem.imagePath }} style={styles.cardImage} resizeMode="cover" />
          ) : (
            <View style={[styles.cardImage, styles.placeholderImage]} />
          )}

          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>
              #{item.id.slice(-6)} • {item.items.length} món
            </Text>
            <Text style={styles.cardDate}>
              Đặt lúc: {formatTime(item.createdAt)}
            </Text>
            <Text style={styles.cardText}>Khách: {item.userName}</Text>
            <Text style={styles.cardText}>Trạng thái: {item.status}</Text>
            <Text style={styles.cardText}>
              Tổng: ${totalAmount(item).toFixed(2)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>Lịch sử đơn hàng (Admin)</Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.loadingText}>Đang tải lịch sử...</Text>
        </View>
      ) : orders.length === 0 ? (
        <Text style={styles.emptyText}>Chưa có đơn hàng nào trong lịch sử</Text>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrderCard}
          contentContainerStyle={{ paddingBottom: 30 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modal chi tiết */}
      <Modal visible={!!selectedOrder} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedOrder && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Chi tiết đơn #{selectedOrder.id.slice(-6)}</Text>
                  <TouchableOpacity onPress={() => setSelectedOrder(null)}>
                    <Text style={styles.closeBtn}>×</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.section}>Thông tin khách hàng</Text>
                <Text style={styles.infoText}>Tên: {selectedOrder.userName}</Text>
                <Text style={styles.infoText}>Địa chỉ: {selectedOrder.address}</Text>
                <Text style={styles.infoText}>
                  Ngày đặt: {formatTime(selectedOrder.createdAt)}
                </Text>

                <Text style={styles.section}>Thanh toán</Text>
                <Text style={styles.infoText}>Phương thức: {selectedOrder.paymentMethod}</Text>
                <Text style={styles.infoText}>Trạng thái: Đã hoàn tất</Text>

                <View style={styles.priceBox}>
                  <Text style={styles.priceLine}>Tiền món: ${selectedOrder.total.toFixed(2)}</Text>
                  <Text style={styles.priceLine}>Thuế: ${selectedOrder.tax.toFixed(2)}</Text>
                  <Text style={styles.priceLine}>Phí giao: ${selectedOrder.deliveryFee.toFixed(2)}</Text>
                  <Text style={styles.totalPrice}>
                    Tổng cộng: ${totalAmount(selectedOrder).toFixed(2)}
                  </Text>
                </View>

                <Text style={styles.section}>Sản phẩm đã đặt</Text>
                {selectedOrder.items.map((food, i) => (
                  <View key={i} style={styles.productItem}>
                    <Text style={styles.productName}>• {food.title}</Text>
                    <Text style={styles.productDetail}>
                      {food.numberInCart} × ${food.price.toFixed(2)} = $
                      {(food.price * food.numberInCart).toFixed(2)}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 16, fontSize: 16, color: "#666" },
  emptyText: { textAlign: "center", marginTop: 80, fontSize: 18, color: "#999", fontWeight: "600" },

  headerTitle: { fontSize: 24, fontWeight: "bold", textAlign: "center", padding: 16, color: "#2c3e50" },

  card: { backgroundColor: "#fff", borderRadius: 20, marginHorizontal: 16, marginVertical: 10, elevation: 10, overflow: "hidden" },
  cardRow: { flexDirection: "row" },
  cardImage: { width: 110, height: 110 },
  placeholderImage: { backgroundColor: "#ddd" },
  cardInfo: { flex: 1, padding: 16, justifyContent: "center" },
  cardTitle: { fontSize: 17, fontWeight: "bold", color: "#2c3e50" },
  cardDate: { fontSize: 13.5, color: "#27ae60", marginTop: 4, fontWeight: "600" },
  cardText: { fontSize: 14.5, color: "#555", marginTop: 6 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center", alignItems: "center" },
  modalContent: { width: "94%", maxHeight: "92%", backgroundColor: "#fff", borderRadius: 28, padding: 24 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 23, fontWeight: "bold", color: "#2c3e50" },
  closeBtn: { fontSize: 36, fontWeight: "bold", color: "#999" },

  section: { fontSize: 19, fontWeight: "bold", marginTop: 28, marginBottom: 12, color: "#2c3e50" },
  infoText: { fontSize: 16, color: "#444", marginBottom: 8 },
  priceBox: { backgroundColor: "#f8f9fa", padding: 18, borderRadius: 18, marginVertical: 16 },
  priceLine: { fontSize: 16, color: "#555", marginBottom: 8 },
  totalPrice: { fontSize: 21, fontWeight: "bold", color: "#e74c3c", marginTop: 12 },

  productItem: { paddingVertical: 14, borderBottomWidth: 1, borderColor: "#eee" },
  productName: { fontSize: 16.5, fontWeight: "600", color: "#2c3e50" },
  productDetail: { fontSize: 15, color: "#666", marginTop: 4 },
});