import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { COLORS } from './theme';
import { RolContext } from './context';
import LoginScreen from './screens/LoginScreen';
import ReportListScreen from './screens/ReportListScreen';
import NewReportScreen from './screens/NewReportScreen';
import ReportDetailScreen from './screens/ReportDetailScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  const [user, setUser] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [rol, setRol] = useState(null); // null = todavía consultando

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      console.log('[AUTH] Usuario:', u ? u.email : 'sin sesión');
      setUser(u);
      if (!u) {
        setRol(null);
        setCargando(false);
      }
    });
    return unsub;
  }, []);

  // Consulta el rol en usuarios/{uid}. Sin documento o con error => solicitante
  useEffect(() => {
    if (!user) return undefined;
    const unsub = onSnapshot(
      doc(db, 'usuarios', user.uid),
      (snap) => {
        const r = snap.exists() && snap.data().rol === 'admin' ? 'admin' : 'solicitante';
        console.log('[ROL]', r);
        setRol(r);
        setCargando(false);
      },
      (err) => {
        console.log('[ROL] ERROR:', err.code);
        setRol('solicitante');
        setCargando(false);
      }
    );
    return unsub;
  }, [user]);

  if (cargando || (user && rol === null)) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: COLORS.fondo }}>
        <ActivityIndicator size="large" color={COLORS.rosa} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <RolContext.Provider value={rol || 'solicitante'}>
        <NavigationContainer>
          <Stack.Navigator
            screenOptions={{
              headerStyle: { backgroundColor: COLORS.rosa },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: COLORS.fondo },
            }}
          >
            {user ? (
              <>
                <Stack.Screen name="Reportes" component={ReportListScreen} options={{ headerShown: false }} />
                <Stack.Screen name="NuevoReporte" component={NewReportScreen} options={{ title: 'Nuevo reporte' }} />
                <Stack.Screen name="Detalle" component={ReportDetailScreen} options={{ title: 'Detalle del reporte' }} />
              </>
            ) : (
              <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </RolContext.Provider>
    </SafeAreaProvider>
  );
}
