import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { COLORS, sombra } from '../theme';

const mensajeError = (code) => {
  switch (code) {
    case 'auth/invalid-email': return 'El correo no es válido.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Correo o contraseña incorrectos.';
    case 'auth/email-already-in-use': return 'Ese correo ya está registrado.';
    case 'auth/weak-password': return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/network-request-failed': return 'Sin conexión a internet.';
    default: return 'Error: ' + code;
  }
};

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [verPassword, setVerPassword] = useState(false);

  const entrar = async (registrar) => {
    if (!email.trim() || !password) {
      Alert.alert('Faltan datos', 'Escribe tu correo y contraseña.');
      return;
    }
    setCargando(true);
    try {
      if (registrar) {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        console.log('[LOGIN] Cuenta creada');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        console.log('[LOGIN] Acceso correcto');
      }
    } catch (e) {
      console.log('[LOGIN] ERROR:', e.code);
      Alert.alert('No se pudo continuar', mensajeError(e.code));
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.fondo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <View style={s.circuloGrande} />
      <View style={s.circuloPequeno} />

      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.logoContenedor}>
          <View style={s.logo}>
            <Feather name="tool" size={38} color="#FFFFFF" />
          </View>
          <View style={s.corazon}>
            <Feather name="heart" size={15} color={COLORS.rosa} />
          </View>
        </View>

        <Text style={s.titulo}>Reportes de Mantenimiento</Text>
        <Text style={s.subtitulo}>Reporta y da seguimiento de forma fácil y segura</Text>

        <View style={s.tarjeta}>
          <Text style={s.bienvenida}>Iniciar sesión</Text>
          <Text style={s.instruccion}>Ingresa tus datos para continuar</Text>

          <Text style={s.etiqueta}>Correo institucional</Text>
          <View style={s.inputContenedor}>
            <Feather name="mail" size={19} color={COLORS.rosa} />
            <TextInput
              style={s.input}
              placeholder="ejemplo@institucion.com"
              placeholderTextColor={COLORS.placeholder}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <Text style={s.etiqueta}>Contraseña</Text>
          <View style={s.inputContenedor}>
            <Feather name="lock" size={19} color={COLORS.rosa} />
            <TextInput
              style={s.input}
              placeholder="Tu contraseña"
              placeholderTextColor={COLORS.placeholder}
              secureTextEntry={!verPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setVerPassword(!verPassword)} hitSlop={10}
              accessibilityLabel={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
              <Feather name={verPassword ? 'eye-off' : 'eye'} size={19} color={COLORS.textoSuave} />
            </TouchableOpacity>
          </View>

          {cargando ? (
            <ActivityIndicator size="large" color={COLORS.rosa} style={{ marginTop: 22 }} />
          ) : (
            <>
              <TouchableOpacity style={s.botonPrincipal} onPress={() => entrar(false)} activeOpacity={0.85}>
                <Text style={s.botonPrincipalTxt}>Iniciar sesión</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.botonSecundario} onPress={() => entrar(true)} activeOpacity={0.85}>
                <Text style={s.botonSecundarioTxt}>Crear cuenta</Text>
              </TouchableOpacity>
            </>
          )}

          <View style={s.seguridad}>
            <Feather name="shield" size={15} color={COLORS.rosa} />
            <Text style={s.seguridadTxt}>Acceso seguro y protegido</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: COLORS.fondo, overflow: 'hidden' },
  circuloGrande: {
    position: 'absolute', top: -90, right: -90, width: 260, height: 260, borderRadius: 130,
    backgroundColor: COLORS.rosaSuave,
  },
  circuloPequeno: {
    position: 'absolute', bottom: -60, left: -60, width: 190, height: 190, borderRadius: 95,
    backgroundColor: '#F8C5DB', opacity: 0.55,
  },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  logoContenedor: { alignSelf: 'center', marginBottom: 18 },
  logo: {
    width: 84, height: 84, borderRadius: 26, backgroundColor: COLORS.rosa,
    justifyContent: 'center', alignItems: 'center', ...sombra, shadowColor: COLORS.rosa,
  },
  corazon: {
    position: 'absolute', right: -8, bottom: -6, backgroundColor: '#FFFFFF',
    borderRadius: 18, padding: 7, elevation: 4,
  },
  titulo: { fontSize: 24, fontWeight: '800', color: COLORS.texto, textAlign: 'center' },
  subtitulo: { fontSize: 13, color: COLORS.textoSuave, textAlign: 'center', marginTop: 6, marginBottom: 24 },
  tarjeta: { backgroundColor: COLORS.tarjeta, borderRadius: 24, padding: 22, ...sombra },
  bienvenida: { fontSize: 21, fontWeight: '800', color: COLORS.texto },
  instruccion: { fontSize: 13, color: COLORS.textoSuave, marginTop: 4, marginBottom: 20 },
  etiqueta: { fontSize: 13, fontWeight: '700', color: COLORS.textoMedio, marginBottom: 8 },
  inputContenedor: {
    height: 52, borderWidth: 1.3, borderColor: COLORS.rosaBorde, borderRadius: 13,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 16,
    backgroundColor: '#FFFAFC', gap: 10,
  },
  input: { flex: 1, fontSize: 14, color: COLORS.texto, paddingVertical: 8 },
  botonPrincipal: {
    backgroundColor: COLORS.rosa, paddingVertical: 15, borderRadius: 13, alignItems: 'center',
    marginTop: 8, elevation: 3,
  },
  botonPrincipalTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  botonSecundario: {
    backgroundColor: COLORS.rosaClaro, borderWidth: 1, borderColor: '#F2C4D9', paddingVertical: 14,
    borderRadius: 13, alignItems: 'center', marginTop: 12,
  },
  botonSecundarioTxt: { color: COLORS.rosaOscuro, fontSize: 14, fontWeight: '700' },
  seguridad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20 },
  seguridadTxt: { fontSize: 12, color: COLORS.textoSuave },
});
