import type { Component } from "solid-js";
import { Button, type ButtonProps } from "../button/button";
import {
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "../dialog/dialog";
import { FormError } from "../form-error/form-error";
import { m } from "~/paraglide/messages.js";

type AlertDialogProps = {
  description: string;
  dialogId: string;
  error?: string;
  formId?: string;
  onClose?: () => void;
  onSave?: () => void;
  open?: boolean;
  title: string;
  isLoading?: boolean;
  submitColor?: ButtonProps["color"];
  submitLabel?: string;
};

export const AlertDialog: Component<AlertDialogProps> = (props) => {
  return (
    <Dialog open={props.open} onClose={props.onClose} id={props.dialogId}>
      <DialogBox>
        <DialogTitle>{props.title}</DialogTitle>
        <DialogDescription>{props.description}</DialogDescription>
        <FormError message={props.error} />
        <DialogActions>
          <DialogClose />
          <Button
            color={props.submitColor ?? "primary"}
            form={props.formId}
            onClick={props.onSave}
            type={props.onSave ? "button" : "submit"}
            isLoading={props.isLoading}
            disabled={props.isLoading}
          >
            {props.submitLabel ?? m.common_save()}
          </Button>
        </DialogActions>
      </DialogBox>
      <DialogBackdrop />
    </Dialog>
  );
};
