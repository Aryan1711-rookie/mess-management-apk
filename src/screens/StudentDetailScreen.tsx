import React, { useLayoutEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  StatusBar,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { studentRepo } from "../db/repository/studentRepo";
import { Student } from "../types/student";

export default function StudentDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();

  const { student } = route.params as { student: Student };
  const [currentStudent, setCurrentStudent] = useState<Student>(student);

  // Edit Mode States
  const [editVisible, setEditVisible] = useState(false);
  const [editedStudent, setEditedStudent] = useState<Student>({ ...student });

  // --- Handlers ---

  const handleEditOpen = () => {
    setEditedStudent({ ...currentStudent });
    setEditVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editedStudent.firstName.trim() || !editedStudent.roomNo.trim()) {
      Alert.alert("Invalid Data", "First Name and Room No are required.");
      return;
    }
    try {
      await studentRepo.updateStudent(editedStudent);
      setCurrentStudent({ ...editedStudent });
      setEditVisible(false);
      Alert.alert("Success", "Profile updated successfully.");
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to update profile in database.");
    }
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Student",
      `Are you sure you want to remove ${currentStudent.firstName}? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await studentRepo.deleteStudent(currentStudent.slNo);
              navigation.goBack();
            } catch (e) {
              Alert.alert("Error", "Failed to delete student");
            }
          },
        },
      ]
    );
  };

  // --- Header Configuration ---
  useLayoutEffect(() => {
    navigation.setOptions({
      title: "",
      headerTransparent: true,
      headerTintColor: "#fff",
      headerLeft: () => (
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
      ),
      headerRight: () => (
        <TouchableOpacity style={styles.editButton} onPress={handleEditOpen}>
          <Text style={styles.editText}>Edit</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, currentStudent]);

  const avatarColor = "#BBDEFB";

  // --- FIX 1: Direct Open for WhatsApp ---
  const handleWhatsApp = async () => {
    if (!currentStudent.phone) {
      Alert.alert("No Number", "This student has no phone number saved.");
      return;
    }

    let phone = currentStudent.phone.replace(/[^\d]/g, "");
    if (phone.length === 10) {
      phone = "91" + phone;
    }

    const url = `whatsapp://send?phone=${phone}`;

    try {
      // Direct open attempt - bypasses Android 11+ visibility checks
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert("Error", "WhatsApp is not installed on this device.");
    }
  };

  // --- FIX 2: Direct Open for Calls ---
  const handleCall = async () => {
    if (!currentStudent.phone) {
      Alert.alert("No Number", "This student has no phone number saved.");
      return;
    }

    const phone = currentStudent.phone.replace(/[^\d+]/g, "");
    const url = `tel:${phone}`;

    try {
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert("Error", "Unable to open phone dialer.");
    }
  };

  // --- FIX 3: Direct Open for Share ---
  const handleShareReport = async () => {
    const today = new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });

    const message = `*MESS REPORT - ${today}*

👤 *${currentStudent.firstName} ${currentStudent.lastName}* (Room ${currentStudent.roomNo})

💰 *FINANCIAL STATUS*
Total Fee:  ₹${currentStudent.totalAmount}
Paid:       ₹${currentStudent.amountPaid}
---------------------------
⚠️ *PENDING:  ₹${currentStudent.pending}*
---------------------------

📅 *ATTENDANCE INFO*
Joined: ${currentStudent.joinDate}
Status: Active

Please clear your dues at the earliest.
- The Blue Dragon`;

    let phone = "";
    if (currentStudent.phone) {
      phone = currentStudent.phone.replace(/[^\d]/g, "");
      if (phone.length === 10) phone = "91" + phone;
    }

    const url = phone
      ? `whatsapp://send?phone=${phone}&text=${encodeURIComponent(message)}`
      : `whatsapp://send?text=${encodeURIComponent(message)}`;

    try {
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert("Error", "WhatsApp is not installed");
    }
  };

  const handleExitMess = async () => {
    try {
      const stats = await studentRepo.getStudentExitStats(
        currentStudent.slNo,
        currentStudent.joinDate
      );

      const amountPaid = currentStudent.amountPaid;
      const settlement = stats.finalPayable - amountPaid;

      let financialMsg = "";
      if (settlement > 0) {
        financialMsg = `⚠️ PENDING DUE: ₹${settlement}`;
      } else {
        financialMsg = `💸 REFUND AMOUNT: ₹${Math.abs(settlement)}`;
      }

      const alertMessage = `Billing Period: ${stats.startDate} to ${stats.endDate}

📊 ATTENDANCE:
• Days Stayed: ${stats.daysStayed}
• Total Meals: ${stats.totalPossibleMeals}
• Cancelled: ${stats.cancelledCount}
• Actual Consumed: ${stats.actualPresentMeals}

💰 CALCULATION:
• Base Fee: ₹${stats.baseAmount}
• Less Rebates: -₹${stats.rebateAmount}
---------------------------
• Final Bill: ₹${stats.finalPayable}
• Already Paid: ₹${amountPaid}
---------------------------
${financialMsg}`;

      Alert.alert("Confirm Exit / Settlement", alertMessage, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm Exit",
          style: "destructive",
          onPress: async () => {
            try {
              await studentRepo.deactivateStudent(
                currentStudent.slNo,
                stats.finalPayable
              );
              Alert.alert("Success", "Student marked as inactive.");
              navigation.goBack();
            } catch (e) {
              Alert.alert("Error", "Failed to update database.");
            }
          },
        },
      ]);
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to calculate exit stats.");
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* --- 1. Profile Header --- */}
      <View style={styles.profileHeader}>
        <View style={[styles.avatarBig, { backgroundColor: avatarColor }]}>
          <Text style={styles.avatarTextBig}>
            {currentStudent.firstName[0]}
            {currentStudent.lastName ? currentStudent.lastName[0] : ""}
          </Text>
        </View>
        <Text style={styles.profileName}>
          {currentStudent.firstName} {currentStudent.lastName}
        </Text>
        <Text style={styles.profileRoom}>
          {currentStudent.hostelName || "Hostel"} • Room {currentStudent.roomNo}
        </Text>

        <View style={styles.dateBadge}>
          <Ionicons
            name="calendar-outline"
            size={12}
            color="rgba(255,255,255,0.9)"
          />
          <Text style={styles.dateText}>
            {" "}
            Joined {currentStudent.joinDate || "N/A"}
          </Text>
        </View>

        {currentStudent.phone ? (
          <View
            style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}
          >
            <Ionicons name="call" size={12} color="rgba(255,255,255,0.8)" />
            <Text
              style={{
                color: "rgba(255,255,255,0.8)",
                fontSize: 12,
                marginLeft: 4,
              }}
            >
              {currentStudent.phone}
            </Text>
          </View>
        ) : null}
      </View>

      {/* --- 2. Main Content --- */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Financial Status Card */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Financial Status (This Month)</Text>
          <View style={styles.financeRow}>
            <View style={styles.financeItem}>
              <Text style={styles.financeLabel}>Total Fee</Text>
              <Text style={styles.financeValue}>
                ₹{currentStudent.totalAmount}
              </Text>
            </View>
            <View style={styles.financeDivider} />
            <View style={styles.financeItem}>
              <Text style={styles.financeLabel}>Paid</Text>
              <Text style={[styles.financeValue, { color: "#2e7d32" }]}>
                ₹{currentStudent.amountPaid}
              </Text>
            </View>
            <View style={styles.financeDivider} />
            <View style={styles.financeItem}>
              <Text style={styles.financeLabel}>Pending</Text>
              <Text
                style={[
                  styles.financeValue,
                  {
                    color: currentStudent.pending > 0 ? "#d32f2f" : "#2e7d32",
                  },
                ]}
              >
                ₹{currentStudent.pending}
              </Text>
            </View>
          </View>

          {/* --- RECORD PAYMENT BUTTON --- */}
          {currentStudent.pending > 0 && (
            <TouchableOpacity
              style={styles.payButton}
              onPress={() =>
                navigation.navigate("Tabs", { screen: "Payments" })
              }
            >
              <Text style={styles.payButtonText}>Record Payment</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quick Actions Row */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleCall}>
            <View style={[styles.actionIcon, { backgroundColor: "#e3f2fd" }]}>
              <Ionicons name="call" size={20} color="#1976d2" />
            </View>
            <Text style={styles.actionText}>Call</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={handleWhatsApp}>
            <View style={[styles.actionIcon, { backgroundColor: "#e8f5e9" }]}>
              <Ionicons name="logo-whatsapp" size={20} color="#2e7d32" />
            </View>
            <Text style={styles.actionText}>Message</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={handleShareReport}
          >
            <View style={[styles.actionIcon, { backgroundColor: "#fff3e0" }]}>
              <Ionicons name="share-social" size={20} color="#f57c00" />
            </View>
            <Text style={styles.actionText}>Share Report</Text>
          </TouchableOpacity>
        </View>

        {/* --- Management Section --- */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Management</Text>

          <TouchableOpacity style={styles.mgmtBtnEdit} onPress={handleEditOpen}>
            <Ionicons name="create-outline" size={20} color="#1976d2" />
            <Text style={styles.mgmtBtnEditText}>Edit Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.mgmtBtnEdit, { borderColor: "#f57c00" }]}
            onPress={handleExitMess}
          >
            <Ionicons name="log-out-outline" size={20} color="#f57c00" />
            <Text style={[styles.mgmtBtnEditText, { color: "#f57c00" }]}>
              Exit / Left Mess
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.mgmtBtnDelete} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={20} color="#d32f2f" />
            <Text style={styles.mgmtBtnDeleteText}>Delete Student</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* --- 3. Edit Modal --- */}
      <Modal
        visible={editVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.overlay}
        >
          <View style={styles.sheet}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginBottom: 15,
              }}
            >
              <Text style={styles.title}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setEditVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>First Name</Text>
            <TextInput
              style={styles.input}
              placeholder="First Name"
              value={editedStudent.firstName}
              onChangeText={(v) =>
                setEditedStudent({ ...editedStudent, firstName: v })
              }
            />

            <Text style={styles.inputLabel}>Last Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Last Name"
              value={editedStudent.lastName}
              onChangeText={(v) =>
                setEditedStudent({ ...editedStudent, lastName: v })
              }
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Hostel</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Hostel"
                  value={editedStudent.hostelName}
                  onChangeText={(v) =>
                    setEditedStudent({ ...editedStudent, hostelName: v })
                  }
                />
              </View>
              <View style={{ flex: 0.5 }}>
                <Text style={styles.inputLabel}>Room</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Room"
                  value={editedStudent.roomNo}
                  onChangeText={(v) =>
                    setEditedStudent({ ...editedStudent, roomNo: v })
                  }
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Phone</Text>
            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              keyboardType="phone-pad"
              maxLength={10}
              value={editedStudent.phone}
              onChangeText={(v) =>
                setEditedStudent({ ...editedStudent, phone: v })
              }
            />

            <TouchableOpacity onPress={handleSaveEdit} style={styles.saveBtn}>
              <Text style={styles.saveText}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },

  // Header
  profileHeader: {
    backgroundColor: "#1976d2",
    paddingTop:
      Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 20 : 60,
    paddingBottom: 40,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  backButton: {
    marginLeft: 16,
    marginTop: 8,
    padding: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  editButton: {
    marginRight: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  editText: { color: "#fff", fontWeight: "600" },
  avatarBig: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.3)",
  },
  avatarTextBig: { fontSize: 32, fontWeight: "700", color: "#1976d2" },
  profileName: {
    fontSize: 22,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 4,
  },
  profileRoom: {
    fontSize: 14,
    color: "rgba(255,255,255,0.9)",
    marginBottom: 8,
  },
  dateBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  dateText: { color: "rgba(255,255,255,0.9)", fontSize: 12, marginLeft: 4 },

  // Content
  scrollView: { marginTop: 15 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 30 },
  sectionCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginBottom: 15,
  },

  // Finance
  financeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  financeItem: { alignItems: "center", flex: 1 },
  financeLabel: { fontSize: 12, color: "#888", marginBottom: 4 },
  financeValue: { fontSize: 18, fontWeight: "700", color: "#333" },
  financeDivider: { width: 1, height: "80%", backgroundColor: "#eee" },
  payButton: {
    backgroundColor: "#1976d2",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  payButtonText: { color: "#fff", fontWeight: "700", fontSize: 14 },

  // Actions
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 16,
  },
  actionBtn: { alignItems: "center" },
  actionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  actionText: { fontSize: 12, color: "#666", fontWeight: "500" },

  // Management
  mgmtBtnEdit: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1976d2",
    marginBottom: 12,
    backgroundColor: "#fff",
  },
  mgmtBtnEditText: {
    color: "#1976d2",
    fontWeight: "700",
    marginLeft: 8,
    fontSize: 15,
  },
  mgmtBtnDelete: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#ffebee",
  },
  mgmtBtnDeleteText: {
    color: "#d32f2f",
    fontWeight: "700",
    marginLeft: 8,
    fontSize: 15,
  },

  // Modal Sheet
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  title: { fontSize: 20, fontWeight: "700", color: "#333" },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#666",
    marginBottom: 4,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    backgroundColor: "#f9f9f9",
    color: "#333",
  },
  saveBtn: {
    backgroundColor: "#1976d2",
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 20,
  },
  saveText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});