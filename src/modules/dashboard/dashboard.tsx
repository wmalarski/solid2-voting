import { type Component } from "solid-js";

import { Button } from "~/ui/button/button";

export const Dashboard: Component = () => {
  return (
    <div>
      <header>
        <p>
          Edit <code>src/App.tsx</code> and save to reload.
        </p>
        <a href="https://github.com/solidjs/solid" target="_blank" rel="noopener noreferrer">
          Learn Solid
        </a>
      </header>
      <Button>Hello</Button>
    </div>
  );
};
