import { decode, type FormDataInfo } from "decode-formdata";
import * as v from "valibot";

export type FormIssues = {
  error?: string;
  errors?: Record<string, string>;
  success: false;
};

// oxlint-disable-next-line no-explicit-any
export type FormSuccess<T = any> = {
  data: T;
  success: true;
};

// oxlint-disable-next-line no-explicit-any
export type FormResult<T = any> = FormIssues | FormSuccess<T>;

const getIssueKey = (issue: v.BaseIssue<unknown>): string => {
  const firstPathItem = issue.path?.[0];
  return firstPathItem === undefined ? "global" : String(firstPathItem.key);
};

export const parseFormValidationError = (issues: v.BaseIssue<unknown>[]): FormIssues => {
  return {
    errors: Object.fromEntries(issues.map((issue) => [getIssueKey(issue), issue.message])),
    success: false,
  };
};

export const parseFormException = (error: { message: string }): FormIssues => {
  return { error: error.message, success: false };
};

export const getFormString = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
};

export const getInvalidProps = (key: string, issues?: FormIssues, errorId = `${key}-error`) => {
  const isInvalid = Boolean(issues?.errors?.[key]);

  if (!isInvalid) {
    return {};
  }

  return {
    "aria-describedby": errorId,
    "aria-invalid": "true" as const,
  };
};

export const transformFormData = <
  T extends v.ObjectSchema<v.ObjectEntries, v.ErrorMessage<v.ObjectIssue> | undefined>,
>(
  schema: T,
  info: FormDataInfo = {},
) => {
  return v.pipe(
    v.any(),
    v.transform((input) => decode(input, info)),
    schema,
  );
};
