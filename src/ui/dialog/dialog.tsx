import type { ComponentProps } from "@solidjs/web";
import { type Component, createContext, createEffect, omit, onSettled, useContext } from "solid-js";
import { Button } from "../button/button";
import type { ComponentPropsWithClass, ComponentVariantProps } from "../utils/types";
import {
  modalActionRecipe,
  modalBackdropRecipe,
  modalBoxRecipe,
  modalDescriptionRecipe,
  modalRecipe,
  modalTitleRecipe,
} from "./dialog.recipe";
import { m } from "~/paraglide/messages.js";

const dialogElements = new Map<string, HTMLDialogElement>();

const registerDialog = (dialogId: string, element: HTMLDialogElement) => {
  dialogElements.set(dialogId, element);
};

const unregisterDialog = (dialogId: string, element: HTMLDialogElement) => {
  if (dialogElements.get(dialogId) === element) {
    dialogElements.delete(dialogId);
  }
};

const openDialogElement = (dialog: HTMLDialogElement) => {
  if (dialog.isConnected && !dialog.open) {
    dialog.showModal();
  }
};

const closeDialogElement = (dialog: HTMLDialogElement) => {
  if (dialog.open) {
    dialog.close();
  }
};

export const closeDialog = (dialogId: string) => {
  const dialog = dialogElements.get(dialogId);
  if (dialog) {
    closeDialogElement(dialog);
  }
};

export const openDialog = (dialogId: string) => {
  const dialog = dialogElements.get(dialogId);
  if (dialog) {
    openDialogElement(dialog);
  }
};

type DialogIds = {
  titleId: () => string;
  descriptionId: () => string;
};

const DialogIdsContext = createContext<DialogIds | null>(null);

export type DialogProps = ComponentVariantProps<"dialog", typeof modalRecipe, { id: string }>;

export const Dialog: Component<DialogProps> = (props) => {
  const ids: DialogIds = {
    titleId: () => `${props.id}-title`,
    descriptionId: () => `${props.id}-description`,
  };
  let dialogElement: HTMLDialogElement | undefined;

  const withoutVariants = omit(
    props,
    "open",
    "horizontal",
    "vertical",
    "children",
    "ref",
    "aria-labelledby",
    "aria-describedby",
  );

  onSettled(() => {
    if (!dialogElement) {
      return;
    }
    const element = dialogElement;
    const dialogId = props.id;
    registerDialog(dialogId, element);
    if (props.open === true) {
      openDialogElement(element);
    }
    return () => {
      unregisterDialog(dialogId, element);
    };
  });

  createEffect(
    () => props.open,
    (open) => {
      if (open === undefined || !dialogElement) {
        return;
      }
      if (open) {
        openDialogElement(dialogElement);
      } else {
        closeDialogElement(dialogElement);
      }
    },
  );

  return (
    <DialogIdsContext value={ids}>
      <dialog
        {...withoutVariants}
        ref={(element) => {
          dialogElement = element;
        }}
        aria-labelledby={ids.titleId()}
        aria-describedby={ids.descriptionId()}
        style={{ transition: "none" }}
        class={modalRecipe({
          class: props.class,
          horizontal: props.horizontal,
          open: props.open,
          vertical: props.vertical,
        })}
      >
        {props.children}
      </dialog>
    </DialogIdsContext>
  );
};

export type DialogTriggerProps = ComponentPropsWithClass<
  typeof Button,
  {
    for: string;
    onClick?: (event: MouseEvent) => void;
  }
>;

export const DialogTrigger: Component<DialogTriggerProps> = (props) => {
  const withoutFor = omit(props, "for", "onClick");

  const onClick: ComponentProps<"button">["onClick"] = (event) => {
    props.onClick?.(event);
    openDialog(props.for);
  };

  return <Button {...withoutFor} onClick={onClick} type="button" />;
};

export type DialogBoxProps = ComponentPropsWithClass<"div">;

export const DialogBox: Component<DialogBoxProps> = (props) => {
  return <div {...props} class={modalBoxRecipe({ class: props.class })} />;
};

export type DialogTitleProps = ComponentPropsWithClass<"h2">;

export const DialogTitle: Component<DialogTitleProps> = (props) => {
  const ids = useContext(DialogIdsContext);
  const withoutId = omit(props, "id");
  // oxlint-disable-next-line heading-has-content
  return <h2 {...withoutId} id={ids?.titleId()} class={modalTitleRecipe({ class: props.class })} />;
};

export type DialogDescriptionProps = ComponentPropsWithClass<"p">;

export const DialogDescription: Component<DialogDescriptionProps> = (props) => {
  const ids = useContext(DialogIdsContext);
  const withoutId = omit(props, "id");
  return (
    <p
      {...withoutId}
      id={ids?.descriptionId()}
      class={modalDescriptionRecipe({ class: props.class })}
    />
  );
};

export type DialogBackdropProps = Record<string, never>;

export const DialogBackdrop: Component<DialogBackdropProps> = (props) => {
  return (
    <form class={modalBackdropRecipe({ class: props.class })} method="dialog">
      <button type="submit">{m.common_close_dialog()}</button>
    </form>
  );
};

export type DialogCloseProps = Omit<ComponentPropsWithClass<typeof Button>, "children">;

export const DialogClose: Component<DialogCloseProps> = (props) => {
  return (
    <form method="dialog">
      <Button {...props}>{m.common_close_dialog()}</Button>
    </form>
  );
};

export type DialogActionsProps = ComponentPropsWithClass<"div">;

export const DialogActions: Component<DialogActionsProps> = (props) => {
  return <div {...props} class={modalActionRecipe({ class: props.class })} />;
};
