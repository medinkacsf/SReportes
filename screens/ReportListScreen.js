import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, Image, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '../firebase';
import { COLORS, ESTADOS, LISTA_ESTADOS, sombra, formatoFecha } from '../theme';
import { useRol } from '../context';

export default function ReportListScreen({ navigation }) {
  const [reportes, setReportes] = useState([]);
  const [filtro, setFiltro] = useState('Todos');
  const insets = useSafeAreaInsets();
  const rol = useRol();
  const esAdmin = rol === 'admin';

  useEffect(() => {
    // El administrador ve todos los reportes; el solicitante solo los suyos
    const q = esAdmin
      ? query(collection(db, 'reportes'))
      : query(collection(db, 'reportes'), where('userId', '==', auth.currentUser.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const datos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        datos.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        console.log('[LISTA] Reportes cargados:', datos.length);
        setReportes(datos);
      },
      (err) => console.log('[LISTA] ERROR:', err.code, err.message)
    );
    return unsub;
  }, [esAdmin]);

  const contar = (estado) => reportes.filter((r) => r.estado === estado).length;

  const visibles = useMemo(
    () => (filtro === 'Todos' ? reportes : reportes.filter((r) => r.estado === filtro)),
    [reportes, filtro]
  );

  const renderItem = ({ item }) => {
    const est = ESTADOS[item.estado] || { color: '#777', icono: 'help-circle' };
    // Reportes viejos guardaban una sola foto en "foto"
    const portada = (item.fotos && item.fotos[0]) || item.foto || null;
    const porConfirmar = !esAdmin && item.estado === 'Resuelto' && item.confirmado !== true;
    return (
      <TouchableOpacity
        style={s.tarjeta}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('Detalle', { id: item.id })}
      >
        {portada ? (
          <Image source={{ uri: portada }} style={s.foto} />
        ) : (
          <View style={[s.foto, s.sinFoto]}>
            <Feather name="image" size={26} color={COLORS.placeholder} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <View style={s.filaTitulo}>
            <Text style={s.titulo} numberOfLines={1}>{item.titulo}</Text>
            {item.fotos && item.fotos.length > 1 && (
              <View style={s.mas}><Text style={s.masTxt}>{item.fotos.length} fotos</Text></View>
            )}
          </View>
          <Text numberOfLines={2} style={s.desc}>{item.descripcion}</Text>

          <View style={s.filaMeta}>
            <Feather name="map-pin" size={12} color={COLORS.rosa} />
            <Text style={s.meta} numberOfLines={1}>{item.ubicacionTexto || 'Sin lugar'}</Text>
          </View>
          {esAdmin && (
            <View style={s.filaMeta}>
              <Feather name="user" size={12} color={COLORS.rosa} />
              <Text style={s.meta} numberOfLines={1}>{item.userEmail}</Text>
            </View>
          )}

          <View style={s.pie}>
            <View style={[s.badge, { backgroundColor: est.color }]}>
              <Feather name={est.icono} size={12} color="#FFFFFF" />
              <Text style={s.badgeTxt}>{item.estado}</Text>
            </View>
            <Text style={s.fecha}>{formatoFecha(item.createdAt)}</Text>
          </View>
          {item.confirmado === true && (
            <Text style={s.confirmadoTxt}>Confirmado por el solicitante</Text>
          )}
          {porConfirmar && (
            <Text style={s.porConfirmarTxt}>Falta tu confirmación</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const resumen = (estado) => (
    <View style={s.resumenItem} key={estado}>
      <Text style={s.resumenNum}>{contar(estado)}</Text>
      <Text style={s.resumenTxt}>{estado}</Text>
    </View>
  );

  return (
    <View style={s.contenedor}>
      <StatusBar style="light" />

      <View style={[s.encabezado, { paddingTop: insets.top + 14 }]}>
        <View style={s.filaSuperior}>
          <View style={{ flex: 1 }}>
            <Text style={s.hola}>{esAdmin ? 'Administrador' : 'Hola'}</Text>
            <Text style={s.correo} numberOfLines={1}>{auth.currentUser?.email}</Text>
          </View>
          <TouchableOpacity style={s.salirBtn} onPress={() => signOut(auth)} accessibilityLabel="Cerrar sesión">
            <Feather name="log-out" size={19} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <Text style={s.tituloPantalla}>{esAdmin ? 'Todos los reportes' : 'Mis reportes'}</Text>
        <View style={s.resumen}>{LISTA_ESTADOS.map(resumen)}</View>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filtros}>
          {['Todos', ...LISTA_ESTADOS].map((f) => (
            <TouchableOpacity
              key={f}
              style={[s.chip, filtro === f && s.chipActivo]}
              onPress={() => setFiltro(f)}
              activeOpacity={0.85}
            >
              <Text style={[s.chipTxt, filtro === f && s.chipTxtActivo]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={visibles}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, paddingTop: 6, paddingBottom: (esAdmin ? 24 : 110) + insets.bottom }}
        ListEmptyComponent={
          <View style={s.vacioCont}>
            <View style={s.vacioIcono}><Feather name="inbox" size={34} color={COLORS.rosa} /></View>
            <Text style={s.vacioTitulo}>
              {reportes.length === 0 ? 'Aún no hay reportes' : 'Sin reportes con este estado'}
            </Text>
            {!esAdmin && reportes.length === 0 && (
              <Text style={s.vacio}>Pulsa "Nuevo reporte" para crear el primero.</Text>
            )}
          </View>
        }
      />

      {!esAdmin && (
        <View style={[s.barraInferior, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity style={s.boton} onPress={() => navigation.navigate('NuevoReporte')} activeOpacity={0.85}>
            <Feather name="plus" size={20} color="#FFFFFF" />
            <Text style={s.botonTxt}>Nuevo reporte</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: COLORS.fondo },
  encabezado: {
    backgroundColor: COLORS.rosa, paddingHorizontal: 20, paddingBottom: 20,
    borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
  },
  filaSuperior: { flexDirection: 'row', alignItems: 'center' },
  hola: { color: '#FFE3F0', fontSize: 13 },
  correo: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  salirBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center', alignItems: 'center',
  },
  tituloPantalla: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', marginTop: 14, marginBottom: 14 },
  resumen: { flexDirection: 'row', gap: 10 },
  resumenItem: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 14, paddingVertical: 10, alignItems: 'center',
  },
  resumenNum: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  resumenTxt: { color: '#FFE3F0', fontSize: 11, marginTop: 2 },

  filtros: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.tarjeta,
    borderWidth: 1, borderColor: COLORS.rosaBorde,
  },
  chipActivo: { backgroundColor: COLORS.rosa, borderColor: COLORS.rosa },
  chipTxt: { color: COLORS.textoMedio, fontWeight: '700', fontSize: 13 },
  chipTxtActivo: { color: '#FFFFFF' },

  tarjeta: {
    flexDirection: 'row', backgroundColor: COLORS.tarjeta, borderRadius: 18, padding: 12,
    marginBottom: 12, gap: 12, ...sombra,
  },
  foto: { width: 88, height: 88, borderRadius: 14 },
  sinFoto: { backgroundColor: COLORS.rosaClaro, justifyContent: 'center', alignItems: 'center' },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titulo: { fontWeight: '800', fontSize: 16, color: COLORS.texto, flex: 1 },
  mas: { backgroundColor: COLORS.rosaSuave, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  masTxt: { color: COLORS.rosaOscuro, fontSize: 10, fontWeight: '700' },
  desc: { color: COLORS.textoMedio, marginTop: 2, marginBottom: 6, fontSize: 13 },
  filaMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  meta: { color: COLORS.textoSuave, fontSize: 12, flexShrink: 1 },
  pie: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10,
    paddingVertical: 4, borderRadius: 12,
  },
  badgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  fecha: { color: COLORS.textoSuave, fontSize: 11 },
  confirmadoTxt: { color: COLORS.verde, fontSize: 11, fontWeight: '700', marginTop: 6 },
  porConfirmarTxt: { color: COLORS.rosaOscuro, fontSize: 11, fontWeight: '700', marginTop: 6 },

  vacioCont: { alignItems: 'center', marginTop: 40, paddingHorizontal: 30 },
  vacioIcono: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.rosaSuave,
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
  },
  vacioTitulo: { fontSize: 16, fontWeight: '800', color: COLORS.texto },
  vacio: { textAlign: 'center', marginTop: 6, color: COLORS.textoSuave, fontSize: 13 },

  barraInferior: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: COLORS.fondo,
  },
  boton: {
    flexDirection: 'row', backgroundColor: COLORS.rosa, paddingVertical: 15, borderRadius: 15,
    justifyContent: 'center', alignItems: 'center', gap: 8, elevation: 4,
  },
  botonTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
