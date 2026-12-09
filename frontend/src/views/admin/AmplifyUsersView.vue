<template>
  <section class="mx-auto max-w-3xl">
    <h1 class="mb-3 text-2xl font-bold tracking-tight">Usuarios</h1>
    <p class="mb-4 text-sm text-gray-600">Las cuentas se crean en Amplify. Desde acá podés darles acceso al panel.</p>
    <p v-if="error" role="alert" class="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
    <p v-if="isLoading" role="status" class="text-sm text-gray-600">Cargando usuarios…</p>
    <ul v-else class="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
      <li v-for="member in members" :key="member.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
        <div class="min-w-0">
          <p class="break-words font-semibold">{{ member.name }}</p>
          <p class="break-all text-sm text-gray-600">{{ member.email }}</p>
        </div>
        <p v-if="member.id === auth.user?.id" class="text-sm font-semibold text-gray-600">Tu cuenta</p>
        <label v-else class="flex flex-wrap items-center gap-2 text-sm font-medium">
          Acceso
          <select :value="member.role ?? ''" :disabled="saving" class="min-h-11 rounded-lg border border-gray-300 bg-white px-2" @change="changeRole(member, $event)">
            <option value="">Sin acceso</option>
            <option value="employee">Empleado</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import api from '../../services/api';
import { useAuthStore } from '../../stores/auth';

const auth = useAuthStore();
const members = ref([]);
const error = ref('');
const isLoading = ref(true);
const saving = ref(false);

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
