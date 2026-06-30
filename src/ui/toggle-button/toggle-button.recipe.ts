import { tv } from "tailwind-variants";
import { buttonRecipe } from "../button/button.recipe";

export const toggleButtonGroupRecipe = tv({
  base: "join",
  variants: {
    direction: {
      vertical: "join-vertical",
      horizontal: "join-horizontal",
    },
  },
});

export const toggleButtonRecipe = tv({
  base: "join-item",
  extend: buttonRecipe,
});
