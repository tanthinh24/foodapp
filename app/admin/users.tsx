// app/admin/users.tsx
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { onValue, ref, remove, update } from "firebase/database";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { AdminUser } from "../../models/AdminUser";
import { db } from "../../services/firebase";

type MaterialIconName = keyof typeof MaterialCommunityIcons.glyphMap;
type UserRoleFilter = "all" | "admin" | "user";

export default function AdminUsersScreen() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<UserRoleFilter>("all");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [menuUser, setMenuUser] = useState<AdminUser | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<AdminUser | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  useEffect(() => {
    const usersRef = ref(db, "users");
    const unsub = onValue(
      usersRef,
      (snapshot) => {
        const result: AdminUser[] = [];
        snapshot.forEach((child) => {
          const id = child.key;
          if (!id) return;
          const email = child.child("email").val() as string;
          const role = (child.child("role").val() as string) || "user";
          result.push({ id, email, role });
        });

        result.sort((a, b) => {
          if (a.role === "admin" && b.role !== "admin") return -1;
          if (a.role !== "admin" && b.role === "admin") return 1;
          return a.email.localeCompare(b.email);
        });

        setUsers(result);
        setLoading(false);
      },
      () => {
        alert("Không thể tải danh sách người dùng");
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const filteredUsers = users.filter((user) =>
    filter === "all" ? true : user.role === filter
  );

  const updateRole = async (user: AdminUser, newRole: "admin" | "user") => {
    try {
      await update(ref(db, `users/${user.id}`), { role: newRole });
      alert(`Đã ${newRole === "admin" ? "thăng cấp" : "giáng cấp"} ${user.email}`);
      closeMenu();
    } catch (e: any) {
      alert(e.message || "Cập nhật thất bại");
    }
  };

  const handleDeleteUser = async (user: AdminUser) => {
    try {
      await remove(ref(db, `users/${user.id}`));
      alert(`Đã xóa người dùng: ${user.email}`);
      setDeleteConfirmUser(null);
      closeMenu();
    } catch (e: any) {
      alert(e.message || "Xóa thất bại");
    }
  };

  const toggleMenu = (user: AdminUser) => {
    if (menuUser?.id === user.id) {
      closeMenu();
    } else {
      setMenuUser(user);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    }
  };

  const closeMenu = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setMenuUser(null);
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.95);
    });
  };

  const renderUser = ({ item: user }: { item: AdminUser }) => {
    const isAdmin = user.role === "admin";
    const isMenuOpen = menuUser?.id === user.id;

    return (
      <View style={styles.cardWrapper}>
        <TouchableOpacity
          style={[styles.card, isAdmin && styles.cardAdmin]}
          onPress={() => setSelectedUser(user)}
        >
          <MaterialCommunityIcons
            name={isAdmin ? "crown" : "account"}
            size={28}
            color={isAdmin ? "white" : "#333"}
          />
          <View style={styles.userInfo}>
            <Text style={[styles.emailText, isAdmin && { color: "white" }]}>
              {user.email}
            </Text>
            <Text style={[styles.roleText, isAdmin && { color: "#C8E6C9" }]}>
              {isAdmin ? "Quản trị viên" : "Người dùng thường"}
            </Text>
          </View>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              toggleMenu(user);
            }}
            style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
          >
            <MaterialCommunityIcons
              name="dots-vertical"
              size={26}
              color={isAdmin ? "white" : "#666"}
            />
          </Pressable>
        </TouchableOpacity>

        {/* Dropdown Menu - Dùng Modal để luôn hiện trên cùng */}
        <Modal transparent visible={isMenuOpen} animationType="none" onRequestClose={closeMenu}>
          <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
            <View style={styles.menuContainer} pointerEvents="box-none">
              <Animated.View
                style={[
                  styles.dropdownMenu,
                  {
                    opacity: fadeAnim,
                    transform: [{ scale: scaleAnim }],
                  },
                ]}
              >
                <MenuItem
                  icon="eye"
                  text="Xem chi tiết"
                  onPress={() => {
                    setSelectedUser(user);
                    closeMenu();
                  }}
                />

                <MenuItem
                  icon={isAdmin ? "arrow-down-bold" : "arrow-up-bold"}
                  text={isAdmin ? "Giáng cấp thành User" : "Thăng cấp thành Admin"}
                  color={isAdmin ? "#FF9800" : "#4CAF50"}
                  onPress={() => updateRole(user, isAdmin ? "user" : "admin")}
                />

                <View style={styles.divider} />

                <MenuItem
                  icon="delete-outline"
                  text="Xóa người dùng"
                  color="#D32F2F"
                  destructive
                  onPress={() => {
                    setDeleteConfirmUser(user);
                    closeMenu();
                  }}
                />
              </Animated.View>
            </View>
          </Pressable>
        </Modal>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quản lý người dùng</Text>

      <View style={styles.filterContainer}>
        <FilterButton title="Tất cả" value="all" currentFilter={filter} onPress={setFilter} />
        <FilterButton title="Admin" value="admin" currentFilter={filter} onPress={setFilter} />
        <FilterButton title="User" value="user" currentFilter={filter} onPress={setFilter} />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" style={{ marginTop: 60 }} />
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id}
          renderItem={renderUser}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          contentContainerStyle={{ paddingBottom: 30 }}
          ListEmptyComponent={<Text style={styles.emptyText}>Không có người dùng nào.</Text>}
        />
      )}

      <UserDetailModal user={selectedUser} onClose={() => setSelectedUser(null)} />
      <ConfirmDeleteModal
        user={deleteConfirmUser}
        onConfirm={() => deleteConfirmUser && handleDeleteUser(deleteConfirmUser)}
        onCancel={() => setDeleteConfirmUser(null)}
      />
    </View>
  );
}

// ================== COMPONENTS ==================

const FilterButton: React.FC<{
  title: string;
  value: UserRoleFilter;
  currentFilter: UserRoleFilter;
  onPress: (v: UserRoleFilter) => void;
}> = ({ title, value, currentFilter, onPress }) => (
  <TouchableOpacity
    style={[
      styles.filterButton,
      currentFilter === value && styles.filterButtonActive,
    ]}
    onPress={() => onPress(value)}
  >
    <Text style={[styles.filterText, currentFilter === value && styles.filterTextActive]}>
      {title}
    </Text>
  </TouchableOpacity>
);

// ĐÃ SỬA LỖI TẠI ĐÂY - Dùng style đúng cách
const MenuItem: React.FC<{
  icon: MaterialIconName;
  text: string;
  onPress: () => void;
  color?: string;
  destructive?: boolean;
}> = ({ icon, text, onPress, color, destructive }) => (
  <Pressable
    style={({ pressed }) => [
      styles.menuItem,
      pressed && { backgroundColor: "#f5f5f5" },
    ]}
    onPress={onPress}
  >
    <MaterialCommunityIcons
      name={icon}
      size={24}
      color={destructive ? "#D32F2F" : color || "#333"}
    />
    <Text
      style={[
        styles.menuText,
        { color: destructive ? "#D32F2F" : color || "#333" },
        destructive && { fontWeight: "600" },
      ]}
    >
      {text}
    </Text>
  </Pressable>
);

const UserDetailModal: React.FC<{ user: AdminUser | null; onClose: () => void }> = ({
  user,
  onClose,
}) => (
  <Modal visible={!!user} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.modalOverlay}>
      <View style={styles.modalContent}>
        <Text style={styles.modalTitle}>Chi tiết người dùng</Text>
        {user && (
          <>
            <InfoRow label="Email" value={user.email} />
            <InfoRow label="Vai trò" value={user.role === "admin" ? "Quản trị viên" : "Người dùng thường"} />
            <InfoRow label="User ID" value={user.id} isId />
          </>
        )}
        <TouchableOpacity style={styles.modalCloseButton} onPress={onClose}>
          <Text style={styles.modalCloseText}>Đóng</Text>
        </TouchableOpacity>
      </View>
    </View>
  </Modal>
);

const ConfirmDeleteModal: React.FC<{
  user: AdminUser | null;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ user, onConfirm, onCancel }) => (
  <Modal visible={!!user} transparent animationType="fade">
    <View style={styles.modalOverlay}>
      <View style={styles.modalContent}>
        <Text style={styles.modalTitle}>Xác nhận xóa</Text>
        <Text style={{ marginVertical: 16, fontSize: 16, textAlign: "center" }}>
          Bạn có chắc chắn muốn xóa người dùng này?
        </Text>
        <Text style={{ fontWeight: "bold", fontSize: 17, textAlign: "center", marginBottom: 20 }}>
          {user?.email}
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 12 }}>
          <TouchableOpacity onPress={onCancel}>
            <Text style={{ color: "#007AFF", fontSize: 16 }}>Hủy</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnDanger} onPress={onConfirm}>
            <Text style={{ color: "white", fontWeight: "bold" }}>Xóa</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </Modal>
);

const InfoRow: React.FC<{ label: string; value: string; isId?: boolean }> = ({
  label,
  value,
  isId,
}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}:</Text>
    <Text style={[styles.infoValue, isId && styles.infoId]}>{value}</Text>
  </View>
);

// ================== STYLES ==================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5", padding: 16 },
  title: { fontSize: 24, fontWeight: "bold", textAlign: "center", marginBottom: 20, color: "#333" },

  filterContainer: { flexDirection: "row", justifyContent: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" },
  filterButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: "#ddd" },
  filterButtonActive: { backgroundColor: "#007AFF", borderColor: "#007AFF" },
  filterText: { fontWeight: "600", color: "#333" },
  filterTextActive: { color: "white" },

  cardWrapper: { marginBottom: 4 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
    backgroundColor: "white",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 6,
    borderLeftWidth: 5,
    borderLeftColor: "#888",
  },
  cardAdmin: { backgroundColor: "#1B5E20", borderLeftColor: "#4CAF50" },
  userInfo: { flex: 1, marginLeft: 12 },
  emailText: { fontSize: 17, fontWeight: "600" },
  roleText: { fontSize: 14, marginTop: 4, opacity: 0.9 },

  menuBackdrop: { flex: 1, backgroundColor: "transparent" },
  menuContainer: { flex: 1, justifyContent: "center", alignItems: "flex-end", padding: 20 },
  dropdownMenu: {
    backgroundColor: "white",
    borderRadius: 18,
    paddingVertical: 8,
    minWidth: 250,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 24,
    borderWidth: 1,
    borderColor: "#eee",
  },

  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },

  menuText: {
    marginLeft: 16,
    fontSize: 16,
    fontWeight: "500",
    flex: 1,
  },

  divider: {
    height: 1,
    backgroundColor: "#e0e0e0",
    marginVertical: 8,
    marginHorizontal: 20,
  },

  emptyText: { textAlign: "center", marginTop: 50, color: "#888", fontSize: 16 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" },
  modalContent: { width: "90%", maxWidth: 420, backgroundColor: "white", borderRadius: 16, padding: 24 },
  modalTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 16, textAlign: "center" },
  infoRow: { flexDirection: "row", marginBottom: 12, flexWrap: "wrap" },
  infoLabel: { width: 100, fontWeight: "bold", color: "#333" },
  infoValue: { flex: 1, color: "#555" },
  infoId: { fontSize: 12, color: "#888", fontFamily: "monospace" },
  modalCloseButton: { marginTop: 20, backgroundColor: "#007AFF", padding: 14, borderRadius: 10, alignItems: "center" },
  modalCloseText: { color: "white", fontWeight: "bold", fontSize: 16 },
  btnDanger: { backgroundColor: "#D32F2F", paddingHorizontal: 24, paddingVertical: 10, borderRadius: 8 },
});