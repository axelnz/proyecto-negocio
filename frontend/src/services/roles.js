export const ROLE_LABELS = { goat: 'GOAT', admin: 'Administrador', employee: 'Empleado' };
export const canManageUsers = role => role === 'goat' || role === 'admin';
