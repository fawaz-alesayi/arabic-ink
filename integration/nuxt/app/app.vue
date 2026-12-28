<script setup>
import { ArabicInk } from "arabic-ink/vue";
import { loadInk } from "arabic-ink";
const asset = shallowRef();
const request = new AbortController();
onMounted(async () => {
  asset.value = await loadInk("/primary.json", { signal: request.signal });
});
onBeforeUnmount(() => request.abort());
</script>
<template>
  <h1 dir="rtl">
    <ArabicInk v-if="asset" :asset="asset" :options="{ progress: 0.75 }" /><span
      v-else
      >نكتب بالعربية</span
    >
  </h1>
</template>
