import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useAuth } from "../../auth/AuthContext";
import { Button } from "../../components/ui/Button";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Logo } from "../../components/ui/Logo";
import { TextField } from "../../components/ui/TextField";
import { useTheme } from "../../theme/ThemeContext";
import type { AuthStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<AuthStackParamList, "Login">;

export function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const { colors } = useTheme();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = identifier.trim().length > 0 && password.length > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
    } catch (error) {
      Alert.alert(
        "Sign in failed",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.card}>
            <View style={styles.header}>
              <Logo style={styles.logo} />
              <CardTitle>Welcome back</CardTitle>
              <CardDescription>Sign in to your Signetix account</CardDescription>
            </View>

            <View style={styles.form}>
              <TextField
                label="Phone number or email"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder="+1234567890 or you@example.com"
                value={identifier}
                onChangeText={setIdentifier}
              />
              <TextField
                label="Password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <Button
                label="Sign in"
                onPress={handleSubmit}
                disabled={!canSubmit}
                loading={submitting}
              />
            </View>

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
                Don't have an account?{" "}
              </Text>
              <Text
                style={[styles.footerLink, { color: colors.foreground }]}
                onPress={() => navigation.navigate("Signup")}
              >
                Create one
              </Text>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 448,
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
  },
  logo: {
    marginBottom: 8,
  },
  form: {
    marginTop: 24,
    gap: 16,
  },
  footer: {
    marginTop: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: "500",
    textDecorationLine: "underline",
  },
});
