import type { Component } from 'solid-js';

import logo from './logo.svg';
import { Button } from './ui/button/button';

export const App: Component = () => {
  return (
    <div >
      <header >
        <img src={logo} alt="logo" />
        <p>
          Edit <code>src/App.tsx</code> and save to reload.
        </p>
        <a
          
          href="https://github.com/solidjs/solid"
          target="_blank"
          rel="noopener noreferrer"
        >
          Learn Solid
        </a>
      </header>
      <Button>Hello</Button>
    </div>
  );
};
