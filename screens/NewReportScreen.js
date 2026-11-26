import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Image, StyleSheet, Alert, ScrollView, ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as ImageManipulator from 'expo-image-manipulator';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { COLORS, sombra } from '../theme';

const MAX_FOTOS = 3;
// Firestore limita cada documento a 1 MiB; dejamos margen para el resto de campos
const MAX_CARACTERES_FOTOS = 700000;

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

export default function NewReportScreen({ navigation }) {
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [lugar, setLugar] = useState('');
  const [fotos, setFotos] = useState([]);      // lista de data URI base64
  const [coords, setCoords] = useState(null);  // { lat, lng }
  const [enviando, setEnviando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const insets = useSafeAreaInsets();

  const restantes = MAX_FOTOS - fotos.length;

  // Reduce y comprime cada foto para guardarla en Firestore
  const comprimir = async (uri) => {
    const r = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 640 } }],
      { compress: 0.45, format: ImageManipulator.SaveFormat.JPEG, base64: true }
    );
    console.log('[FOTO] Tamaño base64 (caracteres):', r.base64.length);
    return 'data:image/jpeg;base64,' + r.base64;
  };

  const agregarFotos = async (uris) => {
    setProcesando(true);
    try {
      const nuevas = [];
      for (const uri of uris) nuevas.push(await comprimir(uri));
      const total = [...fotos, ...nuevas].slice(0, MAX_FOTOS);
      const caracteres = total.reduce((n, f) => n + f.length, 0);
      if (caracteres > MAX_CARACTERES_FOTOS) {
        Alert.alert('Fotos muy pesadas', 'Quita una foto o toma otra con menos detalle.');
        return;
      }
      setFotos(total);
    } catch (e) {
      console.log('[FOTO] ERROR procesando:', e.message);
      Alert.alert('Error', 'No se pudo procesar la foto.');
    } finally {
      setProcesando(false);
    }
  };

  const tomarFoto = async () => {
    if (restantes <= 0) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    console.log('[PERMISO] Cámara:', perm.status);
    if (!perm.granted) {
      Alert.alert('Permiso de cámara denegado',
        'Sin acceso a la cámara no puedes tomar fotos. Puedes elegir una de la galería o habilitar el permiso en Ajustes.');
      return;
    }
    try {
      const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (!res.canceled) await agregarFotos([res.assets[0].uri]);
    } catch (e) {
      console.log('[FOTO] ERROR cámara:', e.message);
      Alert.alert('Error', 'No se pudo abrir la cámara.');
    }
  };

  const elegirDeGaleria = async () => {
    if (restantes <= 0) return;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        allowsMultipleSelection: true,
        selectionLimit: restantes,
      });
      if (!res.canceled) await agregarFotos(res.assets.slice(0, restantes).map((a) => a.uri));
    } catch (e) {
      console.log('[FOTO] ERROR galería:', e.message);
      Alert.alert('Error', 'No se pudo abrir la galería.');
    }
  };

  const quitarFoto = (i) => setFotos(fotos.filter((_, idx) => idx !== i));

  const obtenerUbicacion = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    console.log('[PERMISO] Ubicación:', status);
    if (status !== 'granted') {
      Alert.alert('Permiso de ubicación denegado',
        'No se pudo obtener la ubicación. Puedes describir el lugar manualmente o habilitar el permiso en Ajustes.');
      return;
    }
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      console.log('[GPS]', pos.coords.latitude, pos.coords.longitude);
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      console.log('[GPS] ERROR:', e.message);
      Alert.alert('Error', 'No se pudo obtener la ubicación. ¿Está activado el GPS?');
    }
  };

  const enviar = async () => {
    if (!titulo.trim() || !descripcion.trim()) {
      Alert.alert('Faltan datos', 'Escribe un título y una descripción.');
      return;
    }
    setEnviando(true);
    try {
      await addDoc(collection(db, 'reportes'), {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email,
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        ubicacionTexto: lugar.trim(),
        lat: coords ? coords.lat : null,
        lng: coords ? coords.lng : null,
        fotos: fotos,
        fotoSolucion: null,
        estado: 'Pendiente',
        confirmado: null,
        historial: [
          { estado: 'Pendiente', nota: 'Reporte creado', por: auth.currentUser.email, fecha: Date.now() },
        ],
        createdAt: serverTimestamp(),
      });
      console.log('[REPORTE] Enviado correctamente');
      Alert.alert('Listo', 'Reporte enviado.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      console.log('[REPORTE] ERROR:', e.code, e.message);
      Alert.alert('No se pudo enviar', e.code || e.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={s.pantalla}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">

        <Seccion titulo="Detalles del problema" icono="file-text">
          <Text style={s.etiqueta}>Título</Text>
          <TextInput style={s.input} placeholder="Título (ej. Fuga de agua)" placeholderTextColor={COLORS.placeholder}
            value={titulo} onChangeText={setTitulo} />
          <Text style={s.etiqueta}>Descripción</Text>
          <TextInput style={[s.input, s.inputGrande]} placeholder="Descripción del problema"
            placeholderTextColor={COLORS.placeholder} multiline value={descripcion} onChangeText={setDescripcion} />
          <Text style={s.etiqueta}>Lugar</Text>
          <TextInput style={s.input} placeholder="Lugar (ej. Edificio B, baño 2)" placeholderTextColor={COLORS.placeholder}
            value={lugar} onChangeText={setLugar} />
        </Seccion>

        <Seccion titulo={`Evidencia fotográfica (${fotos.length}/${MAX_FOTOS})`} icono="camera">
          <View style={s.fila}>
            <TouchableOpacity style={[s.btnSec, restantes <= 0 && s.btnOff]} onPress={tomarFoto}
              disabled={restantes <= 0} activeOpacity={0.85}>
              <Feather name="camera" size={18} color={COLORS.rosaOscuro} />
              <Text style={s.btnSecTxt}>Tomar foto</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btnSec, restantes <= 0 && s.btnOff]} onPress={elegirDeGaleria}
              disabled={restantes <= 0} activeOpacity={0.85}>
              <Feather name="image" size={18} color={COLORS.rosaOscuro} />
              <Text style={s.btnSecTxt}>Galería</Text>
            </TouchableOpacity>
          </View>
          {procesando && <ActivityIndicator color={COLORS.rosa} style={{ marginTop: 12 }} />}
          {fotos.length > 0 && (
            <View style={s.miniaturas}>
              {fotos.map((f, i) => (
                <View key={i} style={s.miniCont}>
                  <Image source={{ uri: f }} style={s.mini} />
                  <TouchableOpacity style={s.quitarFoto} onPress={() => quitarFoto(i)} accessibilityLabel="Quitar foto">
                    <Feather name="x" size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </Seccion>

        <Seccion titulo="Ubicación" icono="map-pin">
          <TouchableOpacity style={s.btnSec} onPress={obtenerUbicacion} activeOpacity={0.85}>
            <Feather name="crosshair" size={18} color={COLORS.rosaOscuro} />
            <Text style={s.btnSecTxt}>Obtener ubicación GPS</Text>
          </TouchableOpacity>
          {coords && (
            <View style={s.coordsChip}>
              <Feather name="check-circle" size={16} color="#2FA66A" />
              <Text style={s.coords}>Lat: {coords.lat.toFixed(6)}  |  Lng: {coords.lng.toFixed(6)}</Text>
            </View>
          )}
        </Seccion>
      </ScrollView>

      <View style={[s.barra, { paddingBottom: insets.bottom + 12 }]}>
        {enviando ? (
          <ActivityIndicator size="large" color={COLORS.rosa} />
        ) : (
          <TouchableOpacity style={[s.enviar, procesando && { opacity: 0.6 }]} onPress={enviar}
            disabled={procesando} activeOpacity={0.85}>
            <Feather name="send" size={18} color="#FFFFFF" />
            <Text style={s.enviarTxt}>Enviar reporte</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: COLORS.fondo },
  scroll: { padding: 16, paddingBottom: 24 },
  seccion: { backgroundColor: COLORS.tarjeta, borderRadius: 18, padding: 16, marginBottom: 14, ...sombra },
  seccionCab: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  seccionIcono: {
    width: 30, height: 30, borderRadius: 10, backgroundColor: COLORS.rosaSuave,
    justifyContent: 'center', alignItems: 'center',
  },
  seccionTitulo: { fontSize: 15, fontWeight: '800', color: COLORS.texto },
  etiqueta: { fontSize: 12, fontWeight: '700', color: COLORS.textoMedio, marginBottom: 6 },
  input: {
    borderWidth: 1.3, borderColor: COLORS.rosaBorde, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11,
    marginBottom: 12, backgroundColor: '#FFFAFC', color: COLORS.texto, fontSize: 14, textAlignVertical: 'top',
  },
  inputGrande: { height: 96 },
  fila: { flexDirection: 'row', gap: 10 },
  btnSec: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.rosaClaro, borderWidth: 1, borderColor: '#F2C4D9', borderRadius: 12, paddingVertical: 13,
  },
  btnOff: { opacity: 0.45 },
  btnSecTxt: { color: COLORS.rosaOscuro, fontWeight: '700', fontSize: 14 },
  miniaturas: { flexDirection: 'row', gap: 10, marginTop: 12 },
  miniCont: { flex: 1, maxWidth: 110 },
  mini: { width: '100%', aspectRatio: 1, borderRadius: 12 },
  quitarFoto: {
    position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center',
  },
  coordsChip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12,
    backgroundColor: '#E8F7EF', borderRadius: 10, paddingVertical: 9,
  },
  coords: { color: '#1F7A4D', fontWeight: '600', fontSize: 13 },
  barra: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: COLORS.fondo, borderTopWidth: 1, borderTopColor: COLORS.rosaBorde },
  enviar: {
    flexDirection: 'row', backgroundColor: COLORS.rosa, paddingVertical: 15, borderRadius: 15,
    justifyContent: 'center', alignItems: 'center', gap: 8, elevation: 4,
  },
  enviarTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
