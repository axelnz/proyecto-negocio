import { defineStore } from 'pinia';
import api from '../services/api';
import { storageKey } from '../services/demoMode';

const userKey = storageKey('kiosco_user');
const tokenKey = storageKey('kiosco_token');

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem(userKey)) || null,
    token: localStorage.getItem(tokenKey) || null,
  }),
  
  getters: {
    isAuthenticated: (state) => !!state.token,
  },
  
  actions: {
    async login(email, password) {
      try {
        const response = await api.post('/auth/login', { email, password });
        const { token, user } = response.data.data;
        
        this.token = token;
        this.user = user;
        
        localStorage.setItem(tokenKey, token);
        localStorage.setItem(userKey, JSON.stringify(user));
        
        return { success: true };
      } catch (error) {
        // Obtenemos el mensaje limpio que devuelve backend, o usamos uno por omisión
        const msg = error.response?.data?.error || 'Error al iniciar sesión';
        return { success: false, error: msg };
      }
    },
    
    logout() {
      this.token = null;
      this.user = null;
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(userKey);
    }
  }
});
