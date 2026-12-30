import { HydrationScript } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import favicon from "./assets/favicon.ico";
import { getLocale, getTextDirection } from "./paraglide/runtime.js";

export default function Document(props: ParentProps) {
  const locale = getLocale();
  const dir = getTextDirection(locale);

  return (
    <html lang={locale} dir={dir}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#000000" />
        <link rel="shortcut icon" type="image/ico" href={favicon} />
        <title>Solid App</title>
        <HydrationScript />
      </head>
      <body>
        <noscript>You need to enable JavaScript to run this app.</noscript>
        {props.children}
      </body>
    </html>
  );
}
