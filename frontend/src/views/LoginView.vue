<template>
  <main class="grid min-h-[100dvh] place-items-center bg-slate-50 px-3 py-6 text-gray-900">
    <div class="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
      <h1 class="mb-5 text-2xl font-bold tracking-tight">Ingresar al panel</h1>

      <form class="space-y-4" @submit.prevent="handleLogin">
        <p v-if="errorMessage" role="alert" class="rounded-lg bg-red-50 p-3 text-sm text-red-800">{{ errorMessage }}</p>
        <label class="block">
          <span class="mb-1 block text-sm font-semibold">Correo</span>
          <input v-model="email" type="email" autocomplete="username" autocapitalize="none" required class="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-base" />
        </label>
        <label class="block">
          <span class="mb-1 block text-sm font-semibold">Contraseña</span>
          <input v-model="password" type="password" autocomplete="current-password" required class="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-base" />
        </label>
        <button :disabled="isLoading" type="submit" class="min-h-12 w-full rounded-xl bg-primary-600 px-4 font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
          {{ isLoading ? 'Ingresando…' : 'Ingresar' }}
        </button>
      </form>
      <router-link to="/" class="mt-2 inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-primary-600 hover:underline">Volver a la tienda</router-link>
    </div>
  </main>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { usePanelManifest } from '../services/panelManifest';
import { useAuthStore } from '../stores/auth';

usePanelManifest();
const router = useRouter();
const authStore = useAuthStore();

const email = ref('');
const password = ref('');
const errorMessage = ref('');
const isLoading = ref(false);

const handleLogin = async () => {
    errorMessage.value = '';
    
    if (!email.value || !password.value) return;

    isLoading.value = true;
    
    const res = await authStore.login(email.value, password.value);
    
    isLoading.value = false;
    
    if (res.success) {
      router.replace('/admin');
    } else {
      errorMessage.value = res.error;
    }
};
</script>
