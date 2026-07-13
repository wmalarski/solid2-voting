import { flatten, resolveTemplate, translator } from "@solid-primitives/i18n";
import {
  type Accessor,
  type Component,
  createContext,
  createMemo,
  createSignal,
  type ParentProps,
  useContext,
} from "solid-js";

const enDict = {
  board: {
    forms: {
      create: "Create board",
      createDescription: "Create new voting board",
      delete: "Delete board",
      deleteDescription: "Delete your voting board",
      update: "Update board",
      updateDescription: "Update your voting board",
    },
    fields: {
      title: "Title",
      username: "Username",
      tasks: "Tasks",
    },
  },
  tasks: {
    forms: {
      delete: "Delete task",
      deleteDescription: "Delete selected task from the board",
      moveToReady: "Move to Ready",
      moveToDone: "Move to Done",
      moveToDoneDescription: "Move currentl task to Done",
      resetVotes: "Reset votes",
    },
    fields: {
      text: "Text",
      estimate: "Estimate",
    },
    voting: {
      votes: "Votes",
      vote: "Vote",
      retake: "Retake",
      show: "Show",
    },
    tasks: {
      task: "Task",
    },
  },
  common: {
    cancel: "Cancel",
    clear: "Clear",
    closeDialog: "Close",
    confirm: "Are you sure you want to proceed?",
    delete: "Delete",
    edit: "Edit",
    open: "Open",
    openMenu: "Open Menu",
    save: "Save",
    update: "Update",
  },
  error: {
    description: "Something went wrong: {{message}}",
    home: "Home",
    reload: "Reload",
    title: "Error",
  },
  info: {
    description:
      "Solid2 Voting app is a non-trivial local first demo application built using SolidJS.",
    madeBy: "Made by wmalarski",
    title: "Solid2 Voting",
  },
  notFound: {
    title: "Not Found",
  },
};

export type Locale = "en";

const dictionaries = { en: enDict };

type Accessed<T> = T extends Accessor<infer A> ? A : never;

export const createI18nValue = () => {
  const [locale, setLocale] = createSignal<Locale>("en");

  const translate = createMemo(() => {
    const dict = flatten(dictionaries[locale()]);
    return translator(() => dict, resolveTemplate);
  });

  const t: Accessed<typeof translate> = (path, ...args) => {
    return translate()(path, ...args);
  };

  return { locale, setLocale, t };
};

type I18nContextValue = ReturnType<typeof createI18nValue>;

export const I18nContext = createContext<I18nContextValue>();

export const I18nContextProvider: Component<ParentProps> = (props) => {
  const value = createI18nValue();

  return <I18nContext value={value}>{props.children}</I18nContext>;
};

export const useI18n = () => {
  return useContext(I18nContext);
};
