import { tv } from "tailwind-variants";

export const dropdownRecipe = tv({
  base: "dropdown rounded-box bg-base-100 shadow-sm",
  variants: {
    align: {
      start: "dropdown-start",
      center: "dropdown-center",
      end: "dropdown-end",
    },
    position: {
      top: "dropdown-top",
      bottom: "dropdown-bottom",
      left: "dropdown-left",
      right: "dropdown-right",
    },
    hover: {
      true: "dropdown-hover",
      false: "",
    },
    open: {
      true: "dropdown-open",
      false: "",
    },
    close: {
      true: "dropdown-close",
      false: "",
    },
  },
});

export const dropdownMenuRecipe = tv({
  extend: dropdownRecipe,
  base: "menu w-52",
});
