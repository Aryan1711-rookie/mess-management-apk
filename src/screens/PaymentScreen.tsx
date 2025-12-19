import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  View, 
  Text, 
  FlatList, 
  StyleSheet, 
  TouchableOpacity, 
  Modal, 
  TextInput, 
  Platform, 
  StatusBar,
  Alert,
  KeyboardAvoidingView
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect, useRoute } from "@react-navigation/native";

// --- Database Imports ---
import { studentRepo } from "../db/repository/studentRepo";
import { paymentRepo, PaymentRecord } from "../db/repository/paymentRepo";
import { Student } from "../types/student";

export default function PaymentsScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  
  // --- Data State ---
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [step, setStep] = useState<1 | 2>(1); // Step 1: Select Student, Step 2: Enter Amount
  const [searchQuery, setSearchQuery] = useState("");
  
  // Payment Form State
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [payAmount, setPayAmount] = useState("");

  // --- 1. Load Data from DB ---
  const loadData = useCallback(async () => {
    try {
      const [studentList, paymentList] = await Promise.all([
        studentRepo.getAllStudents(),
        paymentRepo.getAllPayments()
      ]);
      setStudents(studentList);
      setPayments(paymentList);
    } catch (error) {
      console.error("Error loading payment data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // --- 2. Handle "Record Payment" from Detail Screen ---
  useEffect(() => {
    if (route.params?.prefillStudent) {
      const studentToPay = route.params.prefillStudent;
      setSelectedStudent(studentToPay);
      setStep(2); // Skip selection step
      setModalVisible(true);
      
      // Clear params so it doesn't loop
      navigation.setParams({ prefillStudent: null } as any);
    }
  }, [route.params]);

  // --- Derived State ---
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const term = searchQuery.toLowerCase();
      return (
        s.firstName.toLowerCase().includes(term) || 
        s.roomNo.includes(term) ||
        s.slNo.toString().includes(term)
      );
    });
  }, [students, searchQuery]);

  const pendingAfterPayment = useMemo(() => {
    if (!selectedStudent || !payAmount) return selectedStudent?.pending || 0;
    const amount = parseInt(payAmount) || 0;
    return selectedStudent.pending - amount;
  }, [selectedStudent, payAmount]);

  // --- Handlers ---

  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    setStep(2); 
  };

  const handleSavePayment = async () => {
    if (!selectedStudent || !payAmount) return;

    const amount = parseInt(payAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid positive number.");
      return;
    }

    if (amount > selectedStudent.pending) {
      Alert.alert(
        "Overpayment Warning", 
        "Amount exceeds pending balance. Proceed?", 
        [
          { text: "Cancel", style: "cancel" },
          { text: "Yes, Pay", onPress: () => processPayment(amount) }
        ]
      );
      return;
    }

    await processPayment(amount);
  };

  const processPayment = async (amount: number) => {
    if (!selectedStudent) return;

    try {
      const newPayment = {
        id: Date.now().toString(),
        studentId: selectedStudent.id,
        amount: amount,
        date: new Date().toISOString().split('T')[0],
      };

      await paymentRepo.addPayment(newPayment);
      await loadData(); // Refresh data

      handleClose();
      Alert.alert("Success", "Payment recorded successfully!");

    } catch (error) {
      Alert.alert("Error", "Failed to save payment.");
    }
  };

  const handleClose = () => {
    setModalVisible(false);
    setStep(1);
    setPayAmount("");
    setSelectedStudent(null);
    setSearchQuery("");
  };

  // --- Render Items ---

  const renderPaymentItem = ({ item }: { item: PaymentRecord }) => (
    <View style={styles.paymentCard}>
      <View style={styles.paymentIcon}>
         <Ionicons name="wallet" size={24} color="#2e7d32" />
      </View>
      <View style={styles.paymentInfo}>
        <Text style={styles.pName}>{item.studentName}</Text>
        <Text style={styles.pDate}>
            {item.date} • Room {item.roomNo}
        </Text>
      </View>
      <View style={styles.paymentAmount}>
        <Text style={styles.pAmountText}>+ ₹{item.amount}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fa" />
      <View style={styles.container}>
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Payments</Text>
          <View style={styles.statsChip}>
            <Text style={styles.statsText}>Total Rec: ₹{payments.reduce((acc, p) => acc + p.amount, 0).toLocaleString()}</Text>
          </View>
        </View>

        {/* Transaction History List */}
        <FlatList
          data={payments}
          keyExtractor={item => item.id}
          renderItem={renderPaymentItem}
          contentContainerStyle={styles.listContent}
          refreshing={isLoading}
          onRefresh={loadData}
          ListEmptyComponent={
            !isLoading ? (
                <View style={styles.emptyState}>
                <Ionicons name="receipt-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>No payments recorded yet.</Text>
                </View>
            ) : null
          }
        />

        {/* FAB */}
        <TouchableOpacity 
          style={styles.fab} 
          activeOpacity={0.8}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={32} color="#fff" />
          <Text style={styles.fabText}>Record Payment</Text>
        </TouchableOpacity>

        {/* --- ADD PAYMENT MODAL --- */}
        <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={handleClose}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {step === 1 ? "Select Student" : "Enter Amount"}
                </Text>
                <TouchableOpacity onPress={handleClose}>
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>

              {/* STEP 1: SELECT STUDENT */}
              {step === 1 && (
                <View style={{ flex: 1 }}>
                  <View style={styles.searchBox}>
                    <Ionicons name="search" size={20} color="#999" />
                    <TextInput 
                      style={styles.searchInput}
                      placeholder="Search name, room or sl no..."
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                    />
                  </View>
                  <FlatList
                    data={filteredStudents}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                      <TouchableOpacity style={styles.studentItem} onPress={() => handleSelectStudent(item)}>
                        <View style={styles.avatar}>
                          <Text style={styles.avatarText}>{item.firstName[0]}</Text>
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.studentName}>
                             <Text style={{color: '#1976d2'}}>#{item.slNo}</Text> {item.firstName} {item.lastName}
                          </Text>
                          <Text style={styles.studentRoom}>Room {item.roomNo} • Due: ₹{item.pending}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color="#ccc" />
                      </TouchableOpacity>
                    )}
                  />
                </View>
              )}

              {/* STEP 2: ENTER AMOUNT */}
              {step === 2 && selectedStudent && (
                <View>
                  <View style={styles.selectedStudentCard}>
                     <Text style={styles.ssLabel}>Paying for:</Text>
                     <Text style={styles.ssName}>
                        {selectedStudent.firstName} {selectedStudent.lastName} (Room {selectedStudent.roomNo})
                     </Text>
                  </View>

                  <View style={styles.balanceRow}>
                     <View>
                       <Text style={styles.balanceLabel}>Current Due</Text>
                       <Text style={styles.balanceValue}>₹{selectedStudent.pending}</Text>
                     </View>
                     <Ionicons name="arrow-forward" size={24} color="#999" />
                     <View>
                       <Text style={styles.balanceLabel}>Remaining</Text>
                       <Text style={[styles.balanceValue, { color: pendingAfterPayment < 0 ? 'red' : '#2e7d32' }]}>
                         ₹{pendingAfterPayment}
                       </Text>
                     </View>
                  </View>

                  <Text style={styles.inputLabel}>Amount Paid</Text>
                  <TextInput
                    style={styles.amountInput}
                    placeholder="e.g. 1500"
                    keyboardType="numeric"
                    value={payAmount}
                    onChangeText={setPayAmount}
                    autoFocus
                  />
                  
                  <View style={styles.actionButtons}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)}>
                      <Text style={styles.backBtnText}>Back</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.saveBtn} onPress={handleSavePayment}>
                      <Text style={styles.saveBtnText}>Confirm Payment</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f8f9fa" },
  container: { flex: 1 },
  
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: '#fff' },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#1a1a1a' },
  statsChip: { backgroundColor: '#e8f5e9', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statsText: { color: '#2e7d32', fontWeight: '700', fontSize: 12 },

  // List
  listContent: { padding: 16 },
  paymentCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 16, borderRadius: 16, marginBottom: 12, elevation: 1 },
  paymentIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e8f5e9', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  paymentInfo: { flex: 1 },
  pName: { fontSize: 16, fontWeight: '700', color: '#333' },
  pDate: { fontSize: 12, color: '#888' },
  paymentAmount: { alignItems: 'flex-end' },
  pAmountText: { fontSize: 16, fontWeight: '700', color: '#2e7d32' },
  
  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyText: { color: '#999', marginTop: 10 },

  // FAB
  fab: { position: 'absolute', bottom: 30, right: 20, flexDirection: 'row', backgroundColor: '#1976d2', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 30, alignItems: 'center', elevation: 6 },
  fabText: { color: '#fff', fontWeight: '700', marginLeft: 8 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, height: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#333' },

  // Step 1
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f5f5f5', paddingHorizontal: 12, borderRadius: 12, height: 45, marginBottom: 15 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 16 },
  studentItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e3f2fd', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { fontSize: 18, fontWeight: '700', color: '#1976d2' },
  studentName: { fontSize: 16, fontWeight: '600', color: '#333' },
  studentRoom: { fontSize: 13, color: '#666' },

  // Step 2
  selectedStudentCard: { backgroundColor: '#f5f5f5', padding: 15, borderRadius: 12, marginBottom: 20 },
  ssLabel: { fontSize: 12, color: '#666' },
  ssName: { fontSize: 16, fontWeight: '700', color: '#333', marginTop: 2 },
  
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30, paddingHorizontal: 10 },
  balanceLabel: { fontSize: 12, color: '#888', marginBottom: 4 },
  balanceValue: { fontSize: 24, fontWeight: '700', color: '#333' },

  inputLabel: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 10 },
  amountInput: { borderWidth: 2, borderColor: '#1976d2', borderRadius: 12, padding: 15, fontSize: 24, fontWeight: '700', color: '#1976d2', textAlign: 'center', marginBottom: 30 },

  actionButtons: { flexDirection: 'row', gap: 15 },
  backBtn: { flex: 1, padding: 15, borderRadius: 12, backgroundColor: '#f5f5f5', alignItems: 'center' },
  backBtnText: { fontWeight: '700', color: '#666' },
  saveBtn: { flex: 2, padding: 15, borderRadius: 12, backgroundColor: '#1976d2', alignItems: 'center' },
  saveBtnText: { fontWeight: '700', color: '#fff' },
});