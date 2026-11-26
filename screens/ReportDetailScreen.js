import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Image, StyleSheet, Alert, ScrollView,
  ActivityIndicator, Linking, Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import MapView, { Marker } from 'react-native-maps';
import { doc, onSnapshot, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { COLORS, ESTADOS, LISTA_ESTADOS, sombra, formatoFecha } from '../theme';
import { useRol } from '../context';

const ANCHO = Dimensions.get('window').width;

function Seccion({ titulo, icono, children }) {
  return (
    <View style={s.seccion}>
      <View style={s.seccionCab}>
        <View style={s.seccionIcono}><Feather name={icono} size={16} color={COLORS.rosa} /></View>
        <Text style={s.seccionTitulo}>{titulo}</Text>
      </View>
      {children}
    </View>
  );
}

export default function ReportDetailScreen({ route }) {
  const { id } = route.params;
  const rol = useRol();
  const esAdmin = rol === 'admin';
  const insets = useSafeAreaInsets();

  const [reporte, setReporte] = useState(null);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  // Controles del administrador
  const [nuevoEstado, setNuevoEstado] = useState(null);
  const [nota, setNota] = useState('');
  const [fotoSol, setFotoSol] = useState(null);
  const [procesando, setProcesando] = useState(false);

  // Controles del solicitante
  const [motivo, setMotivo] = useState('');
  const [mostrarReabrir, setMostrarReabrir] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'reportes', id),
      (snap) => {
        if (!snap.exists()) { setError('El reporte ya no existe.'); return; }
        setReporte({ id: snap.id, ...snap.data() });
      },
      (err) => { console.log('[DETALLE] ERROR:', err.code); setError('No se pudo cargar el reporte.'); }
    );
    return unsub;
  }, [id]);

  useEffect(() => {
    if (reporte && nuevoEstado === null) setNuevoEstado(reporte.estado);
  }, [reporte, nuevoEstado]);

  if (error) {
    return <View style={s.centro}><Text style={s.errorTxt}>{error}</Text></View>;
  }
  if (!reporte) {
    return <View style={s.centro}><ActivityIndicator size="large" color={COLORS.rosa} /></View>;
  }

  const fotos = reporte.fotos && reporte.fotos.length ? reporte.fotos : (reporte.foto ? [reporte.foto] : []);
  const est = ESTADOS[reporte.estado] || { color: '#777', icono: 'help-circle' };
  const historial = [...(reporte.historial || [])].sort((a, b) => b.fecha - a.fecha);
  const tieneGps = reporte.lat != null && reporte.lng != null;

  const elegirFotoSolucion = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (res.canceled) return;
      setProcesando(true);
      const r = await ImageManipulator.manipulateAsync(
        res.assets[0].uri,
        [{ resize: { width: 640 } }],
        { compress: 0.45, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      setFotoSol('data:image/jpeg;base64,' + r.base64);
    } catch (e) {
      console.log('[DETALLE] ERROR foto solución:', e.message);
      Alert.alert('Error', 'No se pudo procesar la foto.');
    } finally {
      setProcesando(false);
    }
  };

  const tomarFotoSolucion = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso de cámara denegado', 'Puedes elegir una foto de la galería.');
      return;
    }
    try {
      const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (res.canceled) return;
      setProcesando(true);
      const r = await ImageManipulator.manipulateAsync(
        res.assets[0].uri,
        [{ resize: { width: 640 } }],
        { compress: 0.45, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      setFotoSol('data:image/jpeg;base64,' + r.base64);
    } catch (e) {
      console.log('[DETALLE] ERROR cámara:', e.message);
      Alert.alert('Error', 'No se pudo abrir la cámara.');
    } finally {
      setProcesando(false);
    }
  };

  // Administrador: cambia estado, agrega nota y foto de solución
  const guardarAdmin = async () => {
    const cambioEstado = nuevoEstado !== reporte.estado;
    if (!cambioEstado && !nota.trim() && !fotoSol) {
      Alert.alert('Sin cambios', 'Cambia el estado, agrega una nota o sube una foto.');
      return;
    }
    setGuardando(true);
    try {
      const datos = {
        estado: nuevoEstado,
        historial: arrayUnion({
          estado: nuevoEstado,
          nota: nota.trim() || (cambioEstado ? 'Cambio de estado' : 'Nota del administrador'),
          por: auth.currentUser.email,
          fecha: Date.now(),
        }),
        updatedAt: serverTimestamp(),
      };
      if (fotoSol) datos.fotoSolucion = fotoSol;
      // Si cambia el estado, la confirmación anterior ya no aplica
      if (cambioEstado) datos.confirmado = null;
      await updateDoc(doc(db, 'reportes', id), datos);
      setNota('');
      setFotoSol(null);
      Alert.alert('Listo', 'Reporte actualizado.');
    } catch (e) {
      console.log('[DETALLE] ERROR guardar:', e.code, e.message);
      Alert.alert('No se pudo guardar', e.code || e.message);
    } finally {
      setGuardando(false);
    }
  };

  // Solicitante: confirma que quedó resuelto
  const confirmar = async () => {
    setGuardando(true);
    try {
      await updateDoc(doc(db, 'reportes', id), {
        estado: 'Resuelto',
        confirmado: true,
        historial: arrayUnion({
          estado: 'Resuelto',
          nota: 'El solicitante confirmó que quedó resuelto',
          por: auth.currentUser.email,
          fecha: Date.now(),
        }),
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      console.log('[DETALLE] ERROR confirmar:', e.code, e.message);
      Alert.alert('No se pudo confirmar', e.code || e.message);
    } finally {
      setGuardando(false);
    }
  };

  // Solicitante: indica que el problema sigue
  const reabrir = async () => {
    if (!motivo.trim()) {
      Alert.alert('Falta el motivo', 'Cuéntanos qué sigue mal.');
      return;
    }
    setGuardando(true);
    try {
      await updateDoc(doc(db, 'reportes', id), {
        estado: 'En proceso',
        confirmado: null,
        historial: arrayUnion({
          estado: 'En proceso',
          nota: 'Reabierto por el solicitante: ' + motivo.trim(),
          por: auth.currentUser.email,
          fecha: Date.now(),
        }),
        updatedAt: serverTimestamp(),
      });
      setMotivo('');
      setMostrarReabrir(false);
      setNuevoEstado(null);
    } catch (e) {
      console.log('[DETALLE] ERROR reabrir:', e.code, e.message);
      Alert.alert('No se pudo reabrir', e.code || e.message);
    } finally {
      setGuardando(false);
    }
  };

  const abrirMapa = () =>
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${reporte.lat},${reporte.lng}`);

  const puedeConfirmar = !esAdmin && reporte.estado === 'Resuelto' && reporte.confirmado !== true;

  return (
    <ScrollView style={s.pantalla} contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom + 30 }]}
      keyboardShouldPersistTaps="handled">
      <StatusBar style="light" />

      <View style={s.tarjeta}>
        <View style={s.filaTitulo}>
          <Text style={s.titulo}>{reporte.titulo}</Text>
          <View style={[s.badge, { backgroundColor: est.color }]}>
            <Feather name={est.icono} size={12} color="#FFFFFF" />
            <Text style={s.badgeTxt}>{reporte.estado}</Text>
          </View>
        </View>
        <Text style={s.desc}>{reporte.descripcion}</Text>
        <View style={s.filaMeta}>
          <Feather name="map-pin" size={13} color={COLORS.rosa} />
          <Text style={s.meta}>{reporte.ubicacionTexto || 'Sin lugar'}</Text>
        </View>
        {esAdmin && (
          <View style={s.filaMeta}>
            <Feather name="user" size={13} color={COLORS.rosa} />
            <Text style={s.meta}>{reporte.userEmail}</Text>
          </View>
        )}
        <View style={s.filaMeta}>
          <Feather name="calendar" size={13} color={COLORS.rosa} />
          <Text style={s.meta}>{formatoFecha(reporte.createdAt, true)}</Text>
        </View>
        {reporte.confirmado === true && (
          <View style={s.confirmadoChip}>
            <Feather name="check-circle" size={15} color={COLORS.verde} />
            <Text style={s.confirmadoTxt}>Confirmado por el solicitante</Text>
          </View>
        )}
      </View>

      {fotos.length > 0 && (
        <Seccion titulo={`Evidencia (${fotos.length})`} icono="camera">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {fotos.map((f, i) => (
              <Image key={i} source={{ uri: f }} style={s.fotoGrande} />
            ))}
          </ScrollView>
        </Seccion>
      )}

      {tieneGps && (
        <Seccion titulo="Ubicación" icono="map-pin">
          <MapView
            style={s.mapa}
            initialRegion={{
              latitude: reporte.lat, longitude: reporte.lng, latitudeDelta: 0.004, longitudeDelta: 0.004,
            }}
          >
            <Marker coordinate={{ latitude: reporte.lat, longitude: reporte.lng }} title={reporte.titulo} />
          </MapView>
          <TouchableOpacity style={s.btnSec} onPress={abrirMapa} activeOpacity={0.85}>
            <Feather name="external-link" size={16} color={COLORS.rosaOscuro} />
            <Text style={s.btnSecTxt}>Abrir en Google Maps</Text>
          </TouchableOpacity>
        </Seccion>
      )}

      {reporte.fotoSolucion && (
        <Seccion titulo="Foto de la solución" icono="check-square">
          <Image source={{ uri: reporte.fotoSolucion }} style={s.fotoSolucion} />
        </Seccion>
      )}

      {puedeConfirmar && (
        <Seccion titulo="¿Quedó resuelto?" icono="help-circle">
          <Text style={s.texto}>El administrador marcó este reporte como resuelto. Confirma si ya quedó bien.</Text>
          {guardando ? (
            <ActivityIndicator color={COLORS.rosa} style={{ marginTop: 14 }} />
          ) : (
            <>
              <TouchableOpacity style={s.btnVerde} onPress={confirmar} activeOpacity={0.85}>
                <Feather name="check" size={18} color="#FFFFFF" />
                <Text style={s.btnPrimTxt}>Sí, quedó resuelto</Text>
              </TouchableOpacity>
              {!mostrarReabrir ? (
                <TouchableOpacity style={s.btnSec} onPress={() => setMostrarReabrir(true)} activeOpacity={0.85}>
                  <Feather name="rotate-ccw" size={16} color={COLORS.rosaOscuro} />
                  <Text style={s.btnSecTxt}>Aún no está resuelto</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ marginTop: 12 }}>
                  <TextInput style={[s.input, { height: 80 }]} multiline placeholder="¿Qué sigue mal?"
                    placeholderTextColor={COLORS.placeholder} value={motivo} onChangeText={setMotivo} />
                  <TouchableOpacity style={s.btnPrim} onPress={reabrir} activeOpacity={0.85}>
                    <Text style={s.btnPrimTxt}>Reabrir reporte</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </Seccion>
      )}

      {esAdmin && (
        <Seccion titulo="Actualizar reporte" icono="edit-3">
          <Text style={s.etiqueta}>Estado</Text>
          <View style={s.fila}>
            {LISTA_ESTADOS.map((e) => {
              const activo = nuevoEstado === e;
              return (
                <TouchableOpacity key={e} onPress={() => setNuevoEstado(e)} activeOpacity={0.85}
                  style={[s.chip, activo && { backgroundColor: ESTADOS[e].color, borderColor: ESTADOS[e].color }]}>
                  <Text style={[s.chipTxt, activo && { color: '#FFFFFF' }]}>{e}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[s.etiqueta, { marginTop: 14 }]}>Nota de seguimiento</Text>
          <TextInput style={[s.input, { height: 80 }]} multiline placeholder="Ej. Se programó la visita del plomero"
            placeholderTextColor={COLORS.placeholder} value={nota} onChangeText={setNota} />

          <Text style={s.etiqueta}>Foto de la solución (opcional)</Text>
          <View style={s.fila}>
            <TouchableOpacity style={s.btnSecFlex} onPress={tomarFotoSolucion} activeOpacity={0.85}>
              <Feather name="camera" size={16} color={COLORS.rosaOscuro} />
              <Text style={s.btnSecTxt}>Cámara</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.btnSecFlex} onPress={elegirFotoSolucion} activeOpacity={0.85}>
              <Feather name="image" size={16} color={COLORS.rosaOscuro} />
              <Text style={s.btnSecTxt}>Galería</Text>
            </TouchableOpacity>
          </View>
          {procesando && <ActivityIndicator color={COLORS.rosa} style={{ marginTop: 10 }} />}
          {fotoSol && (
            <View style={{ marginTop: 10 }}>
              <Image source={{ uri: fotoSol }} style={s.fotoSolucion} />
              <TouchableOpacity style={s.quitar} onPress={() => setFotoSol(null)} accessibilityLabel="Quitar foto">
                <Feather name="x" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )}

          {guardando ? (
            <ActivityIndicator size="large" color={COLORS.rosa} style={{ marginTop: 16 }} />
          ) : (
            <TouchableOpacity style={[s.btnPrim, procesando && { opacity: 0.6 }]} onPress={guardarAdmin}
              disabled={procesando} activeOpacity={0.85}>
              <Feather name="save" size={18} color="#FFFFFF" />
              <Text style={s.btnPrimTxt}>Guardar cambios</Text>
            </TouchableOpacity>
          )}
        </Seccion>
      )}

      <Seccion titulo="Seguimiento" icono="list">
        {historial.length === 0 ? (
          <Text style={s.texto}>Sin movimientos todavía.</Text>
        ) : (
          historial.map((h, i) => {
            const c = (ESTADOS[h.estado] || { color: '#777' }).color;
            return (
              <View key={i} style={s.linea}>
                <View style={[s.punto, { backgroundColor: c }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.lineaEstado}>{h.estado}</Text>
                  {!!h.nota && <Text style={s.lineaNota}>{h.nota}</Text>}
                  <Text style={s.lineaMeta}>{formatoFecha(h.fecha, true)} · {h.por}</Text>
                </View>
              </View>
            );
          })
        )}
      </Seccion>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: COLORS.fondo },
  scroll: { padding: 16 },
  centro: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.fondo, padding: 24 },
  errorTxt: { color: COLORS.error, fontSize: 15, textAlign: 'center' },

  tarjeta: { backgroundColor: COLORS.tarjeta, borderRadius: 18, padding: 16, marginBottom: 14, ...sombra },
  filaTitulo: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  titulo: { flex: 1, fontSize: 19, fontWeight: '800', color: COLORS.texto },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10,
    paddingVertical: 4, borderRadius: 12,
  },
  badgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  desc: { color: COLORS.textoMedio, fontSize: 14, marginTop: 10, marginBottom: 10, lineHeight: 20 },
  filaMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  meta: { color: COLORS.textoSuave, fontSize: 13, flexShrink: 1 },
  confirmadoChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12,
    backgroundColor: '#E8F7EF', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12,
  },
  confirmadoTxt: { color: '#1F7A4D', fontWeight: '700', fontSize: 13 },

  seccion: { backgroundColor: COLORS.tarjeta, borderRadius: 18, padding: 16, marginBottom: 14, ...sombra },
  seccionCab: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  seccionIcono: {
    width: 30, height: 30, borderRadius: 10, backgroundColor: COLORS.rosaSuave,
    justifyContent: 'center', alignItems: 'center',
  },
  seccionTitulo: { fontSize: 15, fontWeight: '800', color: COLORS.texto },
  texto: { color: COLORS.textoMedio, fontSize: 14, lineHeight: 20 },

  fotoGrande: { width: ANCHO * 0.7, height: 220, borderRadius: 14 },
  fotoSolucion: { width: '100%', height: 220, borderRadius: 14 },
  quitar: {
    position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center',
  },
  mapa: { width: '100%', height: 190, borderRadius: 14, marginBottom: 12 },

  etiqueta: { fontSize: 12, fontWeight: '700', color: COLORS.textoMedio, marginBottom: 6 },
  input: {
    borderWidth: 1.3, borderColor: COLORS.rosaBorde, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11,
    marginBottom: 12, backgroundColor: '#FFFAFC', color: COLORS.texto, fontSize: 14, textAlignVertical: 'top',
  },
  fila: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.rosaClaro,
    borderWidth: 1, borderColor: '#F2C4D9',
  },
  chipTxt: { color: COLORS.rosaOscuro, fontWeight: '700', fontSize: 12 },

  btnSec: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 10,
    backgroundColor: COLORS.rosaClaro, borderWidth: 1, borderColor: '#F2C4D9', borderRadius: 12, paddingVertical: 12,
  },
  btnSecFlex: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.rosaClaro, borderWidth: 1, borderColor: '#F2C4D9', borderRadius: 12, paddingVertical: 12,
  },
  btnSecTxt: { color: COLORS.rosaOscuro, fontWeight: '700', fontSize: 14 },
  btnPrim: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 16,
    backgroundColor: COLORS.rosa, paddingVertical: 14, borderRadius: 14, elevation: 3,
  },
  btnVerde: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 14,
    backgroundColor: COLORS.verde, paddingVertical: 14, borderRadius: 14, elevation: 3,
  },
  btnPrimTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },

  linea: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  punto: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  lineaEstado: { fontWeight: '800', color: COLORS.texto, fontSize: 14 },
  lineaNota: { color: COLORS.textoMedio, fontSize: 13, marginTop: 2 },
  lineaMeta: { color: COLORS.textoSuave, fontSize: 11, marginTop: 3 },
});
