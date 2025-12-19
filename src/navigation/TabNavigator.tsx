import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native"; // Import Platform
import AttendanceScreen from "../screens/AttendanceScreen";
import StudentScreen from "../screens/StudentScreen";
import PaymentScreen from "../screens/PaymentScreen";
import ReportScreen from "../screens/ReportScreen";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const Tab = createBottomTabNavigator();

export default function TabNavigator() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: "#1976d2",
        tabBarInactiveTintColor: "#777",
        tabBarStyle: {
          // FIX IS HERE:
          // 1. Base height (60) + The size of the system buttons (insets.bottom)
          height: 60 + (Platform.OS === 'android' ? insets.bottom : 0), 
          
          // 2. Add padding to push icons up above the system buttons
          paddingBottom: (Platform.OS === 'android' ? insets.bottom : 0) + 6,
          
          // Optional: On iOS, default safe area handling is usually fine, 
          // but you can apply similar logic if you want custom control.
          // For standard react-navigation on iOS, just removing the hardcoded height usually works,
          // but the above logic is safe for both.
          
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#f0f0f0',
          elevation: 5, 
        },
        tabBarIcon: ({ color, size }) => {
          if (route.name === "Attendance") {
            return (
              <MaterialIcons name="fact-check" size={size} color={color} />
            );
          }
          if (route.name === "Students") {
            return <Ionicons name="people" size={size} color={color} />;
          }
          if (route.name === "Payments") {
            return (
              <MaterialIcons name="payments" size={size} color={color} />
            );
          }
          if (route.name === "Reports") {
            return <Ionicons name="bar-chart" size={size} color={color} />;
          }
          return null;
        },
      })}
    >
      <Tab.Screen name="Attendance" component={AttendanceScreen} />
      <Tab.Screen name="Students" component={StudentScreen} />
      <Tab.Screen name="Payments" component={PaymentScreen} />
      <Tab.Screen name="Reports" component={ReportScreen} />
    </Tab.Navigator>
  );
}