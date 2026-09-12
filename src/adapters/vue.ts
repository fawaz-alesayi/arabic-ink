import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type PropType,
  type Ref,
} from "vue";
import {
  bindInk,
  reportInkError,
  type InkBinding,
  type InkViewOptions,
} from "../runtime/dom";
import type { InkAsset } from "../runtime/asset";
import type { InkController } from "../types";
export function useArabicInk(
  canvas: Ref<HTMLCanvasElement | undefined>,
  fallback: Ref<HTMLElement | undefined>,
  asset: MaybeRefOrGetter<InkAsset>,
  options: MaybeRefOrGetter<InkViewOptions> = {},
) {
  const controller = shallowRef<InkController>();
  let binding: InkBinding | undefined, stop: (() => void) | undefined;
  onMounted(() => {
    stop = watch(
      () => [toValue(asset), toValue(options)] as const,
      ([a, settings]) => {
        binding?.destroy();
        controller.value = undefined;
        if (!canvas.value || !fallback.value) return;
        try {
          binding = bindInk(canvas.value, fallback.value, a, settings);
          controller.value = binding.controller;
        } catch (error) {
          reportInkError(error, settings);
        }
      },
      { immediate: true },
    );
  });
  onBeforeUnmount(() => {
    stop?.();
    binding?.destroy();
    controller.value = undefined;
  });
  return controller;
}
export const ArabicInk = defineComponent({
  name: "ArabicInk",
  props: {
    asset: { type: Object as PropType<InkAsset>, required: true },
    options: { type: Object as PropType<InkViewOptions>, default: () => ({}) },
  },
  setup(props) {
    const canvas = ref<HTMLCanvasElement>(),
      fallback = ref<HTMLElement>();
    useArabicInk(
      canvas,
      fallback,
      () => props.asset,
      () => props.options,
    );
    return () =>
      h("span", { style: { display: "block" } }, [
        h(
          "span",
          { ref: fallback, dir: "auto", style: { whiteSpace: "pre-wrap" } },
          props.asset.program.text,
        ),
        h("canvas", { ref: canvas, hidden: true, "aria-hidden": "true" }),
      ]);
  },
});
