// app/admin/categories.tsx
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { onValue, push, ref, remove, set, update } from "firebase/database";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import type { Category } from "../../models/Category";
import { uploadToCloudinary } from "../../services/cloudinary";
import { db } from "../../services/firebase";

type CategoryWithKey = {
  key: string;
  data: Category;
};

export default function AdminCategoriesScreen() {
  const router = useRouter();

  const [categories, setCategories] = useState<CategoryWithKey[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal sửa
  const [editing, setEditing] = useState<CategoryWithKey | null>(null);
  const [editName, setEditName] = useState("");

  // Modal xóa
  const [deleting, setDeleting] = useState<CategoryWithKey | null>(null);

  // Modal thêm mới
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newImageUri, setNewImageUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // === HÀM CHỌN ẢNH – HOẠT ĐỘNG TRÊN CẢ MOBILE & WEB ===
  const pickImage = async (): Promise<string | null> => {
    if (Platform.OS === "web") {
      // WEB: Dùng input file
      return new Promise((resolve) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";
        input.onchange = (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (!file) {
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => {
            Alert.alert("Lỗi", "Không thể đọc file ảnh");
            resolve(null);
          };
          reader.readAsDataURL(file);
        };
        input.click();
      });
    } else {
      // MOBILE: Dùng expo-image-picker
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Quyền bị từ chối", "Cần cấp quyền truy cập thư viện ảnh");
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        return result.assets[0].uri;
      }
      return null;
    }
  };

  // Load danh sách Category
  useEffect(() => {
    const categoriesRef = ref(db, "Category");
    const unsub = onValue(
      categoriesRef,
      (snapshot) => {
        const list: CategoryWithKey[] = [];
        snapshot.forEach((child) => {
          const value = child.val();
          if (value) {
            const cat: Category = {
              id: value.Id,
              name: value.Name,
              imagePath: value.ImagePath,
            };
            list.push({ key: child.key!, data: cat });
          }
        });
        setCategories(list);
        setLoading(false);
      },
      (error) => {
        Alert.alert("Lỗi", "Không tải được danh mục: " + error.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Mở danh sách món ăn theo danh mục
  const handleOpenItemsList = (item: CategoryWithKey) => {
    router.push({
      pathname: "/items-list",
      params: { id: String(item.data.id), title: item.data.name },
    });
  };

  // Lưu sửa tên
  const handleSaveEdit = async () => {
    if (!editing || !editName.trim()) {
      Alert.alert("Lỗi", "Vui lòng nhập tên danh mục");
      return;
    }
    try {
      await update(ref(db, `Category/${editing.key}`), { Name: editName.trim() });
      setEditing(null);
      setEditName("");
    } catch (e: any) {
      Alert.alert("Lỗi", e.message || "Không thể sửa danh mục");
    }
  };

  // Xóa danh mục
  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await remove(ref(db, `Category/${deleting.key}`));
      setDeleting(null);
    } catch (e: any) {
      Alert.alert("Lỗi", e.message || "Không thể xóa");
    }
  };

  // Hash đơn giản để tạo Id
  const hashString = (str: string): number => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(hash);
  };

  // Thêm danh mục mới
  const handleAddCategory = async () => {
    if (!newName.trim()) {
      Alert.alert("Lỗi", "Vui lòng nhập tên danh mục");
      return;
    }

    try {
      setUploading(true);
      const catRef = ref(db, "Category");
      const newRef = push(catRef);
      const newKey = newRef.key;
      if (!newKey) throw new Error("Không tạo được key");

      const createCategory = async (imageUrl: string) => {
        await set(newRef, {
          Id: hashString(newKey),
          Name: newName.trim(),
          ImagePath: imageUrl,
        });
        setAdding(false);
        setNewName("");
        setNewImageUri(null);
      };

      if (newImageUri) {
        const res = await uploadToCloudinary(newImageUri);
        await createCategory(res.secure_url);
      } else {
        await createCategory("");
      }
    } catch (e: any) {
      Alert.alert("Lỗi", e.message || "Không thể thêm danh mục");
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={{ marginTop: 12, fontSize: 16 }}>Đang tải danh mục...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quản lý danh mục</Text>

      <FlatList
        numColumns={3}
        data={categories}
        keyExtractor={(item) => item.key}
        contentContainerStyle={{ paddingBottom: 100 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => handleOpenItemsList(item)}
          >
            <Image
              source={{ uri: item.data.imagePath || "https://via.placeholder.com/80" }}
              style={styles.cardImage}
              resizeMode="cover"
            />
            <Text style={styles.cardName} numberOfLines={2}>
              {item.data.name}
            </Text>

            <View style={styles.cardActions}>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  setEditing(item);
                  setEditName(item.data.name);
                }}
              >
                <Text style={styles.actionText}>Sửa</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  setDeleting(item);
                }}
              >
                <Text style={[styles.actionText, { color: "#D32F2F" }]}>Xoá</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Nút thêm nổi (FAB) */}
      <TouchableOpacity style={styles.fab} onPress={() => setAdding(true)}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      {/* Modal Sửa */}
      <Modal visible={!!editing} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Sửa tên danh mục</Text>
            <TextInput
              placeholder="Tên mới"
              value={editName}
              onChangeText={setEditName}
              style={styles.input}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.btnCancel} onPress={() => setEditing(null)}>
                <Text style={styles.btnText}>Huỷ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSave} onPress={handleSaveEdit}>
                <Text style={styles.btnTextWhite}>Lưu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Xoá */}
      <Modal visible={!!deleting} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Xoá danh mục</Text>
            <Text style={{ textAlign: "center", marginVertical: 16 }}>
              Bạn có chắc chắn muốn xoá danh mục
            </Text>
            <Text style={{ fontWeight: "bold", textAlign: "center", fontSize: 18 }}>
              "{deleting?.data.name}"
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.btnCancel} onPress={() => setDeleting(null)}>
                <Text style={styles.btnText}>Huỷ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnDelete} onPress={handleDelete}>
                <Text style={styles.btnTextWhite}>Xoá</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Thêm mới – HOẠT ĐỘNG HOÀN HẢO TRÊN WEB */}
      <Modal visible={adding} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Thêm danh mục mới</Text>

            <TextInput
              placeholder="Nhập tên danh mục"
              value={newName}
              onChangeText={setNewName}
              style={styles.input}
              autoFocus
            />

            {/* Nút chọn ảnh – ĐẸP + HOẠT ĐỘNG TRÊN WEB */}
            <TouchableOpacity
              style={styles.selectImageBtn}
              onPress={async () => {
                const uri = await pickImage();
                if (uri) setNewImageUri(uri);
              }}
            >
              <Text style={styles.selectImageText}>
                {newImageUri ? "Thay đổi ảnh" : "Chọn ảnh từ thiết bị"}
              </Text>
            </TouchableOpacity>

            {/* Hiển thị ảnh đã chọn */}
            {newImageUri && (
              <View style={{ alignItems: "center", marginVertical: 12 }}>
                <Image
                  source={{ uri: newImageUri }}
                  style={{ width: 160, height: 160, borderRadius: 16 }}
                  resizeMode="cover"
                />
                <TouchableOpacity onPress={() => setNewImageUri(null)} style={{ marginTop: 8 }}>
                  <Text style={{ color: "#D32F2F" }}>Xoá ảnh</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.btnCancel}
                onPress={() => {
                  setAdding(false);
                  setNewName("");
                  setNewImageUri(null);
                }}
              >
                <Text style={styles.btnText}>Huỷ</Text>
              </TouchableOpacity>

              {uploading ? (
                <View style={styles.btnSave}>
                  <ActivityIndicator color="white" />
                </View>
              ) : (
                <TouchableOpacity style={styles.btnSave} onPress={handleAddCategory}>
                  <Text style={styles.btnTextWhite}>Thêm danh mục</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ================== STYLES ĐẸP & CHUẨN ==================
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa", padding: 12 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 26, fontWeight: "bold", textAlign: "center", marginVertical: 16, color: "#333" },

  card: {
    flex: 1,
    margin: 8,
    backgroundColor: "white",
    borderRadius: 20,
    padding: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 6,
  },
  cardImage: {
    width: 90,
    height: 90,
    borderRadius: 18,
    backgroundColor: "#eee",
  },
  cardName: { marginTop: 10, fontWeight: "600", fontSize: 15, textAlign: "center", flex: 1 },
  cardActions: { flexDirection: "row", justifyContent: "space-around", width: "100%", marginTop: 8 },
  actionText: { fontSize: 14, fontWeight: "600" },

  fab: {
    position: "absolute",
    right: 20,
    bottom: 30,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  fabText: { fontSize: 36, color: "white", fontWeight: "300" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" },
  modalContent: { width: "90%", maxWidth: 420, backgroundColor: "white", borderRadius: 20, padding: 24 },
  modalTitle: { fontSize: 22, fontWeight: "bold", textAlign: "center", marginBottom: 16, color: "#333" },
  input: {
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 16,
  },
  selectImageBtn: {
    backgroundColor: "#007AFF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  selectImageText: { color: "white", fontWeight: "600", fontSize: 16 },

  modalButtons: { flexDirection: "row", justifyContent: "space-between", marginTop: 20, gap: 12 },
  btnCancel: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: "#eee", alignItems: "center" },
  btnSave: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: "#007AFF", alignItems: "center" },
  btnDelete: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: "#D32F2F", alignItems: "center" },
  btnText: { fontSize: 16, fontWeight: "600", color: "#333" },
  btnTextWhite: { fontSize: 16, fontWeight: "600", color: "white" },
});