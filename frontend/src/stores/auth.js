import { defineStore } from 'pinia';
import api from '../services/api';
import { storageKey } from '../services/demoMode';
import { amplifyClient, usesAmplify } from '../services/amplifyMode';

const userKey = storageKey('kiosco_user');
const tokenKey = storageKey('kiosco_token');
// Marca de que en este navegador se usó el panel. A los clientes no se les consulta la sesión:
// la tienda abre más rápido y la base trabaja menos. No da ningún permiso.
const staffKey = 'mont_panel_used';
export const usedPanel = () => localStorage.getItem(staffKey) === '1';

function readSavedUser() {
  try {
    return JSON.parse(localStorage.getItem(userKey));
  } catch {
    return null;
  }
}

async function shopUser(backend, user) {
  if (!user) return null;
  const { data: role, error } = await backend.rpc('mont_staff_role');
  if (error) throw error;
  return role ? { ...user, role } : null;
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: usesAmplify ? null : readSavedUser(),
    token: usesAmplify ? null : localStorage.getItem(tokenKey),
    sessionRestored: false
  }),

  getters: {
    isAuthenticated: state => usesAmplify ? Boolean(state.user) : Boolean(state.token)
  },

  actions: {
    async restoreSession() {
      if (!usesAmplify || this.sessionRestored) return;

      try {
        const backend = await amplifyClient();
        const { data, error } = await backend.auth.getSession();
        if (error) throw error;
        this.user = await shopUser(backend, data?.session?.user ?? data?.user);
        if (this.user) localStorage.setItem(staffKey, '1');
        else localStorage.removeItem(staffKey);
        this.sessionRestored = true;
      } catch {
        this.user = null;
      }
    },

    async login(email, password) {
      try {
        if (usesAmplify) {
          const backend = await amplifyClient();
          const { data, error } = await backend.auth.signIn.email({ email, password });
          if (error) return { success: false, error: 'Revisá el correo y la contraseña.' };

          const user = await shopUser(backend, data?.user ?? data?.session?.user);
          if (!user) {
            await backend.auth.signOut();
            return { success: false, error: 'Esta cuenta no tiene acceso al panel.' };
          }
          this.user = user;
          localStorage.setItem(staffKey, '1');
          this.sessionRestored = true;
          return { success: true };
        }

        const response = await api.post('/auth/login', { email, password });
        const { token, user } = response.data.data;
        this.token = token;
        this.user = user;
        localStorage.setItem(tokenKey, token);
        localStorage.setItem(userKey, JSON.stringify(user));
        return { success: true };
      } catch (error) {
        return { success: false, error: error.response?.data?.error || 'Error al iniciar sesión.' };
      }
    },

    async changePassword(currentPassword, newPassword) {
      const backend = await amplifyClient();
      const { error } = await backend.auth.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
      if (!error) return { success: true };
      if (error.status === 401) return { success: false, error: 'La contraseña actual no es correcta.' };
      return { success: false, error: 'No se pudo cambiar la contraseña. Usá al menos 12 caracteres.' };
    },

    async logout() {
      if (usesAmplify) {
        // Sin sesión, este dispositivo tampoco recibe avisos de pedidos.
        const { turnOffAlerts } = await import('../services/orderAlerts');
        await turnOffAlerts();
        const backend = await amplifyClient();
        const { error } = await backend.auth.signOut();
        if (error) throw error;
        localStorage.removeItem(staffKey);
        this.sessionRestored = true;
      }
      this.user = null;
      this.token = null;
      if (!usesAmplify) {
        localStorage.removeItem(tokenKey);
        localStorage.removeItem(userKey);
      }
    }
  }
});
