<template>
  <section class="mx-auto max-w-md">
    <h1 class="text-2xl font-black tracking-tight">Mis pedidos</h1>
    <ul v-if="trackedOrders.length" class="mt-4 space-y-3">
      <li v-for="order in trackedOrders" :key="order.token">
        <router-link :to="{ name: 'order-tracking', params: { token: order.token } }" class="flex min-h-16 items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm hover:bg-gray-50">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-full" :class="orderMessage(order.status).tone">
            <component :is="orderMessage(order.status).icon" class="h-6 w-6" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-lg font-bold leading-tight">{{ orderMessage(order.status).short }}</span>
            <span class="block text-sm text-gray-700">Pedido #{{ order.id }} · {{ dayOf(order.at) }}</span>
          </span>
          <span v-if="order.total != null" class="shrink-0 font-bold tabular-nums">${{ Number(order.total).toLocaleString('es-AR') }}</span>
          <ChevronRightIcon class="h-5 w-5 shrink-0 text-gray-500" aria-hidden="true" />
        </router-link>
      </li>
    </ul>
    <p v-else class="mt-4 rounded-2xl border border-gray-200 bg-white p-5 text-base text-gray-700">Todavía no hay pedidos hechos desde acá.</p>
    <p v-if="trackedOrders.length" class="mt-4 text-center text-sm text-gray-600">Se guardan solos hasta 30 días. No necesitás una cuenta.</p>
    <router-link to="/" class="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-primary-600 px-4 text-base font-bold text-white hover:bg-primary-700">Volver a la tienda</router-link>
  </section>
</template>

<script setup>
import { ChevronRightIcon } from '@heroicons/vue/24/outline';
import { orderMessage } from '../../services/orderStatus';
import { trackedOrders } from '../../services/trackedOrders';

const dayOf = at => new Date(at).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
</script>
