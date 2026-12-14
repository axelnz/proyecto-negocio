<template>
  <section class="mx-auto max-w-2xl pb-28">
    <h1 class="text-2xl font-bold tracking-tight">Configuración</h1>
    <p class="mt-1 text-sm text-gray-600">Tocá una sección para ver y cambiar sus opciones.</p>

    <p v-if="feedback" role="status" class="mt-4 rounded-xl border p-3 text-sm font-semibold"
      :class="feedback.type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'">
      {{ feedback.msg }}
    </p>

    <form id="settings-form" class="mt-5 space-y-3" @submit.prevent="saveSettings">
      <SettingsSection title="Tienda" :icon="BuildingStorefrontIcon"
        :summary="[form.business_name, form.whatsapp_number && `WhatsApp ${form.whatsapp_number}`].filter(Boolean).join(' · ') || 'Nombre y WhatsApp de ventas'">
        <label class="block text-sm font-semibold text-gray-700">
          Nombre del negocio
          <input v-model.trim="form.business_name" type="text" maxlength="85" placeholder="Almacen Montt" class="settings-input" />
        </label>
        <label class="block text-sm font-semibold text-gray-700">
          WhatsApp de ventas
          <input v-model.trim="form.whatsapp_number" type="tel" inputmode="numeric" maxlength="40" placeholder="5491100000000" class="settings-input" />
          <span class="mt-1 block text-sm font-normal text-gray-600">Con código de país y sin espacios. Los clientes lo usan para consultar y coordinar.</span>
        </label>
      </SettingsSection>

      <SettingsSection v-if="savesOrders" title="Retiro y horario de atención" :icon="ClockIcon" :summary="describeHours(form.opening_hours)">
        <div>
          <p class="text-sm font-semibold text-gray-700">Turnos</p>
          <p class="text-sm text-gray-600">Los clientes eligen la hora de retiro dentro de estos horarios.</p>
          <ul class="mt-2 space-y-2">
            <li v-for="(range, index) in form.opening_hours.ranges" :key="index" class="flex flex-wrap items-center gap-2">
              <label class="sr-only" :for="`from-${index}`">Desde</label>
              <input :id="`from-${index}`" v-model="range.from" type="time" step="900" required class="min-h-11 rounded-lg border border-gray-300 px-2 tabular-nums" />
              <span class="text-sm text-gray-600">a</span>
              <label class="sr-only" :for="`to-${index}`">Hasta</label>
              <input :id="`to-${index}`" v-model="range.to" type="time" step="900" required class="min-h-11 rounded-lg border border-gray-300 px-2 tabular-nums" />
              <button v-if="form.opening_hours.ranges.length > 1" type="button" :aria-label="`Quitar turno ${index + 1}`"
                class="grid h-11 w-11 place-items-center rounded-lg text-gray-500 hover:bg-gray-100" @click="form.opening_hours.ranges.splice(index, 1)">
                <TrashIcon class="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          </ul>
          <button v-if="form.opening_hours.ranges.length < 4" type="button" class="mt-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-primary-700 hover:bg-primary-50"
            @click="form.opening_hours.ranges.push({ from: '16:00', to: '20:00' })">+ Agregar turno</button>
        </div>

        <fieldset>
          <legend class="text-sm font-semibold text-gray-700">Días que abre</legend>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button v-for="day in weekOrder" :key="day" type="button" :aria-pressed="!form.opening_hours.closed_days.includes(day)"
              class="min-h-11 min-w-12 rounded-lg border px-2 text-sm font-semibold"
              :class="form.opening_hours.closed_days.includes(day) ? 'border-gray-300 bg-white text-gray-500 line-through' : 'border-primary-600 bg-primary-50 text-primary-800'"
              @click="toggleDay(day)">{{ DAY_NAMES[day].slice(0, 3) }}</button>
          </div>
        </fieldset>

        <label class="block text-sm font-semibold text-gray-700">
          Dónde se retira
          <textarea v-model.trim="form.pickup_details" rows="2" maxlength="180" placeholder="Dirección o indicaciones" class="settings-input"></textarea>
          <span class="mt-1 block text-sm font-normal text-gray-600">Se muestra en el carrito antes de hacer el pedido.</span>
        </label>
      </SettingsSection>

      <SettingsSection v-if="savesOrders" title="Pedidos" :icon="ShoppingBagIcon"
        :summary="form.order_tracking ? 'Seguimiento del pedido activado' : 'Seguimiento del pedido apagado'">
        <label class="flex cursor-pointer items-start gap-3 text-sm">
          <input v-model="form.order_tracking" type="checkbox" class="mt-0.5 h-5 w-5 accent-primary-600" />
          <span>
            <span class="block font-semibold text-gray-800">Página de seguimiento del pedido</span>
            <span class="block text-gray-600">Al hacer el pedido, el cliente ve una página que se actualiza sola: en preparación, listo para retirar y entregado. Apagada, solo ve el número de pedido.</span>
          </span>
        </label>
      </SettingsSection>

      <SettingsSection title="Formas de pago" :icon="BanknotesIcon" :summary="paymentSummary">
        <p class="text-sm text-gray-600">Las que ve el cliente al hacer el pedido.</p>
        <div class="grid gap-2 sm:grid-cols-2">
          <label v-for="method in paymentOptions" :key="method.value"
            class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-gray-300 px-3 text-sm font-semibold has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50">
            <input type="checkbox" :checked="hasPaymentMethod(method.value)" class="h-5 w-5 accent-primary-600" @change="togglePaymentMethod(method.value)" />
            {{ method.label }}
          </label>
        </div>
      </SettingsSection>

      <SettingsSection title="Catálogo" :icon="Squares2X2Icon" :summary="form.show_out_of_stock ? 'Muestra los productos agotados al final' : 'Oculta los productos agotados'">
        <label class="flex cursor-pointer items-start gap-3 text-sm">
          <input v-model="form.show_out_of_stock" type="checkbox" class="mt-0.5 h-5 w-5 accent-primary-600" />
          <span>
            <span class="block font-semibold text-gray-800">Mostrar productos agotados</span>
            <span class="block text-gray-600">Aparecen al final como "Agotado", con el botón para consultar.</span>
          </span>
        </label>
      </SettingsSection>
    </form>

    <div class="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur md:left-auto md:right-0 md:w-[calc(100%-14rem)]">
      <div class="mx-auto flex max-w-2xl items-center justify-end gap-3">
        <p v-if="hoursError" role="alert" class="mr-auto text-sm text-red-700">{{ hoursError }}</p>
        <button type="submit" form="settings-form" :disabled="isSaving || !!hoursError"
          class="min-h-11 rounded-xl bg-primary-600 px-5 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
          {{ isSaving ? 'Guardando…' : 'Guardar cambios' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { BanknotesIcon, BuildingStorefrontIcon, ClockIcon, ShoppingBagIcon, Squares2X2Icon, TrashIcon } from '@heroicons/vue/24/outline';
import api from '../../services/api';
import { savesOrders } from '../../services/amplifyMode';
import { DAY_NAMES, DEFAULT_HOURS, describeHours } from '../../services/pickup';
import SettingsSection from '../../components/admin/SettingsSection.vue';

const isSaving = ref(false);
const feedback = ref(null);
const form = ref({
   business_name: '',
   whatsapp_number: '',
   pickup_details: '',
   payment_methods: 'transferencia,efectivo',
   show_out_of_stock: true,
   order_tracking: false,
   opening_hours: structuredClone(DEFAULT_HOURS)
});

const weekOrder = [1, 2, 3, 4, 5, 6, 0];
const paymentOptions = [
   { value: 'transferencia', label: 'Transferencia' },
   { value: 'efectivo', label: 'Efectivo al retirar' }
];
const paymentSummary = computed(() =>
   paymentOptions.filter(option => hasPaymentMethod(option.value)).map(option => option.label).join(' y ') || 'Ninguna habilitada');

function toggleDay(day) {
   const closed = form.value.opening_hours.closed_days;
   form.value.opening_hours.closed_days = closed.includes(day) ? closed.filter(entry => entry !== day) : [...closed, day];
}

const hoursError = computed(() => {
   if (!savesOrders) return '';
   const ranges = [...form.value.opening_hours.ranges].sort((a, b) => a.from.localeCompare(b.from));
   if (ranges.some(range => !range.from || !range.to || range.from >= range.to)) return 'Revisá los turnos: cada uno tiene que terminar después de empezar.';
   if (ranges.some((range, index) => index && range.from < ranges[index - 1].to)) return 'Hay turnos que se superponen.';
   if (form.value.opening_hours.closed_days.length === 7) return 'Elegí al menos un día que abra.';
   return '';
});

const fetchSettings = async () => {
   try {
      const res = await api.get('/settings');
      if (res.data.data) {
         form.value = { ...form.value, ...res.data.data };
         form.value.opening_hours = structuredClone(res.data.data.opening_hours ?? DEFAULT_HOURS);
      }
   } catch (error) {
      showFeedback('error', 'No se pudo cargar la configuración.');
   }
};

const saveSettings = async () => {
   try {
      isSaving.value = true;
      await api.put('/settings', form.value);
      showFeedback('success', 'Cambios guardados.');
      setTimeout(() => {
         // Recargar para aplicar cambios globales (como nombre en sidebar)
         window.location.reload();
      }, 1000);
   } catch (error) {
      showFeedback('error', 'No se pudieron guardar las configuraciones.');
   } finally {
      isSaving.value = false;
   }
};

const togglePaymentMethod = (method) => {
   let methods = form.value.payment_methods ? form.value.payment_methods.split(',').filter(Boolean) : [];
   if (methods.includes(method)) {
      methods = methods.filter(m => m !== method);
   } else {
      methods.push(method);
   }
   form.value.payment_methods = methods.join(',');
};

const hasPaymentMethod = (method) => {
   if (!form.value.payment_methods) return false;
   return form.value.payment_methods.split(',').includes(method);
};

const showFeedback = (type, msg) => {
   feedback.value = { type, msg };
   setTimeout(() => feedback.value = null, 4000);
};

onMounted(fetchSettings);
</script>

<style scoped>
.settings-input {
  margin-top: 0.25rem;
  display: block;
  min-height: 2.75rem;
  width: 100%;
  border-radius: 0.5rem;
  border: 1px solid rgb(209 213 219);
  background: white;
  padding: 0.5rem 0.75rem;
  font-size: 1rem;
  font-weight: 400;
}
.settings-input:focus { outline: 2px solid #6366f1; outline-offset: 0; border-color: #6366f1; }
</style>
