import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { 
  View, Text, StyleSheet, Pressable, FlatList, 
  Platform, StatusBar, Modal, TouchableOpacity, Alert, TextInput
} from "react-native";
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from "react-native-safe-area-context";  
import { useFocusEffect } from "@react-navigation/native";

// --- DB Imports ---
import { studentRepo } from "../db/repository/studentRepo";
import { attendanceRepo, debugCheckAttendance } from "../db/repository/attendanceRepo"; 
import { Student } from "../types/student";
import { AttendanceStatus } from "../types/attendance"; 

type MealType = "AM" | "PM";

// --- DATE HELPERS ---
const formatDateKey = (date: Date) => date.toISOString().split('T')[0];

const getDaysInMonth = (year: number, month: number) => {
  const date = new Date(year, month, 1);
  const days = [];
  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
};

// --- COMPONENT: STUDENT BOX ---
const StudentBox = React.memo(({ 
  id, 
  label, 
  status, 
  themeColor, 
  isPm, // NEW PROP
  onPress, 
  onLongPress 
}: {
  id: string,
  label: string,
  status: AttendanceStatus | undefined,
  themeColor: string,
  isPm: boolean,
  onPress: (id: string) => void,
  onLongPress: (id: string) => void
}) => {
  const isPresent = status === "PRESENT";
  const isCancelled = status === "CANCELLED";

  // Dynamic Backgrounds for Empty State
  const emptyBg = isPm ? "#1e1e1e" : "#fff";
  const emptyBorder = isPm ? "#333" : "#eee";
  const emptyText = isPm ? "#888" : "#444";

  return (
    <Pressable
      style={({ pressed }) => [
        styles.box,
        // Default State (Dynamic Dark/Light)
        { backgroundColor: emptyBg, borderColor: emptyBorder },
        
        // Active States overrides
        isPresent && { backgroundColor: themeColor, borderColor: themeColor },
        isCancelled && { backgroundColor: isPm ? '#3e2723' : '#ffebee', borderColor: '#ef9a9a', borderWidth: 2 },
        
        pressed && styles.pressedBox
      ]}
      onPress={() => onPress(id)}
      onLongPress={() => onLongPress(id)}
      delayLongPress={250} 
    >
      <Text style={[
        styles.boxText, 
        { color: emptyText }, // Default text color
        isPresent && styles.activeBoxText,
        isCancelled && styles.cancelledBoxText
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}, (prev, next) => {
  return prev.status === next.status && prev.themeColor === next.themeColor && prev.isPm === next.isPm;
});

// --- COMPONENT: MONTH PICKER ---
const MonthPicker = ({ 
  visible, currentDate, onClose, onSelect, isPm 
}: { 
  visible: boolean; currentDate: Date; onClose: () => void; onSelect: (date: Date) => void; isPm: boolean 
}) => {
  const [year, setYear] = useState(currentDate.getFullYear());
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  
  // Theme Colors for Modal
  const modalBg = isPm ? "#1e1e1e" : "#fff";
  const textColor = isPm ? "#fff" : "#333";
  const arrowColor = isPm ? "#fff" : "#333";
  const monthBtnBg = isPm ? "#333" : "#f5f5f5";

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setYear(y => y - 1)} style={styles.modalArrow}>
              <Ionicons name="chevron-back" size={24} color={arrowColor} />
            </TouchableOpacity>
            <Text style={[styles.modalYearText, { color: textColor }]}>{year}</Text>
            <TouchableOpacity onPress={() => setYear(y => y + 1)} style={styles.modalArrow}>
              <Ionicons name="chevron-forward" size={24} color={arrowColor} />
            </TouchableOpacity>
          </View>
          <View style={styles.monthsGrid}>
            {months.map((m, index) => (
              <TouchableOpacity 
                key={m} 
                style={[
                    styles.monthBtn, 
                    { backgroundColor: monthBtnBg },
                    (year === currentDate.getFullYear() && index === currentDate.getMonth()) && styles.activeMonthBtn
                ]}
                onPress={() => { onSelect(new Date(year, index, 1)); onClose(); }}
              >
                <Text style={[
                    styles.monthText, 
                    { color: textColor },
                    (year === currentDate.getFullYear() && index === currentDate.getMonth()) && styles.activeMonthText
                ]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeBtnText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

export default function AttendanceScreen() {
  const [meal, setMeal] = useState<MealType>("AM");
  const [students, setStudents] = useState<Student[]>([]);
  
  // THEME CONSTANTS
  const isPm = meal === "PM";
  const bgColor = isPm ? "#000000" : "#f8f9fa";
  const cardColor = isPm ? "#1e1e1e" : "#fff";
  const textColor = isPm ? "#ffffff" : "#333333";
  const subTextColor = isPm ? "#aaaaaa" : "#666666";
  const themeColor = isPm ? "#2196f3" : "#f57c00"; // Blue for Night, Orange for Day

  const [viewDate, setViewDate] = useState(new Date()); 
  const [selectedDate, setSelectedDate] = useState<string>(formatDateKey(new Date()));
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showExtrasModal, setShowExtrasModal] = useState(false);
  const [extrasInput, setExtrasInput] = useState("");
  const [history, setHistory] = useState<Record<string, any>>({});

  // 1. Load Data
  const loadData = useCallback(async () => {
    try {
      const studentData = await studentRepo.getAllStudents();
      setStudents(studentData);
      const { attendance, extras } = await attendanceRepo.getAttendanceByMonth(viewDate.getFullYear(), viewDate.getMonth());
      
      const newHistory: Record<string, any> = {};
      attendance.forEach((record: any) => {
        if (!newHistory[record.date]) newHistory[record.date] = { AM: {}, PM: {}, extras: { AM: 0, PM: 0 } };
        if (!newHistory[record.date][record.meal_type]) newHistory[record.date][record.meal_type] = {};
        newHistory[record.date][record.meal_type][record.student_id] = record.status;
      });
      extras.forEach((record: any) => {
        if (!newHistory[record.date]) newHistory[record.date] = { AM: {}, PM: {}, extras: { AM: 0, PM: 0 } };
        if (!newHistory[record.date].extras) newHistory[record.date].extras = { AM: 0, PM: 0 };
        newHistory[record.date].extras[record.meal] = record.count;
      });
      setHistory(newHistory);
    } catch (e) { console.error(e); }
  }, [viewDate]); 

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const daysInMonth = useMemo(() => getDaysInMonth(viewDate.getFullYear(), viewDate.getMonth()), [viewDate]);
  const dateListRef = useRef<FlatList>(null);
  
  useEffect(() => {
    const index = daysInMonth.findIndex(d => formatDateKey(d) === selectedDate);
    if (index !== -1 && dateListRef.current) {
      setTimeout(() => dateListRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 }), 300);
    }
  }, [viewDate, selectedDate]); 

  const handlePress = useCallback(async (id: string) => {
    const dateKey = selectedDate; 
    let newStatus: AttendanceStatus | undefined;
    setHistory((prev) => {
      const prevDay = prev[dateKey] || { AM: {}, PM: {}, extras: { AM: 0, PM: 0 } };
      const prevMeal = prevDay[meal] || {};
      const currentStatus = prevMeal[id];
      if (currentStatus === "PRESENT") newStatus = undefined;
      else newStatus = "PRESENT";
      const newMeal = { ...prevMeal };
      if (newStatus === undefined) delete newMeal[id];
      else newMeal[id] = newStatus;
      return { ...prev, [dateKey]: { ...prevDay, [meal]: newMeal } };
    });
    const dbId = `${id}_${dateKey}_${meal}`;
    if (newStatus) await attendanceRepo.markAttendance({ id: dbId, studentId: id, date: dateKey, meal: meal, status: newStatus });
    else await attendanceRepo.removeAttendance(dbId);
  }, [selectedDate, meal]);

  const handleLongPress = useCallback(async (id: string) => {
    const dateKey = selectedDate;
    let newStatus: AttendanceStatus | undefined;
    setHistory((prev) => {
      const prevDay = prev[dateKey] || { AM: {}, PM: {}, extras: { AM: 0, PM: 0 } };
      const prevMeal = prevDay[meal] || {};
      const currentStatus = prevMeal[id];
      if (currentStatus === "CANCELLED") newStatus = undefined;
      else newStatus = "CANCELLED";
      const newMeal = { ...prevMeal };
      if (newStatus === undefined) delete newMeal[id];
      else newMeal[id] = newStatus;
      return { ...prev, [dateKey]: { ...prevDay, [meal]: newMeal } };
    });
    const dbId = `${id}_${dateKey}_${meal}`;
    if (newStatus) await attendanceRepo.markAttendance({ id: dbId, studentId: id, date: dateKey, meal: meal, status: newStatus });
    else await attendanceRepo.removeAttendance(dbId);
  }, [selectedDate, meal]);

  const handleSaveExtras = async () => {
    const count = parseInt(extrasInput);
    if (isNaN(count) || count < 0) { Alert.alert("Invalid", "Please enter a valid number"); return; }
    setHistory(prev => {
        const dateKey = selectedDate;
        const prevDay = prev[dateKey] || { AM: {}, PM: {}, extras: { AM: 0, PM: 0 } };
        const prevExtras = prevDay.extras || { AM: 0, PM: 0 };
        return { ...prev, [dateKey]: { ...prevDay, extras: { ...prevExtras, [meal]: count } } };
    });
    try { await attendanceRepo.saveExtras(selectedDate, meal, count); } catch (e) { console.error(e); }
    setShowExtrasModal(false); setExtrasInput("");
  };

  const currentRecord = history[selectedDate]?.[meal] || {};
  const currentExtras = history[selectedDate]?.extras?.[meal] || 0;
  
  const cancelledCount = Object.values(currentRecord).filter(s => s === "CANCELLED").length;
  const presentCount = students.length - cancelledCount;

  return (
    <SafeAreaProvider style={[styles.safeArea, { backgroundColor: bgColor }]}>
      <StatusBar barStyle={isPm ? "light-content" : "dark-content"} backgroundColor={bgColor} />
      <View style={[styles.container, { backgroundColor: bgColor }]}>
        
        {/* Month Header */}
        <View style={[styles.monthHeaderContainer, { backgroundColor: isPm ? '#121212' : '#fff' }]}>
          <TouchableOpacity onPress={() => setShowMonthPicker(true)} style={styles.monthSelector}>
              <Text style={[styles.monthTitle, { color: textColor }]}>
                {viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </Text>
              <Ionicons name="chevron-down" size={20} color={textColor} style={{marginLeft: 6}} />
          </TouchableOpacity>
        </View>

        {/* Days Scroller */}
        <View style={[styles.calendarContainer, { backgroundColor: isPm ? '#121212' : '#fff', borderBottomColor: isPm ? '#333' : '#eee' }]}>
          <FlatList
            ref={dateListRef} data={daysInMonth} horizontal showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => formatDateKey(item)}
            getItemLayout={(_, index) => ({ length: 70, offset: 70 * index, index })}
            contentContainerStyle={styles.calendarContent}
            renderItem={({ item }) => {
              const dateKey = formatDateKey(item);
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === formatDateKey(new Date());
              const dayData = history[dateKey];
              const hasData = dayData && (Object.keys(dayData.AM || {}).length > 0 || Object.keys(dayData.PM || {}).length > 0);
              
              // Dynamic Bubble Colors
              const bubbleBg = isSelected ? themeColor : (isPm ? '#333' : '#f5f5f5');
              const dayTextColor = isSelected ? '#fff' : (isPm ? '#aaa' : '#888');
              const dateTextColor = isSelected ? '#fff' : (isPm ? '#fff' : '#333');

              return (
                <Pressable 
                  onPress={() => setSelectedDate(dateKey)}
                  style={[
                    styles.dateBubble,
                    { backgroundColor: bubbleBg, borderColor: isToday && !isSelected ? (isPm ? '#fff' : '#999') : 'transparent', borderWidth: isToday && !isSelected ? 1 : 0 }
                  ]}
                >
                  <Text style={[styles.dayText, { color: dayTextColor }]}>{item.toLocaleDateString('en-US', { weekday: 'short' })}</Text>
                  <Text style={[styles.dateText, { color: dateTextColor }]}>{item.getDate()}</Text>
                  {hasData && (<View style={[styles.dot, { backgroundColor: isSelected ? '#fff' : '#888' }]} />)}
                </Pressable>
              );
            }}
          />
        </View>

        {/* Main Content */}
        <View style={styles.contentArea}>
           <View style={styles.header}>
             <View style={{flexDirection: 'row', alignItems: 'center'}}>
                 <View style={[styles.toggleContainer, { backgroundColor: isPm ? '#333' : '#e0e0e0' }]}>
                    {(["AM", "PM"] as const).map((m) => {
                        const isActive = meal === m;
                        return (
                        <Pressable key={m} 
                            style={[
                                styles.toggleBtn, 
                                isActive && { backgroundColor: isPm ? '#000' : '#fff', elevation: 1 }
                            ]} 
                            onPress={() => setMeal(m)}
                        >
                            <Text style={[styles.toggleText, isActive && { color: textColor }, !isActive && { color: subTextColor }]}>{m}</Text>
                        </Pressable>
                        );
                    })}
                 </View>
                 <TouchableOpacity style={[styles.addExtraBtn, { backgroundColor: isPm ? '#333' : '#eee' }]} onPress={() => { setExtrasInput(currentExtras > 0 ? currentExtras.toString() : ""); setShowExtrasModal(true); }}>
                     <Ionicons name="add" size={20} color={textColor} />
                 </TouchableOpacity>
             </View>

             <View style={styles.statsContainer}>
               <Text style={[styles.statText, { color: themeColor }]}>P: {presentCount}</Text>
               <Text style={[styles.statText, { color: '#d32f2f', marginLeft: 8 }]}>C: {cancelledCount}</Text>
               <Text style={[styles.statText, { color: subTextColor, marginLeft: 8 }]}>E: {currentExtras}</Text>
             </View>
           </View>

           {students.length === 0 ? (
               <View style={styles.emptyState}><Text style={{color: subTextColor}}>No students found.</Text></View>
           ) : (
                <FlatList
                    data={students}
                    keyExtractor={(item) => item.id.toString()}
                    numColumns={4}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.gridContainer}
                    columnWrapperStyle={styles.rowWrapper}
                    initialNumToRender={20} maxToRenderPerBatch={20} windowSize={5}
                    renderItem={({ item }) => (
                        <StudentBox
                        id={item.id} label={item.slNo.toString()} status={currentRecord[item.id]} 
                        themeColor={themeColor} isPm={isPm}
                        onPress={handlePress} onLongPress={handleLongPress}
                        />
                    )}
                />
           )}
        </View>

        <MonthPicker visible={showMonthPicker} currentDate={viewDate} onClose={() => setShowMonthPicker(false)} onSelect={(d) => { setViewDate(d); setSelectedDate(formatDateKey(d)); }} isPm={isPm} />

        <Modal visible={showExtrasModal} transparent animationType="fade" onRequestClose={() => setShowExtrasModal(false)}>
            <View style={styles.modalOverlay}>
                <View style={[styles.modalContentSmall, { backgroundColor: isPm ? '#222' : '#fff' }]}>
                    <Text style={[styles.modalTitleSmall, { color: textColor }]}>Add Extras (No Name)</Text>
                    <Text style={[styles.modalSubTitle, { color: subTextColor }]}>How many extra meals for {meal}?</Text>
                    <TextInput 
                        style={[styles.extraInput, { backgroundColor: isPm ? '#333' : '#fff', color: textColor, borderColor: isPm ? '#444' : '#ddd' }]} 
                        placeholder="e.g. 5" placeholderTextColor="#888" keyboardType="numeric" value={extrasInput} onChangeText={setExtrasInput} autoFocus 
                    />
                    <View style={styles.modalActions}>
                        <TouchableOpacity onPress={() => setShowExtrasModal(false)} style={[styles.cancelBtn, { backgroundColor: isPm ? '#333' : '#f5f5f5' }]}>
                            <Text style={[styles.cancelText, { color: subTextColor }]}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={handleSaveExtras} style={[styles.saveBtn, { backgroundColor: themeColor }]}>
                            <Text style={styles.saveText}>Save</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>

      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0 },
  container: { flex: 1 },
  monthHeaderContainer: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 5 },
  monthSelector: { flexDirection: 'row', alignItems: 'center' },
  monthTitle: { fontSize: 22, fontWeight: '800' },
  calendarContainer: { paddingVertical: 10, borderBottomWidth: 1, height: 95 },
  calendarContent: { paddingHorizontal: 16 },
  dateBubble: { width: 55, height: 65, borderRadius: 12, marginRight: 8, justifyContent: 'center', alignItems: 'center' },
  todayBubble: { borderWidth: 1 },
  dayText: { fontSize: 11, marginBottom: 2, textTransform: 'uppercase' },
  dateText: { fontSize: 18, fontWeight: '700' },
  activeDateText: { color: '#fff' },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 4 },
  contentArea: { flex: 1, paddingHorizontal: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 15 },
  toggleContainer: { flexDirection: "row", borderRadius: 8, padding: 3, width: 100 },
  toggleBtn: { flex: 1, paddingVertical: 6, borderRadius: 6, alignItems: "center" },
  toggleText: { fontWeight: "600", fontSize: 13 },
  addExtraBtn: { marginLeft: 10, width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  statsContainer: { flexDirection: 'row', alignItems: 'center' },
  statText: { fontSize: 16, fontWeight: '700' },
  gridContainer: { paddingBottom: 30 },
  rowWrapper: { justifyContent: 'space-between', marginBottom: 10 },
  box: { width: "23%", aspectRatio: 1, borderRadius: 12, borderWidth: 1, justifyContent: "center", alignItems: "center", elevation: 1 },
  pressedBox: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  boxText: { fontSize: 18, fontWeight: "600" },
  activeBoxText: { color: "#fff", fontWeight: '800' },
  cancelledBoxText: { color: "#d32f2f", fontWeight: '800' },
  emptyState: { alignItems: 'center', marginTop: 50 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '85%', borderRadius: 20, padding: 20, alignItems: 'center' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 20 },
  modalArrow: { padding: 10 },
  modalYearText: { fontSize: 20, fontWeight: '700' },
  monthsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  monthBtn: { width: '30%', paddingVertical: 12, marginBottom: 10, borderRadius: 8, alignItems: 'center' },
  activeMonthBtn: { backgroundColor: '#1976d2' }, // We can keep blue for year picker or make it dynamic if preferred
  monthText: { fontWeight: '600' },
  activeMonthText: { color: '#fff' },
  closeBtn: { marginTop: 10, padding: 10 },
  closeBtnText: { color: '#666', fontSize: 16 },
  modalContentSmall: { width: '80%', borderRadius: 16, padding: 20, alignItems: 'center' },
  modalTitleSmall: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  modalSubTitle: { fontSize: 14, marginBottom: 15 },
  extraInput: { borderWidth: 1, borderRadius: 8, width: '100%', padding: 10, fontSize: 18, textAlign: 'center', marginBottom: 20 },
  modalActions: { flexDirection: 'row', width: '100%', justifyContent: 'space-between', gap: 10 },
  cancelBtn: { flex: 1, padding: 12, alignItems: 'center', borderRadius: 8 },
  cancelText: { fontWeight: '600' },
  saveBtn: { flex: 1, padding: 12, alignItems: 'center', borderRadius: 8 },
  saveText: { color: '#fff', fontWeight: '600' }
});