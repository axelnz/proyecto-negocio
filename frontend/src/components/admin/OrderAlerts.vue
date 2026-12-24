<template>
  <section v-if="alertsAvailable && alerts.status !== 'checking'" aria-label="Avisos en este dispositivo" class="mb-4">
    <div v-if="alerts.status === 'on'" class="flex flex-wrap items-center justify-between gap-x-3 text-sm text-gray-700">
      <p class="inline-flex items-center gap-1.5"><BellAlertIcon class="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" /> Avisos activados en este dispositivo</p>
      <button type="button" :disabled="alerts.busy" class="min-h-11 rounded-lg px-2 font-semibold underline disabled:opacity-50" @click="turnOffAlerts">Apagar</button>
    </div>

    <div v-else class="rounded-2xl border border-gray-200 bg-white p-4">
      <h2 class="flex items-center gap-2 font-bold"><BellAlertIcon class="h-5 w-5 shrink-0 text-primary-700" aria-hidden="true" /> Avisos de pedidos</h2>
      <template v-if="alerts.status === 'off'">
        <p class="mt-1 text-sm text-gray-700">Te llega un aviso cuando entra un pedido, aunque el panel esté cerrado.</p>
        <button type="button" :disabled="alerts.busy" class="mt-3 min-h-12 w-full rounded-xl bg-primary-600 px-4 font-semibold text-white hover:bg-primary-700 disabled:opacity-50 sm:w-auto" @click="turnOnAlerts">
          {{ alerts.busy ? 'Activando…' : 'Activar avisos' }}
        </button>
      </template>
      <template v-else-if="alerts.status === 'install'">
        <p class="mt-1 text-sm text-gray-700">En iPhone, primero agregá el panel a la pantalla de inicio:</p>
        <ol class="mt-2 list-decimal space-y-1 pl-5 text-sm text-gray-700">
          <li>En Safari, tocá Compartir.</li>
          <li>Elegí “Agregar a inicio”.</li>
          <li>Abrí el panel desde el ícono nuevo, entrá con tu cuenta y activá los avisos.</li>
        </ol>
      </template>
      <p v-else-if="alerts.status === 'blocked'" class="mt-1 text-sm text-gray-700">Están bloqueados para esta página. Permití las notificaciones en la configuración del navegador y volvé a entrar.</p>
      <p v-else class="mt-1 text-sm text-gray-700">Este navegador no permite avisos. Probá con Chrome actualizado.</p>
    </div>
    <p v-if="alerts.error" role="alert" class="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{{ alerts.error }}</p>
  </section>
</template>

<script setup>
import { BellAlertIcon } from '@heroicons/vue/24/outline';
import { alerts, alertsAvailable, turnOffAlerts, turnOnAlerts } from '../../services/orderAlerts';
</script>
