<template>
  <section class="mx-auto max-w-3xl">
    <h1 class="mb-3 text-2xl font-bold tracking-tight">Usuarios</h1>
    <p class="mb-4 text-sm text-gray-600">Desde acá das acceso al panel y elegís el rol de cada cuenta.</p>
    <p v-if="error" role="alert" class="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
    <p v-if="isLoading" role="status" class="text-sm text-gray-600">Cargando usuarios…</p>
    <ul v-else class="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
      <li v-for="member in members" :key="member.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
        <div class="min-w-0">
          <p class="break-words font-semibold">
            {{ member.name }}
            <span v-if="member.id === auth.user?.id" class="ml-1 rounded-md bg-gray-100 px-1.5 py-0.5 align-middle text-xs font-semibold text-gray-600">Tu cuenta</span>
          </p>
          <p class="break-all text-sm text-gray-600">{{ member.email }}</p>
        </div>

        <div v-if="member.id === auth.user?.id" class="flex flex-wrap items-center gap-2">
          <p class="text-sm font-medium text-gray-600">Rol <span class="ml-1 rounded-lg bg-primary-50 px-2 py-1 font-semibold text-primary-700">{{ ROLE_LABELS[member.role] }}</span></p>
          <button type="button" class="min-h-11 rounded-lg border border-gray-300 px-3 text-sm font-semibold hover:bg-gray-100" @click="openPassword">
            Cambiar contraseña
          </button>
        </div>
        <p v-else-if="member.role === 'goat' && !isGoat" class="text-sm font-medium text-gray-600">Rol <span class="ml-1 rounded-lg bg-primary-50 px-2 py-1 font-semibold text-primary-700">GOAT</span></p>
        <label v-else class="flex flex-wrap items-center gap-2 text-sm font-medium">
          Rol
          <select :value="member.role ?? ''" :disabled="saving" class="min-h-11 rounded-lg border border-gray-300 bg-white px-2" @change="changeRole(member, $event)">
            <option value="">Sin acceso</option>
            <option value="employee">{{ ROLE_LABELS.employee }}</option>
            <option value="admin">{{ ROLE_LABELS.admin }}</option>
            <option v-if="isGoat" value="goat">{{ ROLE_LABELS.goat }}</option>
          </select>
        </label>
      </li>
    </ul>

    <form v-if="showPassword" class="mt-4 space-y-3 rounded-2xl border border-gray-200 bg-white p-4" @submit.prevent="savePassword">
      <h2 class="text-lg font-bold">Cambiar mi contraseña</h2>
      <label class="block text-sm font-medium">
        Contraseña actual
        <input v-model="passwords.current" type="password" autocomplete="current-password" required class="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3" />
      </label>
      <label class="block text-sm font-medium">
        Contraseña nueva (mínimo 12 caracteres)
        <input v-model="passwords.next" type="password" autocomplete="new-password" minlength="12" required class="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3" />
      </label>
      <label class="block text-sm font-medium">
        Repetir contraseña nueva
        <input v-model="passwords.repeat" type="password" autocomplete="new-password" minlength="12" required class="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3" />
      </label>
      <p v-if="passwordMessage" role="status" :class="passwordOk ? 'text-green-800' : 'text-red-800'" class="text-sm">{{ passwordMessage }}</p>
      <div class="flex gap-2">
        <button type="submit" :disabled="savingPassword" class="min-h-11 rounded-lg bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">Guardar</button>
        <button type="button" class="min-h-11 rounded-lg border border-gray-300 px-4 text-sm font-semibold hover:bg-gray-100" @click="showPassword = false">Cancelar</button>
      </div>
    </form>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import api from '../../services/api';
import { ROLE_LABELS } from '../../services/roles';
import { useAuthStore } from '../../stores/auth';

const auth = useAuthStore();
const isGoat = computed(() => auth.user?.role === 'goat');
const members = ref([]);
const error = ref('');
const isLoading = ref(true);
const saving = ref(false);

const showPassword = ref(false);
const savingPassword = ref(false);
const passwordMessage = ref('');
const passwordOk = ref(false);
const passwords = reactive({ current: '', next: '', repeat: '' });

function openPassword() {
  Object.assign(passwords, { current: '', next: '', repeat: '' });
  passwordMessage.value = '';
  showPassword.value = true;
}

async function savePassword() {
  passwordOk.value = false;
  if (passwords.next !== passwords.repeat) {
    passwordMessage.value = 'Las contraseñas nuevas no coinciden.';
    return;
  }
  savingPassword.value = true;
  const result = await auth.changePassword(passwords.current, passwords.next);
  savingPassword.value = false;
  passwordOk.value = result.success;
  passwordMessage.value = result.success ? 'Contraseña actualizada. Se cerraron tus otras sesiones.' : result.error;
  if (result.success) Object.assign(passwords, { current: '', next: '', repeat: '' });
}

async function changeRole(member, event) {
  const select = event.target;
  saving.value = true;
  error.value = '';
  try {
    const { data } = await api.put('/staff', { id: member.id, role: select.value || null });
    Object.assign(member, data.data);
  } catch (problem) {
    select.value = member.role ?? '';
    error.value = problem.response?.data?.error || 'No se pudo actualizar el acceso.';
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  try {
    const { data } = await api.get('/staff');
    members.value = data.data;
  } catch (problem) {
    error.value = problem.response?.data?.error || 'No se pudieron cargar los usuarios.';
  } finally {
    isLoading.value = false;
  }
});
</script>
