<template>
  <select v-model="model" class="min-h-11 rounded-lg border border-gray-300 bg-white px-2 tabular-nums">
    <option v-for="time in times" :key="time" :value="time">{{ time }}</option>
  </select>
</template>

<script setup>
// Hora en formato 24 h, de a 15 minutos (el selector nativo muestra AM/PM según el idioma del sistema).
const model = defineModel({ type: String, default: '08:00' });
const times = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
</script>
