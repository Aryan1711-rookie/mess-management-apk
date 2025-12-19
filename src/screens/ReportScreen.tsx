import React, { useState, useCallback } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  RefreshControl, 
  Dimensions, 
  Platform, 
  StatusBar 
} from "react-native";
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from "@react-navigation/native";
import { reportRepo, ReportData } from "../db/repository/reportRepo";

const { width } = Dimensions.get('window');

// --- Reusable Stat Card ---
const StatCard = ({ label, value, subLabel, color, icon }: any) => (
  <View style={[styles.card, { borderLeftColor: color, borderLeftWidth: 4 }]}>
    <View style={styles.cardHeader}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Ionicons name={icon} size={20} color={color} style={{ opacity: 0.7 }} />
    </View>
    <Text style={[styles.cardValue, { color }]}>{value}</Text>
    {subLabel && <Text style={styles.cardSub}>{subLabel}</Text>}
  </View>
);

export default function ReportsScreen() {
  const [data, setData] = useState<ReportData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadReport = useCallback(async () => {
    try {
      setRefreshing(true);
      const report = await reportRepo.getDashboardData();
      setData(report);
    } catch (e) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReport();
    }, [loadReport])
  );

  if (!data) return <View style={styles.center}><Text>Loading...</Text></View>;

  const { financials, meals } = data;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fa" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Monthly Overview</Text>
        <Text style={styles.headerDate}>{new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadReport} />}
      >
        
        {/* --- SECTION 1: TODAY'S OPERATIONS --- */}
        <Text style={styles.sectionTitle}>TODAY'S HEADCOUNT</Text>
        <View style={styles.row}>
          <View style={[styles.todayCard, { backgroundColor: '#FFF3E0' }]}>
            <Text style={styles.todayLabel}>LUNCH (AM)</Text>
            <Text style={[styles.todayValue, { color: '#F57C00' }]}>{meals.todayAM}</Text>
          </View>
          <View style={[styles.todayCard, { backgroundColor: '#E3F2FD' }]}>
            <Text style={styles.todayLabel}>DINNER (PM)</Text>
            <Text style={[styles.todayValue, { color: '#1976D2' }]}>{meals.todayPM}</Text>
          </View>
        </View>

        {/* --- SECTION 2: FINANCIAL HEALTH --- */}
        <Text style={styles.sectionTitle}>FINANCIAL HEALTH</Text>
        
        <View style={styles.row}>
          <StatCard 
            label="Collected" 
            value={`₹${financials.totalCollected.toLocaleString()}`} 
            color="#2E7D32" 
            icon="cash-outline" 
          />
          <StatCard 
            label="Pending Dues" 
            value={`₹${financials.totalPending.toLocaleString()}`} 
            color="#D32F2F" 
            icon="alert-circle-outline" 
          />
        </View>

        <View style={styles.progressContainer}>
            <View style={styles.progressLabelRow}>
                <Text style={styles.progressText}>
                    {financials.paidCount} Paid
                </Text>
                <Text style={styles.progressText}>
                    {financials.pendingCount} Pending
                </Text>
            </View>
            <View style={styles.progressBarBg}>
                <View style={[
                    styles.progressBarFill, 
                    { flex: financials.paidCount / (financials.paidCount + financials.pendingCount || 1) }
                ]} />
            </View>
        </View>

        {/* --- SECTION 3: MESS PERFORMANCE --- */}
        <Text style={styles.sectionTitle}>MESS CONSUMPTION</Text>
        
        <View style={styles.grid}>
            <View style={styles.gridItem}>
                <Text style={styles.gridValue}>{meals.monthTotal}</Text>
                <Text style={styles.gridLabel}>Total Meals Served</Text>
            </View>
            <View style={styles.gridItem}>
                <Text style={styles.gridValue}>{meals.totalExtras}</Text>
                <Text style={styles.gridLabel}>Extra Tiffins</Text>
            </View>
            <View style={styles.gridItem}>
                <Text style={[styles.gridValue, { color: '#D32F2F' }]}>{meals.totalCancelled}</Text>
                <Text style={styles.gridLabel}>Meals Wasted/Cancelled</Text>
            </View>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA", paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  
  header: { padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#eee' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1a1a1a' },
  headerDate: { fontSize: 14, color: '#666', marginTop: 2, fontWeight: '500' },

  scrollContent: { padding: 16 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#888', marginBottom: 10, marginTop: 10, letterSpacing: 1 },

  // Row & Cards
  row: { flexDirection: 'row', gap: 12, marginBottom: 15 },
  card: { flex: 1, backgroundColor: '#fff', padding: 16, borderRadius: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: {width:0, height:2} },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  cardLabel: { fontSize: 13, color: '#666', fontWeight: '600' },
  cardValue: { fontSize: 22, fontWeight: '800' },
  cardSub: { fontSize: 11, color: '#999', marginTop: 4 },

  // Today Cards
  todayCard: { flex: 1, padding: 20, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  todayLabel: { fontSize: 12, fontWeight: '700', color: '#555', marginBottom: 4 },
  todayValue: { fontSize: 32, fontWeight: '800' },

  // Progress Bar
  progressContainer: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 20, elevation: 1 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressText: { fontSize: 12, fontWeight: '600', color: '#555' },
  progressBarBg: { height: 10, backgroundColor: '#ffebee', borderRadius: 5, flexDirection: 'row', overflow: 'hidden' },
  progressBarFill: { backgroundColor: '#2E7D32', height: '100%' },

  // Grid Stats
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridItem: { width: (width - 44) / 3, backgroundColor: '#fff', padding: 12, borderRadius: 12, alignItems: 'center', elevation: 1 },
  gridValue: { fontSize: 20, fontWeight: '800', color: '#333', marginBottom: 4 },
  gridLabel: { fontSize: 10, color: '#666', textAlign: 'center', lineHeight: 14 },
});