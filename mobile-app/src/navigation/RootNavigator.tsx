import { ActivityIndicator, StyleSheet, View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { useAuth } from "../auth/AuthContext";
import { useTheme } from "../theme/ThemeContext";
import { LoginScreen } from "../screens/auth/LoginScreen";
import { SignupScreen } from "../screens/auth/SignupScreen";
import { VerifyEmailScreen } from "../screens/auth/VerifyEmailScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { ContactsScreen } from "../screens/ContactsScreen";
import { CallScreen } from "../screens/CallScreen";
import { RecognitionScreen } from "../screens/RecognitionScreen";
import type { AppStackParamList, AuthStackParamList } from "./types";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();

function AuthNavigator() {
  const { colors } = useTheme();
  return (
    <AuthStack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Signup" component={SignupScreen} />
    </AuthStack.Navigator>
  );
}

function AppNavigator() {
  const { session } = useAuth();
  const { colors } = useTheme();
  return (
    <AppStack.Navigator
      initialRouteName={session?.isVerified ? "Home" : "Verify"}
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <AppStack.Screen name="Home" component={HomeScreen} />
      <AppStack.Screen name="Contacts" component={ContactsScreen} />
      <AppStack.Screen name="Call" component={CallScreen} />
      <AppStack.Screen name="Recognition" component={RecognitionScreen} />
      <AppStack.Screen name="Verify" component={VerifyEmailScreen} />
    </AppStack.Navigator>
  );
}

export function RootNavigator() {
  const { isAuthenticated, isHydrating } = useAuth();
  const { colors } = useTheme();

  if (isHydrating) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return isAuthenticated ? <AppNavigator /> : <AuthNavigator />;
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
