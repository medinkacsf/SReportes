import { createContext, useContext } from 'react';

// Rol del usuario: 'admin' o 'solicitante'
export const RolContext = createContext('solicitante');
export const useRol = () => useContext(RolContext);
