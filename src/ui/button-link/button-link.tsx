import { type Component, omit } from "solid-js";
import { buttonOmit } from "../button/button";
import { buttonRecipe } from "../button/button.recipe";
import type { ComponentVariantProps } from "../utils/types";

export type ButtonLinkProps = ComponentVariantProps<"a", typeof buttonRecipe>;

export const ButtonLink: Component<ButtonLinkProps> = (props) => {
  const withoutVariants = omit(props, "children", ...buttonOmit);

  return (
    <a
      {...withoutVariants}
      class={buttonRecipe({
        behaviour: props.behaviour,
        class: props.class,
        color: props.color,
        isLoading: props.isLoading,
        shape: props.shape,
        size: props.size,
        variant: props.variant,
      })}
    >
      {props.children}
    </a>
  );
};
