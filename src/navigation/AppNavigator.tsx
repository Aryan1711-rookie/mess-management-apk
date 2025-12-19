import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import TabNavigator from "./TabNavigator";
import StudentDetailScreen from "../screens/StudentDetailScreen";

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Bottom Tabs */}
        <Stack.Screen name="Tabs" component={TabNavigator} />

        {/* Student Detail Screen */}
        <Stack.Screen
          name="StudentDetail"
          component={StudentDetailScreen}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
