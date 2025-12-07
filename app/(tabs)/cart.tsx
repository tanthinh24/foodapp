// app/(tabs)/cart.tsx
import { useRouter } from "expo-router";
import { get, push, ref, serverTimestamp, set, update } from "firebase/database"; // ← ĐÃ THÊM serverTimestamp
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CartItem } from "../../components/cart/CartItem";
import { CartSummary } from "../../components/cart/CartSummary";
import { DeliveryInfoBox } from "../../components/cart/DeliveryInfoBox";
import type { BankPaymentInfo } from "../../models/BankPaymentInfo";
import type { Food } from "../../models/Food";
import { auth, db } from "../../services/firebase";
import { calculateSelectedTotal, calculateTax } from "../../utils/cart";

const DELIVERY_FEE = 10;

export default function CartScreen() {
  const router = useRouter();
  const user = auth.currentUser;
  const userId = user?.uid ?? "";

  const [cartItems, setCartItems] = useState<Food[]>([]);
  const [selectedItems, setSelectedItems] = useState<Record<string, boolean>>({});
  const [tax, setTax] = useState(0);
  const [selectedTotal, setSelectedTotal] = useState(0);
  const [address, setAddress] = useState("NY-downtown-no97");
  const [paymentMethod, setPaymentMethod] = useState("Cash on Delivery");
  const [bankPaymentInfo, setBankPaymentInfo] = useState<BankPaymentInfo | null>(null);
  const [loadingCart, setLoadingCart] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);

  useEffect(() => {
    if (!userId) {
      Alert.alert(
        "Thông báo",
        "Bạn cần đăng nhập để xem giỏ hàng.",
        [
          { text: "Đăng nhập", onPress: () => router.replace("/(auth)/login") },
          { text: "Hủy", style: "cancel", onPress: () => router.back() },
        ]
      );
    }
  }, [userId]);

  useEffect(() => {
    async function loadCart() {
      if (!userId) {
        setLoadingCart(false);
        return;
      }

      setLoadingCart(true);
      try {
        const cartRef = ref(db, `users/${userId}/cart`);
        const snap = await get(cartRef);
        const list: Food[] = [];

        snap.forEach((child) => {
          const value: any = child.val();
          if (!value) return;

          list.push({
            id: value.Id,
            title: value.Title,
            price: value.Price,
            imagePath: value.ImagePath,
            description: value.Description ?? "",
            bestFood: value.BestFood ?? false,
            categoryId: value.CategoryId ?? "",
            locationId: value.LocationId ?? 0,
            priceId: value.PriceId ?? 0,
            timeId: value.TimeId ?? 0,
            calorie: value.Calorie ?? 0,
            numberInCart: value.numberInCart ?? 1,
            star: value.Star ?? 0,
            timeValue: value.TimeValue ?? 0,
          });
        });

        const selected: Record<string, boolean> = {};
        list.forEach((item) => {
          selected[item.title] = true;
        });

        setCartItems(list);
        setSelectedItems(selected);
        const total = calculateSelectedTotal(list, selected);
        setSelectedTotal(total);
        setTax(calculateTax(total));
      } catch (e) {
        console.log("Error loading cart:", e);
      } finally {
        setLoadingCart(false);
      }
    }

    loadCart();
  }, [userId]);

  function recalcTotals(nextItems: Food[], nextSelected: Record<string, boolean>) {
    const total = calculateSelectedTotal(nextItems, nextSelected);
    setSelectedTotal(total);
    setTax(calculateTax(total));
  }

  function toggleSelect(item: Food, checked: boolean) {
    const next = { ...selectedItems, [item.title]: checked };
    setSelectedItems(next);
    recalcTotals(cartItems, next);
  }

  function handleIncrease(item: Food) {
    const next = cartItems.map((it) =>
      it.id === item.id ? { ...it, numberInCart: it.numberInCart + 1 } : it
    );
    setCartItems(next);
    recalcTotals(next, selectedItems);
  }

  function handleDecrease(item: Food) {
    const next = cartItems
      .map((it) =>
        it.id === item.id
          ? { ...it, numberInCart: Math.max(0, it.numberInCart - 1) }
          : it
      )
      .filter((it) => it.numberInCart > 0);
    setCartItems(next);

    const nextSelected: Record<string, boolean> = {};
    next.forEach((it) => {
      nextSelected[it.title] = selectedItems[it.title] ?? true;
    });
    setSelectedItems(nextSelected);
    recalcTotals(next, nextSelected);
  }

  function handleDelete(item: Food) {
    const next = cartItems.filter((it) => it.id !== item.id);
    setCartItems(next);

    const nextSelected = { ...selectedItems };
    delete nextSelected[item.title];
    setSelectedItems(nextSelected);
    recalcTotals(next, nextSelected);
  }

  // ĐÃ SỬA: Thêm createdAt bằng serverTimestamp()
  async function createOrder(): Promise<void> {
    if (!userId) return;

    const selectedList = cartItems.filter((it) => selectedItems[it.title] === true);
    if (selectedList.length === 0) {
      Alert.alert("Thông báo", "Bạn chưa chọn món nào để đặt hàng.");
      return;
    }

    setPlacingOrder(true);
    try {
      const userRef = ref(db, `users/${userId}`);
      const userSnap = await get(userRef);
      const fullName = (userSnap.child("fullName").val() as string) ?? "Unknown";

      const userOrderRef = ref(db, `users/${userId}/orders`);
      const newOrderRef = push(userOrderRef);
      const orderId = newOrderRef.key;
      if (!orderId) throw new Error("Không tạo được orderId");

      const order = {
        id: orderId,
        items: selectedList,
        total: selectedTotal,
        tax,
        deliveryFee: DELIVERY_FEE,
        status: "Wait Confirmed",
        userId,
        userName: fullName,
        address,
        paymentMethod,
        bankPaymentInfo: paymentMethod === "Bank Payment" ? bankPaymentInfo : null,
        createdAt: serverTimestamp(), // ← DÒNG DUY NHẤT ĐƯỢC THÊM – CHÍNH XÁC 100% TỪ SERVER!
      };

      await set(newOrderRef, order);
      Alert.alert("Thành công", "Đặt hàng thành công!", [
        { text: "OK", onPress: () => router.replace("/(tabs)/orders") },
      ]);
    } catch (e: any) {
      console.log(e);
      Alert.alert("Lỗi", e.message ?? "Lỗi khi đặt hàng!");
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handlePayConfirmed(amount: number) {
    if (!userId) return;
    setPlacingOrder(true);
    try {
      const userRef = ref(db, `users/${userId}`);
      const snap = await get(userRef);
      const currentBalance = (snap.child("balance").val() as number) ?? 0;
      const newBalance = currentBalance - amount;

      await update(userRef, { balance: newBalance });
      await createOrder();
    } catch (e: any) {
      console.log(e);
      Alert.alert("Lỗi", e.message ?? "Lỗi khi thanh toán!");
      setPlacingOrder(false);
    }
  }

  if (!userId) {
    return (
      <View style={styles.center}>
        <Text>Đang kiểm tra đăng nhập...</Text>
      </View>
    );
  }

  if (loadingCart) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4B0082" />
        <Text style={{ marginTop: 12 }}>Đang tải giỏ hàng...</Text>
      </View>
    );
  }

  const totalAmount = selectedTotal + tax + DELIVERY_FEE;

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ fontSize: 28, color: "#4B0082" }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Giỏ hàng của bạn</Text>
        <View style={{ width: 40 }} />
      </View>

      {cartItems.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 18, color: "#999" }}>Giỏ hàng trống</Text>
        </View>
      ) : (
        <FlatList
          data={cartItems}
          keyExtractor={(item) => String(item.id)} // ← ĐÃ SỬA LỖI keyExtractor
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            <>
              <Text style={styles.sectionTitle}>Tóm tắt đơn hàng</Text>
              <CartSummary itemTotal={selectedTotal} tax={tax} delivery={DELIVERY_FEE} />

              <Text style={styles.sectionTitle}>Thông tin giao hàng</Text>
              <DeliveryInfoBox
                onAddressChange={setAddress}
                onPaymentMethodChange={setPaymentMethod}
                onBankPaymentInfoChange={setBankPaymentInfo}
                totalAmount={totalAmount}
                userId={userId}
                onPayConfirmed={handlePayConfirmed}
              />

              {paymentMethod !== "Bank Payment" && (
                <TouchableOpacity
                  style={[styles.placeOrderButton, placingOrder && { opacity: 0.7 }]}
                  onPress={createOrder}
                  disabled={placingOrder}
                >
                  <Text style={styles.placeOrderText}>
                    {placingOrder ? "Đang xử lý..." : "Đặt hàng ngay"}
                  </Text>
                </TouchableOpacity>
              )}
            </>
          }
          renderItem={({ item }) => (
            <CartItem
              item={item}
              isChecked={selectedItems[item.title] ?? true}
              onCheckedChange={(checked) => toggleSelect(item, checked)}
              onIncrease={() => handleIncrease(item)}
              onDecrease={() => handleDecrease(item)}
              onDelete={() => handleDelete(item)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#f8f8f8",
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "bold",
    color: "#4B0082",
  },
  sectionTitle: {
    marginTop: 20,
    marginHorizontal: 16,
    fontSize: 18,
    fontWeight: "bold",
    color: "#4B0082",
  },
  placeOrderButton: {
    margin: 16,
    backgroundColor: "#4B0082",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    elevation: 6,
  },
  placeOrderText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
});