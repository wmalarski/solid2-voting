import { type Component, omit } from "solid-js";
import type { ComponentVariantProps } from "../utils/types";
import { textareaRecipe } from "./textarea.recipe";

type TextareaProps = ComponentVariantProps<"textarea", typeof textareaRecipe>;

export const Textarea: Component<TextareaProps> = (props) => {
  const withoutVariants = omit(props, "color", "size", "variant", "width");

  return (
    <textarea
      autocomplete="off"
      autocorrect="off"
      {...withoutVariants}
      class={textareaRecipe({
        class: props.class,
        color: props.color,
        size: props.size,
        variant: props.variant,
        width: props.width,
      })}
    />
  );
};
