// Paleta y estilos compartidos (tema rosa)
export const COLORS = {
  rosa: '#E85D9E',
  rosaOscuro: '#C83E82',
  rosaClaro: '#FFF0F6',
  rosaSuave: '#FCE0EC',
  rosaBorde: '#F4D6E4',
  fondo: '#FFF5F9',
  tarjeta: '#FFFFFF',
  texto: '#492D3B',
  textoMedio: '#654456',
  textoSuave: '#987D8B',
  placeholder: '#B9A3AF',
  error: '#C62828',
  verde: '#2FA66A',
};

// Estados de un reporte: color del distintivo (badge) e icono
export const ESTADOS = {
  Pendiente: { color: '#F5A524', icono: 'clock' },
  'En proceso': { color: '#3B82F6', icono: 'loader' },
  Resuelto: { color: '#2FA66A', icono: 'check-circle' },
};

export const LISTA_ESTADOS = ['Pendiente', 'En proceso', 'Resuelto'];

export const sombra = {
  elevation: 5,
  shadowColor: '#A64C77',
  shadowOpacity: 0.12,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 },
};

// Fecha de un Timestamp de Firestore o de un número (milisegundos)
export const formatoFecha = (v, conHora = false) => {
  if (!v) return 'Sincronizando...';
  const d = v.toDate ? v.toDate() : new Date(v);
  try {
    const opts = { day: '2-digit', month: 'short', year: 'numeric' };
    if (conHora) { opts.hour = '2-digit'; opts.minute = '2-digit'; }
    return d.toLocaleString('es-MX', opts);
  } catch (e) {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
};
