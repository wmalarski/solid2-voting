import type { JSX } from "@solidjs/web/jsx-runtime";
import { type Component, omit } from "solid-js";
import { Button } from "../button/button";
import type { ComponentPropsWithClass, ComponentVariantProps } from "../utils/types";
import { dropdownMenuRecipe, dropdownRecipe } from "./dropdown.recipe";

const variantsList = ["align", "position", "hover", "open", "close"] as const;

export type DropdownProps = ComponentVariantProps<
  "div",
  typeof dropdownRecipe,
  { anchorName: string; id: string }
>;

export const Dropdown: Component<DropdownProps> = (props) => {
  const withoutVariants = omit(props, "anchorName", ...variantsList);

  return (
    <div
      {...withoutVariants}
      style={{ "position-anchor": `--${props.anchorName}` } as JSX.CSSProperties}
      class={dropdownRecipe({
        class: props.class,
        align: props.align,
        position: props.position,
        hover: props.hover,
        open: props.open,
        close: props.close,
      })}
    />
  );
};

export type DropdownMenuProps = ComponentVariantProps<
  "ul",
  typeof dropdownMenuRecipe,
  { anchorName: string; id: string; ref?: (element: HTMLUListElement) => void }
>;

export const DropdownMenu: Component<DropdownMenuProps> = (props) => {
  const withoutVariants = omit(props, "anchorName", "ref", ...variantsList);

  return (
    <ul
      {...withoutVariants}
      role="menu"
      ref={props.ref}
      style={{ "position-anchor": `--${props.anchorName}` } as JSX.CSSProperties}
      popover
      class={dropdownMenuRecipe({
        class: props.class,
        align: props.align,
        position: props.position,
        hover: props.hover,
        open: props.open,
        close: props.close,
      })}
    />
  );
};

export type DropdownTriggerProps = ComponentPropsWithClass<
  typeof Button,
  { anchorName: string; popovertarget: string }
>;

export const DropdownTrigger: Component<DropdownTriggerProps> = (props) => {
  const withoutCustom = omit(props, "anchorName");

  return (
    <Button
      {...withoutCustom}
      aria-haspopup="menu"
      style={{ "anchor-name": `--${props.anchorName}` } as JSX.CSSProperties}
    />
  );
};
