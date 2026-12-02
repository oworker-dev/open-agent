<script setup>
import { onMounted, ref, useId } from "vue";

const props = defineProps({ code: { type: String, required: true } });
const id = `diagram-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
const svg = ref("");
const failed = ref(false);
onMounted(async () => {
  try {
    const { default: mermaid } = await import("mermaid");
    mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral" });
    svg.value = (await mermaid.render(id, props.code)).svg;
  } catch {
    failed.value = true;
  }
});
</script>

<template>
  <div v-if="svg" class="agent-docs-diagram" role="img" aria-label="架构与流程示意图" v-html="svg" />
  <pre v-else class="agent-docs-diagram-source"><code>{{ code }}</code></pre>
  <p v-if="failed" role="status">图示暂时无法渲染，上方保留文本定义。</p>
</template>
