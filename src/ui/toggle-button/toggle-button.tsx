import { type Component, omit } from "solid-js";
import { buttonOmit } from "../button/button";
import type { ComponentVariantProps } from "../utils/types";
import { toggleButtonGroupRecipe, toggleButtonRecipe } from "./toggle-button.recipe";

export type ToggleButtonGroupProps = ComponentVariantProps<"div", typeof toggleButtonGroupRecipe>;

export const ToggleButtonGroup: Component<ToggleButtonGroupProps> = (props) => {
  const withoutVariants = omit(props, "direction");
  return (
    <div
      {...withoutVariants}
      style={{ transition: "none" }}
      class={toggleButtonGroupRecipe({
        class: props.class,
        direction: props.direction,
      })}
    />
  );
};

export type ToggleButtonProps = ComponentVariantProps<
  "input",
  typeof toggleButtonRecipe,
  { "aria-label": string }
>;

export const ToggleButton: Component<ToggleButtonProps> = (props) => {
  const withoutVariants = omit(props, ...buttonOmit);

  return (
    <input
      {...withoutVariants}
      type="radio"
      class={toggleButtonRecipe({
        behaviour: props.behaviour,
        class: props.class,
        color: props.color,
        isLoading: props.isLoading,
        shape: props.shape,
        size: props.size,
        variant: props.variant,
      })}
    />
  );
};
