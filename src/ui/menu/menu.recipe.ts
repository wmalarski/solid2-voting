import { tv } from "tailwind-variants";

export const menuItemRecipe = tv({
  variants: {
    behaviour: {
      active: "menu-active",
      disabled: "menu-disabled",
      focus: "menu-focus",
    },
  },
});
