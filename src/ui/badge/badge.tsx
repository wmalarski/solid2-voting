import { type Component, omit } from "solid-js";
import type { ComponentVariantProps } from "../utils/types";
import { badgeRecipe } from "./badge.recipe";

export type BadgeProps = ComponentVariantProps<"span", typeof badgeRecipe>;

export const Badge: Component<BadgeProps> = (props) => {
  const withoutVariants = omit(props, "color", "size", "variant");

  return (
    <span
      {...withoutVariants}
      class={badgeRecipe({
        class: props.class,
        color: props.color,
        size: props.size,
        variant: props.variant,
      })}
    />
  );
};
