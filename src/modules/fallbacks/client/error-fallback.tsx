import { type Accessor, type Component, createEffect } from "solid-js";
import { m } from "~/paraglide/messages.js";
import { Button } from "~/ui/button/button";
import { Card, CardBody } from "~/ui/card/card";
import { cardTitleRecipe } from "~/ui/card/card.recipe";
import { XCircleIcon } from "~/ui/icons/x-circle-icon";

type ErrorFallbackProps = {
  error: Accessor<unknown>;
  reset: () => void;
};

const ErrorFallbackContent: Component<ErrorFallbackProps> = (props) => {
  createEffect(
    () => props.error(),
    (error) => {
      // oxlint-disable-next-line no-console
      console.error("ERROR", error);
    },
  );

  return (
    <div class="flex w-full justify-center pt-10">
      <Card class="w-full max-w-md" variant="bordered">
        <CardBody class="items-center">
          <XCircleIcon class="size-10 text-error" />
          <header class="flex items-center justify-between gap-2 text-error">
            <h2 class={cardTitleRecipe()}>{m.error_title()}</h2>
          </header>
          <span class="text-center">
            {/* oxlint-disable-next-line unicorn/no-abusive-eslint-disable */}
            {/* oxlint-disable-next-line typescript/no-unsafe-member-access typescript/no-unsafe-type-assertion typescript/no-unsafe-assignment no-explicit-any */}
            {m.error_description({ message: (props.error() as any)?.message })}
          </span>
          <Button onClick={props.reset}>{m.error_reload()}</Button>
        </CardBody>
      </Card>
    </div>
  );
};

export const ErrorFallback = (error: Accessor<unknown>, reset: () => void) => (
  <ErrorFallbackContent error={error} reset={reset} />
);
