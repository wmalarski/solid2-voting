import type { ComponentProps } from "@solidjs/web";
import { type Component, omit } from "solid-js";
import { cn } from "tailwind-variants";
import type { ComponentVariantProps } from "../utils/types";
import { cardRecipe } from "./card.recipe";

export type CardProps = ComponentVariantProps<"div", typeof cardRecipe>;

export const Card: Component<CardProps> = (props) => {
  const withoutVariants = omit(props, "variant", "size", "side", "imageFull");

  return (
    <div
      {...withoutVariants}
      class={cardRecipe({
        class: props.class,
        imageFull: props.imageFull,
        side: props.side,
        size: props.size,
        variant: props.variant,
      })}
    />
  );
};

export type CardBodyProps = ComponentProps<"div">;

export const CardBody: Component<CardBodyProps> = (props) => {
  return <div {...props} class={cn("card-body", props.class)} />;
};
