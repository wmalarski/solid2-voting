import type { ComponentProps } from "@solidjs/web";
import { type Component, omit } from "solid-js";
import type { ComponentVariantProps } from "../utils/types";
import { menuItemRecipe } from "./menu.recipe";

export type MenuItemProps = ComponentVariantProps<"button", typeof menuItemRecipe>;

export const MenuItem: Component<MenuItemProps> = (props) => {
  const withoutVariants = omit(props, "behaviour", "type", "role", "onKeyDown");

  const onKeyDown: ComponentProps<"button">["onKeyDown"] = (event) => {
    if (event.defaultPrevented) {
      return;
    }

    const menu = event.currentTarget.closest('[role="menu"]');
    if (!menu) {
      return;
    }

    const items = [
      ...menu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)'),
    ];
    if (items.length === 0) {
      return;
    }

    const currentIndex = items.indexOf(event.currentTarget);
    let nextIndex: number;
    switch (event.key) {
      case "ArrowDown":
        nextIndex = (currentIndex + 1) % items.length;
        break;
      case "ArrowUp":
        nextIndex = (currentIndex - 1 + items.length) % items.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = items.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    items[nextIndex]?.focus();
  };

  return (
    <li role="none">
      <button
        {...withoutVariants}
        type="button"
        role="menuitem"
        onKeyDown={onKeyDown}
        class={menuItemRecipe({ behaviour: props.behaviour, class: props.class })}
      />
    </li>
  );
};
