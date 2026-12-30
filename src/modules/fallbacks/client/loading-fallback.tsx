import type { Component } from "solid-js";
import { m } from "~/paraglide/messages.js";

export const LoadingFallback: Component = () => {
  return <div class="w-full h-full flex items-center justify-center">{m.common_loading()}</div>;
};
