import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  TextInput,
  Platform,
  StatusBar,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Alert,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
// FIX: Use SafeAreaView here, not Provider
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Student,
  createStudent,
  calculateProRataFee,
  MONTHLY_FEE,
} from "../types/student";
import { studentRepo, debugPrintStudents } from "../db/repository/studentRepo";

const getTodayString = () => new Date().toISOString().split("T")[0];

export default function StudentsScreen() {
  const navigation = useNavigation<any>();

  // --- Data State ---
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);

  // --- Modal State ---
  const [isModalVisible, setModalVisible] = useState(false);

  // --- Form State ---
  const [newSlNo, setNewSlNo] = useState("");
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newHostel, setNewHostel] = useState("");
  const [newRoomNo, setNewRoomNo] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newDate, setNewDate] = useState(getTodayString());

  const [previewFee, setPreviewFee] = useState(MONTHLY_FEE);

  // 1. Load Data
  const loadStudents = useCallback(async () => {
    try {
      const data = await studentRepo.getAllStudents();
      setStudents(data);
    } catch (error) {
      console.error("Failed to load students:", error);
      Alert.alert("Error", "Could not load students.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStudents();
    }, [loadStudents])
  );

  useEffect(() => {
    setPreviewFee(calculateProRataFee(newDate));
  }, [newDate]);

  useEffect(() => {
    debugPrintStudents();
  }, []);

  // 3. Filter Logic
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
      const query = searchQuery.toLowerCase();
      return (
        fullName.includes(query) ||
        s.roomNo.includes(query) ||
        (s.hostelName && s.hostelName.toLowerCase().includes(query)) ||
        s.slNo.toString().includes(query)
      );
    });
  }, [students, searchQuery]);

  const totalDue = useMemo(
    () => students.reduce((sum, s) => sum + s.pending, 0),
    [students]
  );

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false); // Close picker (mainly for Android)

    if (selectedDate) {
      // 1. Update the Date object state (if you have one, otherwise just string)

      // 2. Format to YYYY-MM-DD string for your logic
      const formattedDate = selectedDate.toISOString().split("T")[0];
      setNewDate(formattedDate);
    }
  };

  // 4. Save Handler
  const handleSaveStudent = async () => {
    if (
      !newSlNo.trim() ||
      !newFirstName.trim() ||
      !newRoomNo.trim() ||
      !newDate.trim() ||
      !newHostel.trim()
    ) {
      Alert.alert("Missing Info", "All fields are required.");
      return;
    }

    try {
      const newStudent = createStudent(
        newFirstName,
        newLastName,
        newHostel,
        newRoomNo,
        newPhone,
        newDate,
        parseInt(newSlNo)
      );

      await studentRepo.addStudent(newStudent);

      setStudents((prev) => [newStudent, ...prev]);
      loadStudents();

      // Reset Form
      setNewSlNo("");
      setNewFirstName("");
      setNewLastName("");
      setNewHostel("");
      setNewRoomNo("");
      setNewPhone("");
      setNewDate(getTodayString());
      setModalVisible(false);

      Alert.alert("Success", "Student added successfully!");
    } catch (error) {
      Alert.alert(
        "Database Error",
        "Failed to save student. ID might already exist."
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fa" />
      <View style={styles.container}>
        {/* --- Header --- */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Students</Text>
            <Text style={styles.headerSubtitle}>
              {isLoading ? "Loading..." : `${students.length} Active Members`}
            </Text>
          </View>
          <View style={styles.statsCard}>
            <Text style={styles.statsLabel}>TOTAL DUE</Text>
            <Text style={styles.statsValue}>₹{totalDue.toLocaleString()}</Text>
          </View>
        </View>

        {/* --- Search --- */}
        <View style={styles.searchContainer}>
          <Ionicons
            name="search"
            size={20}
            color="#666"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Name, Sl No, Room..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* --- List --- */}
        <FlatList
          data={filteredStudents}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshing={isLoading}
          onRefresh={loadStudents}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() =>
                navigation.navigate("StudentDetail", { student: item })
              }
            >
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: getAvatarColor(item.firstName) },
                ]}
              >
                <Text style={styles.avatarText}>
                  {item.firstName[0]}
                  {item.lastName ? item.lastName[0] : ""}
                </Text>
              </View>

              <View style={styles.infoSection}>
                <Text style={styles.nameText}>
                  {item.firstName} {item.lastName}
                </Text>

                <View style={styles.row}>
                  {/* 1. ID Tag (New) */}
                  <View style={styles.idBadge}>
                    <Ionicons name="card-outline" size={10} color="#1976d2" />
                    <Text style={styles.idText}>ID: {item.slNo}</Text>
                  </View>

                  {/* 2. Room Tag */}
                  <View style={styles.roomBadge}>
                    <Ionicons name="home-outline" size={10} color="#555" />
                    <Text style={styles.roomText}>
                      {item.hostelName ? `${item.hostelName[0]}-` : ""}
                      {item.roomNo}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.amountSection}>
                {item.pending > 0 ? (
                  <>
                    <Text style={styles.pendingLabel}>Pending</Text>
                    <Text style={styles.pendingAmount}>₹{item.pending}</Text>
                  </>
                ) : (
                  <View style={styles.paidBadge}>
                    <Ionicons
                      name="checkmark-circle"
                      size={14}
                      color="#2e7d32"
                    />
                    <Text style={styles.paidText}>Paid</Text>
                  </View>
                )}
              </View>
            </Pressable>
          )}
        />

        {/* --- FAB --- */}
        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.8}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={32} color="#fff" />
        </TouchableOpacity>

        {/* --- Modal --- */}
        <Modal
          visible={isModalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setModalVisible(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.modalOverlay}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add New Student</Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close" size={24} color="#999" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {/* 0. Serial Number Row */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Serial Number (Sl. No)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. 1"
                    keyboardType="numeric"
                    value={newSlNo}
                    onChangeText={setNewSlNo}
                  />
                </View>

                {/* 1. Name Row */}
                <View style={styles.rowInput}>
                  <View
                    style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}
                  >
                    <Text style={styles.label}>First Name</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Rahul"
                      value={newFirstName}
                      onChangeText={setNewFirstName}
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                    <Text style={styles.label}>Last Name</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Sharma"
                      value={newLastName}
                      onChangeText={setNewLastName}
                    />
                  </View>
                </View>

                {/* 2. Address Row */}
                <View style={styles.rowInput}>
                  <View
                    style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}
                  >
                    <Text style={styles.label}>Hostel Name</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. Main Hostel"
                      value={newHostel}
                      onChangeText={setNewHostel}
                    />
                  </View>
                  <View
                    style={[styles.inputGroup, { flex: 0.5, marginLeft: 8 }]}
                  >
                    <Text style={styles.label}>Room No</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="101"
                      keyboardType="numeric"
                      value={newRoomNo}
                      onChangeText={setNewRoomNo}
                    />
                  </View>
                </View>

                {/* 3. Phone Row */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Phone Number</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="9876543210"
                    keyboardType="phone-pad"
                    value={newPhone}
                    onChangeText={setNewPhone}
                    maxLength={10}
                  />
                </View>

                {/* 4. Date & Fee */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Joining Date</Text>

                  <TouchableOpacity
                    style={[styles.input, { justifyContent: "center" }]}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          color: newDate ? "#333" : "#999",
                          fontSize: 16,
                        }}
                      >
                        {newDate || "Select Date"}
                      </Text>
                      <Ionicons
                        name="calendar-outline"
                        size={20}
                        color="#666"
                      />
                    </View>
                  </TouchableOpacity>

                  <Text style={styles.helperText}>
                    * Fee calculated till month end based on this date.
                  </Text>

                  {/* The Actual Picker Component */}
                  {showDatePicker && (
                    <DateTimePicker
                      testID="dateTimePicker"
                      value={new Date(newDate || Date.now())}
                      mode="date"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={handleDateChange}
                      maximumDate={new Date()} // Optional: Prevent future dates
                    />
                  )}
                </View>

                <View style={styles.feePreview}>
                  <Text style={styles.feePreviewLabel}>Calculated Fee:</Text>
                  <Text style={styles.feePreviewValue}>₹{previewFee}</Text>
                </View>

                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveStudent}
                >
                  <Text style={styles.saveBtnText}>Save Student</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

// --- Styles ---
const getAvatarColor = (name: string) => {
  const colors = ["#FFCDD2", "#C8E6C9", "#BBDEFB", "#E1BEE7", "#FFE0B2"];
  return colors[name.length % colors.length];
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  headerTitle: { fontSize: 28, fontWeight: "800", color: "#1a1a1a" },
  headerSubtitle: { fontSize: 14, color: "#666", marginTop: 2 },
  statsCard: { alignItems: "flex-end" },
  statsLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#888",
    letterSpacing: 1,
  },
  statsValue: { fontSize: 18, fontWeight: "700", color: "#d32f2f" },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 15,
    height: 45,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#eee",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 16, color: "#333" },
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#f0f0f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  avatar: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  avatarText: { fontSize: 16, fontWeight: "700", color: "#444" },
  infoSection: { flex: 1 },
  nameText: { fontSize: 16, fontWeight: "700", color: "#222", marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },

  // Tag Styles
  roomBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 8,
    marginBottom: 4,
  },
  roomText: { fontSize: 12, color: "#555", fontWeight: "500", marginLeft: 4 },

  // NEW ID BADGE STYLE
  idBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e3f2fd",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 8,
    marginBottom: 4,
  },
  idText: { fontSize: 12, color: "#1976d2", fontWeight: "600", marginLeft: 4 },

  dateText: { fontSize: 10, color: "#888" },
  amountSection: { alignItems: "flex-end" },
  pendingLabel: {
    fontSize: 11,
    color: "#d32f2f",
    fontWeight: "600",
    marginBottom: 2,
  },
  pendingAmount: { fontSize: 16, fontWeight: "700", color: "#d32f2f" },
  paidBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e8f5e9",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  paidText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2e7d32",
    marginLeft: 4,
  },

  fab: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#1976d2",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 30,
    maxHeight: "85%",
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: "700", color: "#333" },

  rowInput: { flexDirection: "row", marginBottom: 15 },
  inputGroup: { marginBottom: 15 },
  label: { fontSize: 14, fontWeight: "600", color: "#666", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: "#333",
    backgroundColor: "#f9f9f9",
  },
  helperText: {
    fontSize: 12,
    color: "#888",
    marginTop: 4,
    fontStyle: "italic",
  },

  feePreview: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#e3f2fd",
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
  },
  feePreviewLabel: { fontSize: 14, fontWeight: "600", color: "#1976d2" },
  feePreviewValue: { fontSize: 18, fontWeight: "700", color: "#1976d2" },

  saveBtn: {
    backgroundColor: "#1976d2",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 10,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
