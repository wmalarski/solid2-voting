import type { ComponentProps, JSX } from "@solidjs/web";
import { type Component, createSignal, omit, onSettled } from "solid-js";
import { Button } from "../button/button";
import type { ComponentPropsWithClass, ComponentVariantProps } from "../utils/types";
import { dropdownMenuRecipe } from "./dropdown.recipe";

const variantsList = ["align", "position", "hover", "open", "close"] as const;
const menuItemSelector = 'button[role="menuitem"]:not(:disabled)';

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
  {
    anchorName: string;
    popovertarget: string;
    onClick?: (event: MouseEvent) => void;
    onKeyDown?: (event: KeyboardEvent) => void;
  }
>;

export const DropdownTrigger: Component<DropdownTriggerProps> = (props) => {
  const withoutCustom = omit(props, "anchorName", "onClick", "onKeyDown");
  const [expanded, setExpanded] = createSignal(false);

  const findMenu = () => {
    const element = document.getElementById(props.popovertarget);
    return element instanceof HTMLElement && element.hasAttribute("popover") ? element : undefined;
  };

  const focusMenuItem = (menu: HTMLElement, edge: "first" | "last") => {
    const items = [...menu.querySelectorAll<HTMLButtonElement>(menuItemSelector)];
    const item = items[edge === "first" ? 0 : items.length - 1];
    item?.focus();
  };

  const openMenu = (menu: HTMLElement) => {
    if (!menu.matches(":popover-open")) {
      menu.showPopover();
    }
    setExpanded(true);
  };

  const closeMenu = (menu: HTMLElement) => {
    if (menu.matches(":popover-open")) {
      menu.hidePopover();
    }
    setExpanded(false);
  };

  onSettled(() => {
    if (typeof document === "undefined") {
      return;
    }

    const targetId = props.popovertarget;
    const sync = (event?: Event) => {
      const target = event?.target;
      if (target instanceof HTMLElement && target.id !== targetId) {
        return;
      }

      const newState =
        event && "newState" in event ? (event as { newState?: unknown }).newState : undefined;
      if (typeof newState === "string") {
        setExpanded(newState === "open");
        return;
      }

      setExpanded(findMenu()?.matches(":popover-open") ?? false);
    };

    sync();
    document.addEventListener("beforetoggle", sync, true);
    document.addEventListener("toggle", sync, true);
    return () => {
      document.removeEventListener("beforetoggle", sync, true);
      document.removeEventListener("toggle", sync, true);
    };
  });

  const onClick: ComponentProps<"button">["onClick"] = (event) => {
    props.onClick?.(event);
    if (event.defaultPrevented) {
      return;
    }

    const menu = findMenu();
    if (!menu) {
      return;
    }

    // Toggle the popover ourselves so keyboard activation can move focus after opening.
    event.preventDefault();
    if (menu.matches(":popover-open")) {
      closeMenu(menu);
      return;
    }

    openMenu(menu);
    if (event.detail === 0) {
      focusMenuItem(menu, "first");
    }
  };

  const onKeyDown: ComponentProps<"button">["onKeyDown"] = (event) => {
    props.onKeyDown?.(event);
    if (event.defaultPrevented) {
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const menu = findMenu();
      if (!menu) {
        return;
      }
      event.preventDefault();
      openMenu(menu);
      focusMenuItem(menu, event.key === "ArrowDown" ? "first" : "last");
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      if (event.repeat) {
        event.preventDefault();
        return;
      }

      const menu = findMenu();
      if (!menu) {
        return;
      }
      event.preventDefault();
      if (menu.matches(":popover-open")) {
        closeMenu(menu);
      } else {
        openMenu(menu);
        focusMenuItem(menu, "first");
      }
    }
  };

  return (
    <Button
      {...withoutCustom}
      aria-controls={props.popovertarget}
      aria-expanded={expanded() ? "true" : "false"}
      aria-haspopup="menu"
      onClick={onClick}
      onKeyDown={onKeyDown}
      style={{ "anchor-name": `--${props.anchorName}` } as JSX.CSSProperties}
    />
  );
};
