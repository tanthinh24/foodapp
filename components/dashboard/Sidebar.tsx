// /components/ui/Sidebar.tsx
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import React from 'react';
import {
  Alert,
  Dimensions,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { auth } from '../../services/firebase';

const { width } = Dimensions.get('window');
const SIDEBAR_WIDTH = width * 0.75;

interface SidebarProps {
  isVisible: boolean;
  onClose: () => void;
}

// Hàm confirm chung – dùng được cho cả web và mobile
function confirm(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (Platform.OS === "web") {
      resolve(window.confirm(message));
    } else {
      Alert.alert("Confirm", message, [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: "OK", onPress: () => resolve(true) },
      ]);
    }
  });
}

const menuItems = [
  { name: 'Cart', route: 'cart', icon: 'cart-outline' },
  { name: 'Favorite', route: 'favourite', icon: 'heart-outline' },
  { name: 'Order', route: 'orders', icon: 'receipt-outline' },
  { name: 'Profile', route: 'profile', icon: 'person-outline' },
];

export function Sidebar({ isVisible, onClose }: SidebarProps) {
  const router = useRouter();

  const handleNavigate = (route: string) => {
    router.push(`../(tabs)/${route}`); // Đúng đường dẫn trong app directory
    onClose();
  };

  // Hàm logout mới – giống hệt admin
  const handleLogout = async () => {
    const confirmed = await confirm("Are you sure you want to log out?");
    if (!confirmed) return;

    try {
      onClose(); // Đóng sidebar trước khi logout (UX tốt hơn)
      await signOut(auth);
      
      // Redirect về trang login (hoạt động tốt trên cả web & mobile)
      router.replace("/(auth)/login"); // replace để không quay lại được bằng nút back
    } catch (error) {
      console.error("Logout error:", error);
      Alert.alert("Error", "Failed to log out. Please try again.");
    }
  };

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={isVisible}
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.sidebarContainer} onStartShouldSetResponder={() => true}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.menuTitle}>Menu</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={28} color="#333" />
            </TouchableOpacity>
          </View>

          {/* Menu Items */}
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.route}
              style={styles.menuItem}
              onPress={() => handleNavigate(item.route)}
            >
              <Ionicons name={item.icon as any} size={24} style={styles.menuIcon} />
              <Text style={styles.menuText}>{item.name}</Text>
            </TouchableOpacity>
          ))}

          {/* Logout Item */}
          <TouchableOpacity style={[styles.menuItem, styles.logoutItem]} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} style={[styles.menuIcon, { color: '#FF3B30' }]} />
            <Text style={[styles.menuText, { color: '#FF3B30' }]}>Logout</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    flexDirection: 'row',
  },
  sidebarContainer: {
    width: SIDEBAR_WIDTH,
    backgroundColor: 'white',
    padding: 16,
    height: '100%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
    marginTop: 40,
    paddingHorizontal: 8,
  },
  menuTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FF7A00',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  menuIcon: {
    marginRight: 16,
    color: '#333',
  },
  menuText: {
    fontSize: 17,
    color: '#333',
    fontWeight: '500',
  },
  logoutItem: {
    marginTop: 30,
    borderBottomWidth: 0,
  },
});